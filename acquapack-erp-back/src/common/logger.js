const pino = require("pino");

const isTest = process.env.NODE_ENV === "test";
const isProd = process.env.NODE_ENV === "production";

const logger = pino({
	level: isTest ? "silent" : isProd ? "info" : "debug",
	transport: isProd || isTest ? undefined : { target: "pino-pretty" },
	base: undefined
});

module.exports = { logger };

