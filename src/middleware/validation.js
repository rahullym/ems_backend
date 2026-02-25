const { createError } = require("./errorHandler");

/**
 * Email validation check
 * 
 * @param {string} email 
 */
const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
        throw createError(400, "Invalid email format");
    }
};

/**
 * Phone validation (numeric digits only, common formats)
 * 
 * @param {string} phone 
 */
const validatePhone = (phone) => {
    if (!phone) return;
    const phoneRegex = /^\+?[\d\s-]{8,15}$/;
    if (!phoneRegex.test(phone)) {
        throw createError(400, "Phone number format is invalid");
    }
};

/**
 * Positive number validation
 * 
 * @param {any} value 
 * @param {string} fieldName 
 */
const validatePositiveNumber = (value, fieldName) => {
    const num = Number(value);
    if (isNaN(num) || num < 0) {
        throw createError(400, `${fieldName} must be a positive number`);
    }
    return num;
};

/**
 * Ensure date is not in the future for historical events
 * 
 * @param {string} dateString 
 * @param {string} fieldName 
 */
const validatePastDate = (dateString, fieldName) => {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
        throw createError(400, `${fieldName} is not a valid date`);
    }
    if (date > new Date()) {
        throw createError(400, `${fieldName} cannot be in the future`);
    }
    return dateString;
};

/**
 * Standard string length constraints
 * 
 * @param {string} str 
 * @param {string} fieldName 
 * @param {number} min 
 * @param {number} max 
 */
const validateStringLength = (str, fieldName, min, max) => {
    if (!str || str.length < min || str.length > max) {
        throw createError(400, `${fieldName} must be between ${min} and ${max} characters`);
    }
};

/**
 * Marks validation (percentage or raw)
 * 
 * @param {number} marks 
 * @param {number} maxMarks 
 */
const validateMarks = (marks, maxMarks) => {
    const num = validatePositiveNumber(marks, "Marks");
    if (num > maxMarks) {
        throw createError(400, `Marks (${num}) cannot exceed maximum allowed (${maxMarks})`);
    }
    return num;
};

/**
 * Time format validation (HH:MM or HH:MM:SS)
 * 
 * @param {string} time 
 * @param {string} fieldName 
 */
const validateTimeFormat = (time, fieldName) => {
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):([0-5][0-9])(:[0-5][0-9])?$/;
    if (!time || !timeRegex.test(time)) {
        throw createError(400, `${fieldName} must be in HH:MM format (24-hour)`);
    }
};

/**
 * Day of week index (0-6)
 * 
 * @param {number} day 
 */
const validateDayOfWeek = (day) => {
    const num = Number(day);
    if (isNaN(num) || num < 0 || num > 6) {
        throw createError(400, "dayOfWeek must be between 0 (Sunday) and 6 (Saturday)");
    }
    return num;
};

module.exports = {
    validateEmail,
    validatePhone,
    validatePositiveNumber,
    validatePastDate,
    validateStringLength,
    validateMarks,
    validateTimeFormat,
    validateDayOfWeek,
};
