const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "..");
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

const targetDirs = {
	all: [path.join(rootDir, "tests")],
	unit: [path.join(rootDir, "tests", "unit")],
	http: [path.join(rootDir, "tests", "http")],
	coverage: [path.join(rootDir, "tests")],
};

const selectedDirs = targetDirs[mode];
if (!selectedDirs) {
	console.error(`Modo de pruebas no soportado: "${mode}". Usa: all | unit | http | coverage`);
	process.exit(1);
}

const testFiles = selectedDirs.flatMap(collectTestFiles);
if (testFiles.length === 0) {
	console.error("No se encontraron archivos *.test.js para ejecutar.");
	process.exit(1);
}

const nodeArgs = ["--test"];
if (mode === "coverage") {
	nodeArgs.push("--experimental-test-coverage");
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

process.exit(result.status ?? 1);
