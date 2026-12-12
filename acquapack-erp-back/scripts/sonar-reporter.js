const path = require("node:path");

const backDir = path.resolve(__dirname, "..");
const repoRootDir = path.resolve(backDir, "..");

function escapeXml(value) {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

function toRepoRelativePosix(filePath) {
	if (!filePath) return "acquapack-erp-back/tests/unknown.test.js";
	const absolute = path.isAbsolute(filePath) ? filePath : path.resolve(backDir, filePath);
	const relative = path.relative(repoRootDir, absolute);
	return relative.split(path.sep).join("/");
}

/**
 * Custom reporter de node:test que genera el formato oficial
 * Generic Test Execution Data de SonarCloud/SonarQube:
 * https://docs.sonarsource.com/sonarcloud/enriching/test-coverage/generic-test-data/
 */
module.exports = async function* sonarReporter(source) {
	const filesMap = new Map();

	for await (const event of source) {
		if (event.type !== "test:pass" && event.type !== "test:fail") {
			continue;
		}

		const data = event.data || {};
		// Omitir nodos contenedor de suites; registrar únicamente casos hoja
		if (data.details?.type === "suite") {
			continue;
		}

		const fileKey = toRepoRelativePosix(data.file);
		if (!filesMap.has(fileKey)) {
			filesMap.set(fileKey, []);
		}

		const durationMs = Math.max(0, Math.round(data.details?.duration_ms || 0));
		const testCase = {
			name: data.name || "unnamed test",
			duration: durationMs,
			status: data.skip ? "skipped" : event.type === "test:fail" ? "failed" : "passed",
			errorMessage: data.details?.error?.message || "",
			errorStack: data.details?.error?.stack || "",
		};

		filesMap.get(fileKey).push(testCase);
	}

	const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<testExecutions version="1">'];

	for (const [filePath, testCases] of [...filesMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
		lines.push(`  <file path="${escapeXml(filePath)}">`);
		for (const tc of testCases) {
			if (tc.status === "passed") {
				lines.push(`    <testCase name="${escapeXml(tc.name)}" duration="${tc.duration}"/>`);
			} else if (tc.status === "skipped") {
				lines.push(`    <testCase name="${escapeXml(tc.name)}" duration="${tc.duration}">`);
				lines.push(`      <skipped message="skipped"/>`);
				lines.push("    </testCase>");
			} else {
				lines.push(`    <testCase name="${escapeXml(tc.name)}" duration="${tc.duration}">`);
				lines.push(
					`      <failure message="${escapeXml(tc.errorMessage)}">${escapeXml(tc.errorStack)}</failure>`
				);
				lines.push("    </testCase>");
			}
		}
		lines.push("  </file>");
	}

	lines.push("</testExecutions>\n");
	yield lines.join("\n");
};
