/**
 * Auth Service
 *
 * Business logic for user authentication, token management, and password security.
 */

const bcrypt = require("bcryptjs");
const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require("../config/jwt");
const { createError } = require("../middleware/errorHandler");
const logger = require("../config/logger");

/**
 * Handle user login and token generation.
 */
const login = async (email, password) => {
    const user = await convex.query(api.users.getByEmail, { email });
    if (!user) throw createError(401, "Invalid email or password");
    if (!user.isActive) throw createError(403, "Account has been deactivated");

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) throw createError(401, "Invalid email or password");

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    logger.info({ userId: user._id }, "[AuthService] User logged in");

    const { password: _, ...safeUser } = user;
    return { accessToken, refreshToken, user: safeUser };
};

/**
 * Handle token refresh with version validation.
 */
const refresh = async (refreshToken) => {
    const decoded = verifyRefreshToken(refreshToken);
    const user = await convex.query(api.users.getById, { id: decoded.id });

    if (!user) throw createError(401, "User not found");
    if (!user.isActive) throw createError(403, "Account deactivated");

    const currentTokenVersion = user.tokenVersion || 0;
    const tokenVersion = decoded.tokenVersion !== undefined ? decoded.tokenVersion : 0;

    if (tokenVersion !== currentTokenVersion) {
        throw createError(401, "Token revoked. Please log in again.");
    }

    logger.debug({ userId: user._id }, "[AuthService] Token refreshed");
    return {
        accessToken: generateAccessToken(user),
        refreshToken: generateRefreshToken(user),
    };
};

/**
 * Change user password and invalidate all existing sessions.
 */
const changePassword = async (userId, currentPassword, newPassword) => {
    const user = await convex.query(api.users.getById, { id: userId });

    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) throw createError(401, "Current password incorrect");

    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await convex.mutation(api.users.update, { id: userId, password: hashedPassword });
    await convex.mutation(api.users.incrementTokenVersion, { userId });

    logger.info({ userId }, "[AuthService] Password changed and tokens revoked");
};

module.exports = { login, refresh, changePassword };
