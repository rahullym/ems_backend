/**
 * Cache Middleware
 *
 * Automatically caches GET responses for a specified TTL.
 * Uses the request URL + User ID as the cache key.
 */

const cache = require("../config/cache");
const logger = require("../config/logger");

/**
 * Higher-order middleware to cache a response
 * @param {number} ttlSeconds - Time-to-live in seconds (default 5 mins)
 */
const cacheResponse = (ttlSeconds = 300) => {
    return async (req, res, next) => {
        // Only cache GET requests to prevent caching mutations
        if (req.method !== "GET") return next();

        // Unique key based on URL and user (or public for unauthenticated)
        const cacheKey = `cache:${req.originalUrl}:${req.user?._id || "public"}`;

        try {
            const cachedBody = await cache.get(cacheKey);
            if (cachedBody) {
                logger.debug({ cacheKey }, "Cache hit");
                return res.status(200).json(cachedBody);
            }

            // Patch res.json to capture the data before it's sent
            const originalJson = res.json.bind(res);
            res.json = (data) => {
                // If the response is successful, store it in cache
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    cache.set(cacheKey, data, ttlSeconds).catch((err) => {
                        logger.warn({ cacheKey, err: err.message }, "Failed to set cache after response");
                    });
                }
                return originalJson(data);
            };

            next();
        } catch (err) {
            logger.warn({ err: err.message }, "Cache middleware error — bypassing cache");
            next();
        }
    };
};

module.exports = { cacheResponse };
