/**
 * Redis Cache Configuration
 *
 * Uses ioredis for high-performance key-value storage.
 * Provides a standardized interface for getting/setting/deleting cache keys.
 */

const Redis = require("ioredis");
const logger = require("./logger");

const redisOptions = {
    host: process.env.REDIS_HOST || "localhost",
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    retryStrategy: (times) => {
        if (times > 10) return null;
        return Math.min(times * 100, 3000);
    },
    maxRetriesPerRequest: 3,
};

let redis;
let isUsingMock = false;

// Determine if we should use Redit or Fallback
const shouldConnectRedis = process.env.REDIS_HOST || process.env.REDIS_URL;

if (process.env.NODE_ENV === "development" && !shouldConnectRedis) {
    try {
        const RedisMock = require("ioredis-mock");
        redis = new RedisMock();
        isUsingMock = true;
        logger.info({}, "Using ioredis-mock for local development");
    } catch (e) {
        logger.warn({}, "ioredis-mock not found, falling back to memory");
    }
} else if (shouldConnectRedis) {
    try {
        redis = new Redis(process.env.REDIS_URL || redisOptions);
        redis.on("error", (err) => {
            logger.error({ err: err.message }, "Redis connection error — cache may be unavailable");
        });
    } catch (err) {
        logger.error({ err: err.message }, "Failed to initialize Redis client");
    }
}

// In-memory fallback if Redis fails or isn't configured
const memoryCache = new Map();

const cache = {
    async get(key) {
        try {
            if (redis && (shouldConnectRedis || isUsingMock)) {
                const data = await redis.get(key);
                return data ? JSON.parse(data) : null;
            }
            // Fallback to memory
            const entry = memoryCache.get(key);
            if (entry && entry.expiry > Date.now()) {
                return entry.value;
            }
            if (entry) memoryCache.delete(key);
            return null;
        } catch (err) {
            logger.warn({ key, err: err.message }, "Cache get failed (fallback used)");
            return null;
        }
    },

    async set(key, value, ttlSeconds = 300) {
        try {
            if (redis && (shouldConnectRedis || isUsingMock)) {
                await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
                return true;
            }
            // Fallback to memory
            memoryCache.set(key, {
                value,
                expiry: Date.now() + ttlSeconds * 1000,
            });
            return true;
        } catch (err) {
            logger.warn({ key, err: err.message }, "Cache set failed (fallback used)");
            return false;
        }
    },

    async del(key) {
        try {
            if (redis && (shouldConnectRedis || isUsingMock)) {
                await redis.del(key);
                return true;
            }
            memoryCache.delete(key);
            return true;
        } catch (err) {
            return false;
        }
    },

    async invalidatePattern(pattern) {
        try {
            if (redis && (shouldConnectRedis || isUsingMock)) {
                const keys = await redis.keys(pattern);
                if (keys.length > 0) await redis.del(...keys);
                return true;
            }
            // Memory pattern invalidation
            const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");
            for (const key of memoryCache.keys()) {
                if (regex.test(key)) memoryCache.delete(key);
            }
            return true;
        } catch (err) {
            return false;
        }
    },

    client: redis,
};

module.exports = cache;
