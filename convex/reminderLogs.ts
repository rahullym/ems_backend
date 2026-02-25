import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Check whether a reminder has already been sent.
 * key format:
 *   class reminders     → "class:<timetableSlotId>:<YYYY-MM-DD>"
 *   assignment reminders → "assignment:<materialId>:<studentId>"
 */
export const isSent = query({
    args: { key: v.string() },
    handler: async (ctx, { key }) => {
        const existing = await ctx.db
            .query("reminderLogs")
            .withIndex("by_key", (q) => q.eq("key", key))
            .first();
        return existing !== null;
    },
});

/**
 * Mark a reminder as sent (idempotency write).
 */
export const markSent = mutation({
    args: {
        key: v.string(),
        type: v.union(
            v.literal("class_reminder"),
            v.literal("assignment_reminder")
        ),
    },
    handler: async (ctx, args) => {
        // Guard against race condition duplicates
        const existing = await ctx.db
            .query("reminderLogs")
            .withIndex("by_key", (q) => q.eq("key", args.key))
            .first();

        if (existing) return existing._id;

        return await ctx.db.insert("reminderLogs", {
            key: args.key,
            type: args.type,
            sentAt: Date.now(),
        });
    },
});

/**
 * Housekeeping: delete reminder log entries older than cutoffTs.
 * Call this daily (e.g. at midnight) to keep the table small.
 */
export const cleanup = mutation({
    args: { cutoffTs: v.number() },
    handler: async (ctx, { cutoffTs }) => {
        const old = await ctx.db
            .query("reminderLogs")
            .collect();

        const toDelete = old.filter((r) => r.sentAt < cutoffTs);
        await Promise.all(toDelete.map((r) => ctx.db.delete(r._id)));
        return { deleted: toDelete.length };
    },
});
