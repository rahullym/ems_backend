/**
 * Utility helpers for common operations.
 */

/**
 * Split an array into chunks of a given size.
 * Used for batching bulk operations (e.g., notification fan-out).
 *
 * @param {Array} array - The array to chunk
 * @param {number} size - Maximum items per chunk
 * @returns {Array[]} Array of chunks
 */
const chunkArray = (array, size) => {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
        chunks.push(array.slice(i, i + size));
    }
    return chunks;
};

module.exports = { chunkArray };
