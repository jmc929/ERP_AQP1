const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const rootDir = path.resolve(__dirname, "..");
const repoRootDir = path.resolve(rootDir, "..");
const coverageDir = path.join(rootDir, "coverage");
const mode = process.argv[2] || "all";

function collectTestFiles(dir) {
	if (!fs.existsSync(dir)) return [];
	const entries = fs.readdirSync(dir, { withFileTypes: true });
	const files = [];
	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			files.push(...collectTestFiles(fullPath));
		} else if (entry.isFile() && entry.name.endsWith(".test.js")) {
			files.push(fullPath);
		}
	}
	return files.sort();
}

/**
 * Normaliza un archivo LCOV generado desde acquapack-erp-back:
 * - Filtra únicamente archivos bajo src/ (excluye tests/ y src/generated/).
 * - Reescribe cada ruta SF: en formato POSIX relativo a la raíz del repositorio
 *   (acquapack-erp-back/src/...) para que SonarCloud resuelva 100% de los archivos.
 */
function normalizeLcovForSonar(rawPath, outputPath) {
	const raw = fs.readFileSync(rawPath, "utf8");
	const records = raw.split("end_of_record");
	const keptRecords = [];

	let totalLinesFound = 0;
	let totalLinesHit = 0;
	let totalBranchesFound = 0;
	let totalBranchesHit = 0;
	let totalFuncsFound = 0;
	let totalFuncsHit = 0;

	for (const block of records) {
		const trimmed = block.trim();
		if (!trimmed) continue;

		const lines = trimmed.split(/\r?\n/);
		const sfIndex = lines.findIndex((line) => line.startsWith("SF:"));
		if (sfIndex === -1) continue;

		const rawFile = lines[sfIndex].slice(3).trim();
		const absoluteFile = path.isAbsolute(rawFile)
			? rawFile
			: path.resolve(rootDir, rawFile);
		const relativeToRepo = path.relative(repoRootDir, absoluteFile).split(path.sep).join("/");

		// Conservar solo código fuente de producción del backend
		if (
			!relativeToRepo.startsWith("acquapack-erp-back/src/") ||
			relativeToRepo.startsWith("acquapack-erp-back/src/generated/")
		) {
			continue;
		}

		lines[sfIndex] = `SF:${relativeToRepo}`;

		for (const line of lines) {
			if (line.startsWith("LF:")) totalLinesFound += Number(line.slice(3)) || 0;
			else if (line.startsWith("LH:")) totalLinesHit += Number(line.slice(3)) || 0;
			else if (line.startsWith("BRF:")) totalBranchesFound += Number(line.slice(4)) || 0;
			else if (line.startsWith("BRH:")) totalBranchesHit += Number(line.slice(4)) || 0;
			else if (line.startsWith("FNF:")) totalFuncsFound += Number(line.slice(4)) || 0;
			else if (line.startsWith("FNH:")) totalFuncsHit += Number(line.slice(4)) || 0;
		}

		keptRecords.push(`${lines.join("\n")}\nend_of_record`);
	}

	fs.writeFileSync(outputPath, `${keptRecords.join("\n")}\n`, "utf8");

	const pct = (hit, found) => (found > 0 ? ((hit / found) * 100).toFixed(2) : "0.00");
	return {
		files: keptRecords.length,
		linesPct: pct(totalLinesHit, totalLinesFound),
		branchesPct: pct(totalBranchesHit, totalBranchesFound),
		funcsPct: pct(totalFuncsHit, totalFuncsFound),
		totalLinesHit,
		totalLinesFound,
	};
}

const targetDirs = {
	all: [path.join(rootDir, "tests")],
	unit: [path.join(rootDir, "tests", "unit")],
	http: [path.join(rootDir, "tests", "http")],
	coverage: [path.join(rootDir, "tests")],
	sonar: [path.join(rootDir, "tests")],
};

const selectedDirs = targetDirs[mode];
if (!selectedDirs) {
	console.error(`Modo de pruebas no soportado: "${mode}". Usa: all | unit | http | coverage | sonar`);
	process.exit(1);
}

const testFiles = selectedDirs.flatMap(collectTestFiles);
if (testFiles.length === 0) {
	console.error("No se encontraron archivos *.test.js para ejecutar.");
	process.exit(1);
}

const nodeArgs = ["--test"];
let rawLcovPath = null;
let finalLcovPath = null;
let sonarXmlPath = null;

if (mode === "coverage") {
	nodeArgs.push("--experimental-test-coverage");
} else if (mode === "sonar") {
	fs.mkdirSync(coverageDir, { recursive: true });
	rawLcovPath = path.join(coverageDir, "lcov.raw.info");
	finalLcovPath = path.join(coverageDir, "lcov.info");
	sonarXmlPath = path.join(coverageDir, "sonar-test-report.xml");

	nodeArgs.push(
		"--experimental-test-coverage",
		"--test-reporter=spec",
		"--test-reporter-destination=stdout",
		"--test-reporter=lcov",
		`--test-reporter-destination=${rawLcovPath}`,
		`--test-reporter=${pathToFileURL(path.join(__dirname, "sonar-reporter.js")).href}`,
		`--test-reporter-destination=${sonarXmlPath}`
	);
}

nodeArgs.push(...testFiles);

const result = spawnSync(process.execPath, nodeArgs, {
	cwd: rootDir,
	stdio: "inherit",
	env: {
		...process.env,
		NODE_ENV: "test",
	},
});

if (result.error) {
	console.error(result.error);
	process.exit(1);
}

if (mode === "sonar" && rawLcovPath && fs.existsSync(rawLcovPath)) {
	const summary = normalizeLcovForSonar(rawLcovPath, finalLcovPath);
	fs.unlinkSync(rawLcovPath);
	console.log(
		`\n[Sonar] LCOV generado: acquapack-erp-back/coverage/lcov.info (${summary.files} archivos src/ | Líneas: ${summary.linesPct}% (${summary.totalLinesHit}/${summary.totalLinesFound}) | Ramas: ${summary.branchesPct}% | Funciones: ${summary.funcsPct}%)`
	);
	console.log("[Sonar] Reporte de tests generado: acquapack-erp-back/coverage/sonar-test-report.xml");
}

process.exit(result.status ?? 1);
