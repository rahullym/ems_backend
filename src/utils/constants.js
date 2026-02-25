/**
 * Application-wide constants.
 * Replace every magic number / string reference with these.
 * Centralised here so a single commit changes the value everywhere.
 */

// ─── Rate Limiting ─────────────────────────────────────────────────────────────
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;   // 15 minutes
const RATE_LIMIT_GLOBAL_MAX = 100;
const RATE_LIMIT_AUTH_MAX = 10;

// ─── JWT ───────────────────────────────────────────────────────────────────────
const JWT_ACCESS_EXPIRY = "15m";
const JWT_REFRESH_EXPIRY = "7d";

// ─── File Uploads ───────────────────────────────────────────────────────────────
const FILE_SIZE_LIMIT_BYTES = 50 * 1024 * 1024; // 50 MB
const BODY_JSON_LIMIT = "10mb";
const ALLOWED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/gif",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

// ─── Material Types ─────────────────────────────────────────────────────────────
const MATERIAL_TYPES = ["note", "assignment", "resource", "homework", "practice", "test", "testPaper"];
const ASSIGNMENT_TYPES = ["assignment", "homework", "test", "testPaper", "practice"];

// ─── Pagination ─────────────────────────────────────────────────────────────────
const DEFAULT_PAGE_LIMIT = 50;
const MAX_PAGE_LIMIT = 200;

// ─── Bcrypt ─────────────────────────────────────────────────────────────────────
const BCRYPT_SALT_ROUNDS = 12;

// ─── ID Generation ──────────────────────────────────────────────────────────────
const ID_RANDOM_DIGITS = 4;
const ID_PREFIXES = {
    teacher: "TCH",
    student: "STU",
};

// ─── Reminders ──────────────────────────────────────────────────────────────────
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;        // +5:30 in ms
const CLASS_REMINDER_WINDOW_MIN_MS = 55 * 60 * 1000; // 55 min
const CLASS_REMINDER_WINDOW_MAX_MS = 65 * 60 * 1000; // 65 min
const ASSIGNMENT_REMINDER_HOURS = 24;
const REMINDER_LOG_RETENTION_DAYS = 7;

// ─── WhatsApp ───────────────────────────────────────────────────────────────────
const WHATSAPP_BATCH_DELAY_MS = 1000; // Twilio rate limit: ~1 msg/s
const WHATSAPP_MAX_RETRIES = 3;

// ─── Graceful Shutdown ──────────────────────────────────────────────────────────
const SHUTDOWN_TIMEOUT_MS = 30 * 1000; // 30 seconds

// ─── Temp Password ──────────────────────────────────────────────────────────────
const TEMP_PASSWORD_LENGTH = 12;
const TEMP_PASSWORD_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%";

module.exports = {
    RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_GLOBAL_MAX,
    RATE_LIMIT_AUTH_MAX,
    JWT_ACCESS_EXPIRY,
    JWT_REFRESH_EXPIRY,
    FILE_SIZE_LIMIT_BYTES,
    BODY_JSON_LIMIT,
    ALLOWED_FILE_TYPES,
    MATERIAL_TYPES,
    ASSIGNMENT_TYPES,
    DEFAULT_PAGE_LIMIT,
    MAX_PAGE_LIMIT,
    BCRYPT_SALT_ROUNDS,
    ID_RANDOM_DIGITS,
    ID_PREFIXES,
    IST_OFFSET_MS,
    CLASS_REMINDER_WINDOW_MIN_MS,
    CLASS_REMINDER_WINDOW_MAX_MS,
    ASSIGNMENT_REMINDER_HOURS,
    REMINDER_LOG_RETENTION_DAYS,
    WHATSAPP_BATCH_DELAY_MS,
    WHATSAPP_MAX_RETRIES,
    SHUTDOWN_TIMEOUT_MS,
    TEMP_PASSWORD_LENGTH,
    TEMP_PASSWORD_CHARSET,
};
