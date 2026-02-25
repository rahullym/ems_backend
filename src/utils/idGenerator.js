/**
 * Cryptographically secure ID generation.
 * Replaces the Math.random()-based version in admin.controller.js.
 * crypto.randomInt is available in Node.js >= 14.10 without any imports.
 */

const crypto = require("crypto");
const { ID_PREFIXES, ID_RANDOM_DIGITS } = require("./constants");

/**
 * @param {string} prefix  e.g. "TCH" or "STU"
 * @param {number} digits  length of the random numeric suffix (default 4)
 * @returns {string}  e.g. "TCH-2026-0472"
 */
const generateId = (prefix, digits = ID_RANDOM_DIGITS) => {
    const year = new Date().getFullYear();
    // crypto.randomInt(0, max) — cryptographically secure, replaces Math.random()
    const random = crypto.randomInt(0, 10 ** digits).toString().padStart(digits, "0");
    return `${prefix}-${year}-${random}`;
};

const generateEmployeeId = () => generateId(ID_PREFIXES.teacher);
const generateStudentId = () => generateId(ID_PREFIXES.student);

/**
 * Cryptographically secure temporary password.
 * @param {number} length
 * @returns {string}
 */
const generateSecurePassword = (length = 12) => {
    const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%";
    const randomBytes = crypto.randomBytes(length);
    return Array.from(randomBytes)
        .map((byte) => charset[byte % charset.length])
        .join("");
};

module.exports = { generateId, generateEmployeeId, generateStudentId, generateSecurePassword };
