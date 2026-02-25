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
        // Stop retrying if we've failed 10 times to prevent infinite log spam
        if (times > 10) return null;
        const delay = Math.min(times * 100, 3000);
        return delay;
    },
    maxRetriesPerRequest: 3,
};

let redis;

// If we're in development and no Redis host is explicitly provided, use the mock
if (process.env.NODE_ENV === "development" && !process.env.REDIS_HOST) {
    const RedisMock = require("ioredis-mock");
    redis = new RedisMock();
    logger.info({}, "Using ioredis-mock for local development");
} else {
    try {
        redis = new Redis(redisOptions);

        redis.on("connect", () => logger.info({}, "Redis connected"));
        redis.on("error", (err) => {
            // Only log if it's not a connection error or if we want to see it once
            logger.error({ err: err.message || err.toString() }, "Redis connection error");
        });
    } catch (err) {
        logger.error({ err: err.message }, "Failed to initialize Redis");
    }
}

const cache = {
    /**
     * Get a value from cache
     */
    async get(key) {
        try {
            const data = await redis.get(key);
            return data ? JSON.parse(data) : null;
        } catch (err) {
            logger.warn({ key, err: err.message }, "Cache get failed");
            return null;
        }
    },

    /**
     * Set a value in cache with TTL
     */
    async set(key, value, ttlSeconds = 300) {
        try {
            await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
            return true;
        } catch (err) {
            logger.warn({ key, err: err.message }, "Cache set failed");
            return false;
        }
    },

    /**
     * Delete a key from cache
     */
    async del(key) {
        try {
            await redis.del(key);
            return true;
        } catch (err) {
            logger.warn({ key, err: err.message }, "Cache del failed");
            return false;
        }
    },

    /**
     * Invalidate multiple keys matching a pattern
     */
    async invalidatePattern(pattern) {
        try {
            const keys = await redis.keys(pattern);
            if (keys.length > 0) {
                await redis.del(...keys);
            }
            return true;
        } catch (err) {
            logger.warn({ pattern, err: err.message }, "Cache invalidatePattern failed");
            return false;
        }
    },

    client: redis,
};

module.exports = cache;
