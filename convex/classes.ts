import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Get class by ID
export const getById = query({
    args: { id: v.id("classes") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

// P1 FIX #1: List all classes with PAGINATION
export const listAll = query({
    args: {
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const allClasses = await ctx.db.query("classes").collect();

        return {
            classes: allClasses.slice(offset, offset + limit),
            total: allClasses.length,
        };
    },
});

// P1 FIX #10: List only active classes using DB index
export const listActive = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db
            .query("classes")
            .withIndex("by_isActive", (q) => q.eq("isActive", true))
            .collect();
    },
});

// List classes by academic year
export const listByAcademicYear = query({
    args: { academicYear: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("classes")
            .withIndex("by_academicYear", (q) => q.eq("academicYear", args.academicYear))
            .collect();
    },
});

// Create a new class
export const create = mutation({
    args: {
        name: v.string(),
        section: v.string(),
        academicYear: v.string(),
        teacherId: v.optional(v.id("users")),
        subjectIds: v.array(v.id("subjects")),
        studentIds: v.array(v.id("users")),
        isActive: v.boolean(),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("classes")
            .withIndex("by_academicYear", (q) => q.eq("academicYear", args.academicYear))
            .collect();

        const duplicate = existing.find(
            (c) => c.name === args.name && c.section === args.section
        );
        if (duplicate) {
            throw new Error("Class with this name and section already exists for this year");
        }

        return await ctx.db.insert("classes", args);
    },
});

// Update class details
export const update = mutation({
    args: {
        id: v.id("classes"),
        name: v.optional(v.string()),
        section: v.optional(v.string()),
        academicYear: v.optional(v.string()),
        teacherId: v.optional(v.id("users")),
        subjectIds: v.optional(v.array(v.id("subjects"))),
        studentIds: v.optional(v.array(v.id("users"))),
        isActive: v.optional(v.boolean()),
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

// Soft-delete/deactivate a class
export const remove = mutation({
    args: { id: v.id("classes") },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, { isActive: false });
        return { success: true };
    },
});

// P1 FIX #7: Batch retrieval of classes
export const getByIds = query({
    args: { ids: v.array(v.id("classes")) },
    handler: async (ctx, args) => {
        const results = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
        return results.filter(Boolean);
    },
});

export const getByIdsMap = query({
    args: { ids: v.array(v.id("classes")) },
    handler: async (ctx, args) => {
        const results = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
        const map: Record<string, any> = {};
        results.forEach((c) => {
            if (c) map[c._id] = c;
        });
        return map;
    },
});
