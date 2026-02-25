/**
 * Generic exponential-backoff retry utility.
 * Used by WhatsApp, S3, and any other external service calls.
 *
 * @template T
 * @param {() => Promise<T>} fn         - Async function to retry
 * @param {object}           [options]
 * @param {number}           [options.maxRetries=3]   - Maximum attempts (including the first)
 * @param {number}           [options.delayMs=1000]   - Initial delay in ms
 * @param {number}           [options.backoffFactor=2] - Multiplier per retry
 * @param {(attempt: number, waitMs: number, err: Error) => void} [options.onRetry]
 * @returns {Promise<T>}
 */
const retry = async (fn, options = {}) => {
    const {
        maxRetries = 3,
        delayMs = 1000,
        backoffFactor = 2,
        onRetry = () => { },
    } = options;

    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (err) {
            lastError = err;

            if (attempt < maxRetries) {
                const waitMs = delayMs * Math.pow(backoffFactor, attempt - 1);
                onRetry(attempt, waitMs, err);
                await new Promise((resolve) => setTimeout(resolve, waitMs));
            }
        }
    }

    throw lastError;
};

/**
 * Retry only if the error is considered transient (network / 5xx).
 * Pass as the fn wrapper to avoid retrying on e.g. 401 / validation errors.
 */
const isTransientError = (err) => {
    if (!err) return false;
    const msg = err.message || "";
    return (
        msg.includes("ECONNRESET") ||
        msg.includes("ETIMEDOUT") ||
        msg.includes("ENOTFOUND") ||
        msg.includes("socket hang up") ||
        (err.status >= 500 && err.status < 600)
    );
};

module.exports = { retry, isTransientError };
