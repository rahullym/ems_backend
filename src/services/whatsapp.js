/**
 * WhatsApp Integration via Twilio (Feature #1) — REFACTORED
 * Uses structured logger + exponential-backoff retry on Twilio API calls.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const logger = require("../config/logger");
const { retry } = require("../utils/retry");
const { WHATSAPP_MAX_RETRIES, WHATSAPP_BATCH_DELAY_MS } = require("../utils/constants");

// Lazily initialise the Twilio client so the server can boot without credentials
let _client = null;
const getTwilioClient = () => {
    if (!_client) {
        const twilio = require("twilio");
        const sid = process.env.TWILIO_ACCOUNT_SID;
        const token = process.env.TWILIO_AUTH_TOKEN;
        if (!sid || !token) {
            throw new Error(
                "Twilio credentials not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env"
            );
        }
        _client = twilio(sid, token);
    }
    return _client;
};

/**
 * Send a single WhatsApp message via Twilio with automatic retry on transient errors.
 * @returns {{ success: boolean, messageId?: string, error?: string }}
 */
const sendWhatsApp = async (to, message, relatedId) => {
    if (!to || !to.startsWith("+")) {
        const err = `Invalid phone number (must be E.164): ${to}`;
        logger.warn({ to, relatedId }, `[WhatsApp] ${err}`);
        await convex.mutation(api.whatsappLogs.create, {
            notificationId: String(relatedId), phone: to || "unknown",
            status: "failed", error: err, sentAt: Date.now(),
        });
        return { success: false, error: err };
    }

    const from = `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`;
    const recipient = `whatsapp:${to}`;

    try {
        const result = await retry(
            async () => {
                const client = getTwilioClient();
                return await client.messages.create({ from, to: recipient, body: message });
            },
            {
                maxRetries: WHATSAPP_MAX_RETRIES,
                delayMs: 500,
                onRetry: (attempt, waitMs, err) => {
                    logger.warn({ to, attempt, waitMs, err: err.message }, "[WhatsApp] Retrying send");
                },
            }
        );

        await convex.mutation(api.whatsappLogs.create, {
            notificationId: String(relatedId), phone: to, messageId: result.sid,
            status: result.status === "queued" ? "queued" : "sent", sentAt: Date.now(),
        });

        logger.info({ to, sid: result.sid }, "[WhatsApp] Message sent");
        return { success: true, messageId: result.sid };
    } catch (err) {
        const errMsg = err.message || String(err);
        logger.error({ to, relatedId, err: errMsg }, "[WhatsApp] Send failed after retries");

        await convex.mutation(api.whatsappLogs.create, {
            notificationId: String(relatedId), phone: to,
            status: "failed", error: errMsg, sentAt: Date.now(),
        });
        return { success: false, error: errMsg };
    }
};

/**
 * Send WhatsApp messages to multiple recipients with rate-limiting.
 * Twilio's WhatsApp sandbox allows ~1 msg/sec; production throughput is higher,
 * but the 1-second delay is kept as a safe default.
 *
 * @param {string[]} recipients - Array of E.164 phone numbers
 * @param {string}  message     - Shared message body
 * @param {string}  relatedId   - Notification ID for tracking
 * @returns {Array<{ phone: string, success: boolean, messageId?: string, error?: string }>}
 */
const sendWhatsAppBatch = async (recipients, message, relatedId) => {
    const results = [];

    for (const phone of recipients) {
        const result = await sendWhatsApp(phone, message, relatedId);
        results.push({ phone, ...result });

        // Rate-limit: 1 message per second (safe for Twilio sandbox & production)
        await new Promise((resolve) => setTimeout(resolve, WHATSAPP_BATCH_DELAY_MS));
    }

    return results;
};

/**
 * Retry failed WhatsApp messages (intended for a cron job / scheduled task).
 * Only retries messages that have failed fewer than `maxRetries` times.
 *
 * @param {number} maxRetries - Maximum number of attempts before giving up
 */
const retryFailedMessages = async (maxRetries = 3) => {
    let failedLogs;
    try {
        failedLogs = await convex.query(api.whatsappLogs.getFailedMessages, { maxRetries });
    } catch (err) {
        logger.error({ err: err.message }, "[WhatsApp] Could not fetch failed logs");
        return;
    }

    logger.info({ count: failedLogs.length }, "[WhatsApp] Retrying failed messages");

    for (const log of failedLogs) {
        try {
            // Fetch the related notification to get the original message body
            const notification = await convex.query(api.notifications.getById, {
                id: log.notificationId,
            });

            if (!notification) {
                console.warn(`[WhatsApp] Notification ${log.notificationId} not found — skipping`);
                continue;
            }

            // Update retry count first to avoid re-processing on failure
            await convex.mutation(api.whatsappLogs.updateStatus, {
                id: log._id,
                status: "queued",
                retryCount: (log.retryCount || 0) + 1,
            });

            await sendWhatsApp(log.phone, notification.message, log.notificationId);
        } catch (err) {
            console.error(`[WhatsApp] Retry failed for ${log.phone}:`, err.message);
        }
    }
};

module.exports = { sendWhatsApp, sendWhatsAppBatch, retryFailedMessages };
