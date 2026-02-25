import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// P1 FIX #1: Added pagination to announcements
export const listAll = query({
    args: {
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const all = await ctx.db.query("announcements").order("desc").collect();

        return {
            announcements: all.slice(offset, offset + limit),
            total: all.length,
        };
    },
});

export const listByRole = query({
    args: {
        targetRole: v.union(v.literal("teacher"), v.literal("student"), v.literal("all")),
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        let q;
        if (args.targetRole === "all") {
            q = ctx.db.query("announcements").order("desc");
        } else {
            q = ctx.db
                .query("announcements")
                .withIndex("by_targetRole", (q) => q.eq("targetRole", args.targetRole))
                .order("desc");
        }

        const results = await q.collect();

        return {
            announcements: results.slice(offset, offset + limit),
            total: results.length,
        };
    },
});

export const listByClassId = query({
    args: {
        classId: v.id("classes"), // Fix #5: Use v.id()
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const results = await ctx.db
            .query("announcements")
            .withIndex("by_targetClassId", (q) => q.eq("targetClassId", args.classId))
            .order("desc")
            .collect();

        return {
            announcements: results.slice(offset, offset + limit),
            total: results.length,
        };
    },
});

export const create = mutation({
    args: {
        postedBy: v.id("users"), // Fix #5: Use v.id()
        targetRole: v.optional(v.union(v.literal("teacher"), v.literal("student"), v.literal("all"))),
        targetClassId: v.optional(v.id("classes")), // Fix #5: Use v.id()
        title: v.string(),
        message: v.string(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("announcements", {
            ...args,
            createdAt: Date.now(),
        });
    },
});

export const remove = mutation({
    args: { id: v.id("announcements") },
    handler: async (ctx, { id }) => {
        await ctx.db.delete(id);
    },
});
