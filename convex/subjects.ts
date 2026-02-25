import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Get subject by ID
export const getById = query({
    args: { id: v.id("subjects") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

// P1 FIX #1: List all subjects with PAGINATION
export const listAll = query({
    args: {
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const all = await ctx.db.query("subjects").collect();

        return {
            subjects: all.slice(offset, offset + limit),
            total: all.length,
        };
    },
});

// Get subject by code
export const getByCode = query({
    args: { code: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("subjects")
            .withIndex("by_code", (q) => q.eq("code", args.code))
            .first();
    },
});

// Create subject
export const create = mutation({
    args: {
        name: v.string(),
        code: v.string(),
        description: v.optional(v.string()),
        totalHours: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("subjects")
            .withIndex("by_code", (q) => q.eq("code", args.code))
            .first();
        if (existing) {
            throw new Error("Subject code already exists");
        }
        return await ctx.db.insert("subjects", args);
    },
});

// Update subject
export const update = mutation({
    args: {
        id: v.id("subjects"),
        name: v.optional(v.string()),
        code: v.optional(v.string()),
        description: v.optional(v.string()),
        totalHours: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const { id, ...updates } = args;
        const cleanUpdates: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(updates)) {
            if (value !== undefined) {
                cleanUpdates[key] = value;
            }
        }
        await ctx.db.patch(id, cleanUpdates);
        return await ctx.db.get(id);
    },
});

// P1 FIX #7: Batch retrieval of subjects
export const getByIds = query({
    args: { ids: v.array(v.id("subjects")) },
    handler: async (ctx, args) => {
        const results = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
        return results.filter(Boolean);
    },
});

export const getByIdsMap = query({
    args: { ids: v.array(v.id("subjects")) },
    handler: async (ctx, args) => {
        const results = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
        const map: Record<string, any> = {};
        results.forEach((s) => {
            if (s) map[s._id] = s;
        });
        return map;
    },
});
