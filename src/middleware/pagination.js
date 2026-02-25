/**
 * Pagination middleware - extracts limit & offset from query params
 * Usage: router.get('/users', paginate, controller)
 */
const paginate = (req, res, next) => {
    // Default to 50, max 100
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    // Ensure offset is non-negative
    const offset = Math.max(parseInt(req.query.offset) || 0, 0);

    req.pagination = { limit, offset };
    next();
};

/**
 * Helper to format paginated response consistently across all endpoints
 * 
 * @param {Array} data - The page of results
 * @param {number} total - Total count in database
 * @param {number} limit - Requested limit
 * @param {number} offset - Requested offset
 * @returns {Object} Formatted response
 */
const paginatedResponse = (data, total, limit, offset) => {
    return {
        data,
        pagination: {
            total,
            limit,
            offset,
            hasMore: offset + limit < total,
            nextOffset: offset + limit < total ? offset + limit : null,
        },
    };
};

module.exports = { paginate, paginatedResponse };
