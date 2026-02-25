require("dotenv").config();

const app = require("./src/app");
const bcrypt = require("bcryptjs");
const convex = require("./src/config/convex");
const { api } = require("./convex/_generated/api");
const { startReminders } = require("./src/services/reminderService");
const logger = require("./src/config/logger");
const { SHUTDOWN_TIMEOUT_MS, BCRYPT_SALT_ROUNDS } = require("./src/utils/constants");

const PORT = process.env.PORT || 3001;

// ─── Admin Seeding ─────────────────────────────────────────────────────────────

const seedAdmin = async () => {
    try {
        const adminExists = await convex.query(api.users.adminExists, {});
        if (!adminExists) {
            const adminEmail = process.env.ADMIN_EMAIL;
            const adminPassword = process.env.ADMIN_PASSWORD;
            const adminName = process.env.ADMIN_NAME || "Super Admin";

            if (!adminEmail || !adminPassword) {
                logger.warn({}, "ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env — skipping seed");
                return;
            }

            const hashedPassword = await bcrypt.hash(adminPassword, BCRYPT_SALT_ROUNDS);
            await convex.mutation(api.users.create, {
                name: adminName,
                email: adminEmail,
                password: hashedPassword,
                role: "admin",
                isActive: true,
                createdAt: new Date().toISOString(),
            });

            logger.info({ adminEmail }, "Admin account created successfully");
        } else {
            logger.info({}, "Admin account already exists — skipping seed");
        }
    } catch (error) {
        logger.error({ err: error.message }, "Error seeding admin");
    }
};

// ─── Graceful Shutdown ─────────────────────────────────────────────────────────

let httpServer;

const shutdown = async (signal) => {
    logger.info({ signal }, "Shutdown signal received — draining connections");

    // Stop accepting new connections immediately
    httpServer.close(async () => {
        logger.info({}, "HTTP server closed — all connections drained");
        logger.info({}, "Graceful shutdown complete");
        process.exit(0);
    });

    // Force kill after timeout (catches stuck requests / hung cron runs)
    setTimeout(() => {
        logger.error({}, `Forced shutdown after ${SHUTDOWN_TIMEOUT_MS}ms — not all connections closed`);
        process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref(); // .unref() so this timer doesn't keep the process alive on its own
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// Log uncaught exceptions / rejections before exiting — critical for debugging production panics
process.on("uncaughtException", (err) => {
    logger.error({ err: err.message, stack: err.stack }, "Uncaught Exception — shutting down");
    shutdown("UNCAUGHT_EXCEPTION");
});

process.on("unhandledRejection", (reason) => {
    const msg = reason instanceof Error ? reason.message : String(reason);
    logger.error({ reason: msg }, "Unhandled Promise Rejection — shutting down");
    shutdown("UNHANDLED_REJECTION");
});

// ─── Server Startup ────────────────────────────────────────────────────────────

const startServer = async () => {
    await seedAdmin();

    httpServer = app.listen(PORT, () => {
        logger.info({
            port: PORT,
            env: process.env.NODE_ENV || "development",
            health: `http://localhost:${PORT}/api/health`,
        }, "🚀 School Management API started");

        // Start cron jobs AFTER the server is listening
        // (ensures Convex client is fully initialised)
        startReminders();
    });
};

startServer();
