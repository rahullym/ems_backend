const jwt = require("jsonwebtoken");

const generateAccessToken = (user) => {
    return jwt.sign(
        {
            id: user._id,
            email: user.email,
            role: user.role,
            tokenVersion: user.tokenVersion || 0,
        },
        process.env.JWT_SECRET,
        // P0 FIX #3: Reduced from 7d to 15m. Short-lived access tokens limit
        // the damage window if a token is compromised.
        { expiresIn: process.env.JWT_EXPIRES_IN || "15m" }
    );
};

const generateRefreshToken = (user) => {
    return jwt.sign(
        {
            id: user._id,
            tokenVersion: user.tokenVersion || 0,
        },
        process.env.JWT_REFRESH_SECRET,
        // Reduced from 30d to 7d for tighter security
        { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" }
    );
};

const verifyAccessToken = (token) => {
    return jwt.verify(token, process.env.JWT_SECRET);
};

const verifyRefreshToken = (token) => {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

module.exports = {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
};
