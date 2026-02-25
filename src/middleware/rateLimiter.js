const rateLimit = require("express-rate-limit");

/**
 * Rate Limiting Middleware
 * 
 * Uses default in-memory storage. 
 * Sufficient for single-instance deployments < 10k users.
 */

// Global limiter: 100 requests per 15 minutes per user/IP
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?._id || req.ip,
    message: { error: "Too many requests. Please try again later." },
});

// Stricter limiter for sensitive auth routes: 10 attempts per hour
const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.ip,
    message: { error: "Too many login attempts. Please try again later." },
});

// "Expensive" operation limiter (uploads, reports): 10 per minute
const expensiveLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?._id || req.ip,
    message: { error: "Rate limit exceeded for this operation." },
});

module.exports = { globalLimiter, authLimiter, expensiveLimiter };
