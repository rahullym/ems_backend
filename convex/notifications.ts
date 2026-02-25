import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// P1 FIX #1: Get notifications with PAGINATION
export const getByUserId = query({
    args: {
        userId: v.id("users"), // Fix #5: Use v.id()
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const allNotifications = await ctx.db
            .query("notifications")
            .withIndex("by_userId", (q) => q.eq("userId", args.userId))
            .order("desc")
            .collect();

        return {
            notifications: allNotifications.slice(offset, offset + limit),
            total: allNotifications.length,
        };
    },
});

export const getUnreadCount = query({
    args: { userId: v.id("users") }, // Fix #5
    handler: async (ctx, { userId }) => {
        const unread = await ctx.db
            .query("notifications")
            .withIndex("by_userId_isRead", (q) =>
                q.eq("userId", userId).eq("isRead", false)
            )
            .collect();
        return unread.length;
    },
});

export const getById = query({
    args: { id: v.id("notifications") },
    handler: async (ctx, { id }) => {
        return await ctx.db.get(id);
    },
});

export const create = mutation({
    args: {
        userId: v.id("users"), // Fix #5
        type: v.union(
            v.literal("assignment_created"),
            v.literal("assignment_reminder"),
            v.literal("class_reminder"),
            v.literal("evaluation_ready"),
            v.literal("class_scheduled"),
            v.literal("class_rescheduled"),
            v.literal("announcement")
        ),
        title: v.string(),
        message: v.string(),
        relatedId: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("notifications", {
            ...args,
            isRead: false,
            createdAt: Date.now(),
        });
    },
});

// P0 FIX #2: Batch creation support
export const createBatch = mutation({
    args: {
        userIds: v.array(v.id("users")), // Fix #5
        type: v.union(
            v.literal("assignment_created"),
            v.literal("assignment_reminder"),
            v.literal("class_reminder"),
            v.literal("evaluation_ready"),
            v.literal("class_scheduled"),
            v.literal("class_rescheduled"),
            v.literal("announcement")
        ),
        title: v.string(),
        message: v.string(),
        relatedId: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const { userIds, ...notificationData } = args;
        const timestamp = Date.now();

        const results = await Promise.all(
            userIds.map((userId) =>
                ctx.db.insert("notifications", {
                    userId,
                    ...notificationData,
                    isRead: false,
                    createdAt: timestamp,
                })
            )
        );

        return { created: results.length };
    },
});

export const markAsRead = mutation({
    args: { id: v.id("notifications") },
    handler: async (ctx, { id }) => {
        await ctx.db.patch(id, { isRead: true });
    },
});

export const markAllAsRead = mutation({
    args: { userId: v.id("users") }, // Fix #5
    handler: async (ctx, { userId }) => {
        const unread = await ctx.db
            .query("notifications")
            .withIndex("by_userId_isRead", (q) =>
                q.eq("userId", userId).eq("isRead", false)
            )
            .collect();

        await Promise.all(unread.map((n) => ctx.db.patch(n._id, { isRead: true })));
    },
});
