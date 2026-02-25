import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Get student profile by userId
export const getByUserId = query({
    args: { userId: v.id("users") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("studentProfiles")
            .withIndex("by_userId", (q) => q.eq("userId", args.userId))
            .first();
    },
});

// Get student profile by studentId
export const getByStudentId = query({
    args: { studentId: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("studentProfiles")
            .withIndex("by_studentId", (q) => q.eq("studentId", args.studentId))
            .first();
    },
});

// List all student profiles
export const listAll = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("studentProfiles").collect();
    },
});

// List students by classId
export const listByClassId = query({
    args: { classId: v.id("classes") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("studentProfiles")
            .withIndex("by_classId", (q) => q.eq("classId", args.classId))
            .collect();
    },
});

// Create student profile
export const create = mutation({
    args: {
        userId: v.id("users"),
        studentId: v.string(),
        classId: v.optional(v.id("classes")),
        rollNumber: v.string(),
        parentName: v.optional(v.string()),
        parentPhone: v.optional(v.string()),
        dateOfBirth: v.optional(v.string()),
        joiningDate: v.string(),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("studentProfiles", args);
    },
});

// Update student profile
export const update = mutation({
    args: {
        id: v.id("studentProfiles"),
        classId: v.optional(v.id("classes")),
        rollNumber: v.optional(v.string()),
        parentName: v.optional(v.string()),
        parentPhone: v.optional(v.string()),
        dateOfBirth: v.optional(v.string()),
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

// Get student profile by ID
export const getById = query({
    args: { id: v.id("studentProfiles") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});
