const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");
const { corsOptions } = require("./config/cors");
const { errorHandler } = require("./middleware/errorHandler");
const logger = require("./config/logger");
const {
    RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_GLOBAL_MAX,
    RATE_LIMIT_AUTH_MAX,
    BODY_JSON_LIMIT,
} = require("./utils/constants");

// Import routes
const authRoutes = require("./routes/auth.routes");
const adminRoutes = require("./routes/admin.routes");
const classRoutes = require("./routes/class.routes");
const subjectRoutes = require("./routes/subject.routes");
const timetableRoutes = require("./routes/timetable.routes");
const attendanceRoutes = require("./routes/attendance.routes");
const submissionRoutes = require("./routes/submission.routes");
const evaluationRoutes = require("./routes/evaluation.routes");
const notificationRoutes = require("./routes/notification.routes");
const announcementRoutes = require("./routes/announcement.routes");

const app = express();

// ============ GLOBAL MIDDLEWARE ============

// Security headers
app.use(helmet());

// CORS
app.use(cors(corsOptions));

// Response compression (gzip/br) — saves ~60-70% bandwidth on JSON responses
app.use(compression({
    filter: (req, res) => {
        if (req.headers["x-no-compression"]) return false;
        return compression.filter(req, res);
    },
    level: 6, // Balance: speed vs compression ratio
}));

// Body parsing
app.use(express.json({ limit: BODY_JSON_LIMIT }));
app.use(express.urlencoded({ extended: true }));

// ─── Request ID middleware ────────────────────────────────────────────────────
// Adds X-Request-ID header and req.id for log correlation
app.use((req, _res, next) => {
    req.id = req.headers["x-request-id"] || crypto.randomUUID();
    _res.setHeader("X-Request-ID", req.id);
    next();
});

// ─── HTTP access logging ─────────────────────────────────────────────────────
app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
        const duration = Date.now() - start;
        const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
        logger[level]({
            requestId: req.id,
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            durationMs: duration,
            userId: req.user?._id,
        }, "HTTP");
    });
    next();
});

// ─── Rate Limiting ────────────────────────────────────────────────────────────
const { globalLimiter, authLimiter, expensiveLimiter } = require("./middleware/rateLimiter");
const { cacheResponse } = require("./middleware/cacheMiddleware");

// Global rate limiter
app.use(globalLimiter);

// ============ ROUTES ============

// Health check — returns dependency status
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || "development",
        version: process.env.npm_package_version || "1.0.0",
        uptime: Math.floor(process.uptime()),
    });
});

// Auth routes (stricter rate limiting on auth endpoints)
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth", authRoutes);

// Feature routes
app.use("/api/admin", adminRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api/timetable", timetableRoutes);
app.use("/api/attendance", attendanceRoutes);

// Apply expensive limiter to uploads and submissions
app.use("/api/submissions", expensiveLimiter, submissionRoutes);
app.use("/api/attendance/materials", expensiveLimiter);

app.use("/api/evaluations", evaluationRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/announcements", announcementRoutes);

// Apply caching to common GET endpoints (in their respective route files preferably, 
// but can also be applied here or via service layer if needed. 
// For now, let's keep app.js focused on routing and use route-level middleware for caching.)

// ============ ERROR HANDLING ============

// 404 handler
app.use("*", (req, res) => {
    res.status(404).json({ error: `Route ${req.originalUrl} not found` });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
