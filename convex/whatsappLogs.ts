import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const create = mutation({
    args: {
        notificationId: v.string(),
        phone: v.string(),
        messageId: v.optional(v.string()),
        status: v.union(
            v.literal("queued"),
            v.literal("sent"),
            v.literal("delivered"),
            v.literal("failed")
        ),
        error: v.optional(v.string()),
        sentAt: v.number(),
        retryCount: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("whatsappLogs", {
            ...args,
            retryCount: args.retryCount || 0,
        });
    },
});

export const getByNotificationId = query({
    args: { notificationId: v.string() },
    handler: async (ctx, { notificationId }) => {
        return await ctx.db
            .query("whatsappLogs")
            .withIndex("by_notificationId", (q) => q.eq("notificationId", notificationId))
            .collect();
    },
});

export const getFailedMessages = query({
    args: { maxRetries: v.number() },
    handler: async (ctx, { maxRetries }) => {
        return await ctx.db
            .query("whatsappLogs")
            .withIndex("by_status", (q) => q.eq("status", "failed"))
            .collect()
            .then((logs) => logs.filter((log) => (log.retryCount || 0) < maxRetries));
    },
});

export const listAll = query({
    args: { status: v.optional(v.string()) },
    handler: async (ctx, { status }) => {
        const allLogs = await ctx.db.query("whatsappLogs").collect();
        if (!status) return allLogs;
        return allLogs.filter((log) => log.status === status);
    },
});

export const updateStatus = mutation({
    args: {
        id: v.id("whatsappLogs"),
        status: v.union(
            v.literal("queued"),
            v.literal("sent"),
            v.literal("delivered"),
            v.literal("failed")
        ),
        retryCount: v.optional(v.number()),
    },
    handler: async (ctx, { id, status, retryCount }) => {
        const updates: Record<string, unknown> = { status };
        if (retryCount !== undefined) updates.retryCount = retryCount;
        await ctx.db.patch(id, updates);
    },
});
