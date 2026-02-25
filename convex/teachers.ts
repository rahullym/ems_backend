import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Get teacher profile by userId
export const getByUserId = query({
    args: { userId: v.id("users") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("teacherProfiles")
            .withIndex("by_userId", (q) => q.eq("userId", args.userId))
            .first();
    },
});

// Get teacher profile by employeeId
export const getByEmployeeId = query({
    args: { employeeId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("teacherProfiles")
            .withIndex("by_employeeId", (q) => q.eq("employeeId", args.employeeId))
            .first();
    },
});

// List all teacher profiles
export const listAll = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("teacherProfiles").collect();
    },
});

// Create teacher profile
export const create = mutation({
    args: {
        userId: v.id("users"),
        employeeId: v.string(),
        department: v.optional(v.string()),
        qualification: v.optional(v.string()),
        joiningDate: v.string(),
        subjectIds: v.array(v.id("subjects")),
        classIds: v.array(v.id("classes")),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("teacherProfiles", args);
    },
});

// Update teacher profile
export const update = mutation({
    args: {
        id: v.id("teacherProfiles"),
        department: v.optional(v.string()),
        qualification: v.optional(v.string()),
        subjectIds: v.optional(v.array(v.id("subjects"))),
        classIds: v.optional(v.array(v.id("classes"))),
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

// Get teacher profile by ID
export const getById = query({
    args: { id: v.id("teacherProfiles") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});
