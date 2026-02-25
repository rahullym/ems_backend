/**
 * Structured logger using Winston.
 *
 * Usage:
 *   const logger = require('./config/logger');
 *   logger.info({ userId, action: 'login' }, 'User logged in');
 *   logger.error({ err, requestId }, 'Unhandled error');
 *
 * Output:
 *   Production → JSON to files (logs/combined.log, logs/error.log)
 *   Development → coloured human-readable to console
 */

const winston = require("winston");
const path = require("path");
const fs = require("fs");

// Ensure the logs directory exists
const logsDir = path.join(process.cwd(), "logs");
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

const { combine, timestamp, errors, json, colorize, simple } = winston.format;

/** Base format for all transports: timestamp + error stack traces */
const baseFormat = combine(
    timestamp({ format: "YYYY-MM-DDTHH:mm:ss.SSSZ" }),
    errors({ stack: true }),
    json()
);

const transports = [
    new winston.transports.File({
        filename: path.join(logsDir, "error.log"),
        level: "error",
        maxsize: 10 * 1024 * 1024, // 10 MB
        maxFiles: 5,
        tailable: true,
    }),
    new winston.transports.File({
        filename: path.join(logsDir, "combined.log"),
        maxsize: 20 * 1024 * 1024, // 20 MB
        maxFiles: 10,
        tailable: true,
    }),
];

// Human-friendly console output in non-production environments
if (process.env.NODE_ENV !== "production") {
    transports.push(
        new winston.transports.Console({
            format: combine(colorize({ all: true }), simple()),
            level: "debug",
        })
    );
}

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug"),
    format: baseFormat,
    defaultMeta: { service: "school-api", env: process.env.NODE_ENV || "development" },
    transports,
    // Never crash the process on logger errors
    exitOnError: false,
});

module.exports = logger;
