class AppError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

const createError = (statusCode, message) => {
    return new AppError(statusCode, message);
};

const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal Server Error";

    // Multer file size error
    if (err.code === "LIMIT_FILE_SIZE") {
        statusCode = 400;
        message = "File size exceeds the 50MB limit";
    }

    // JWT errors
    if (err.name === "JsonWebTokenError") {
        statusCode = 401;
        message = "Invalid token";
    }

    if (err.name === "TokenExpiredError") {
        statusCode = 401;
        message = "Token expired";
    }

    // Convex errors
    if (err.message && err.message.includes("Could not find")) {
        statusCode = 404;
        message = "Resource not found";
    }

    if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") {
        console.error("ERROR 💥:", err);
    }

    res.status(statusCode).json({ error: message });
};

module.exports = { AppError, createError, errorHandler };
