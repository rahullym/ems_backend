import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Get user by email
export const getByEmail = query({
    args: { email: v.string() },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", args.email))
            .first();
    },
});

// Get user by ID
export const getById = query({
    args: { id: v.id("users") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

// P1 FIX #1: List users by role with PAGINATION
export const listByRole = query({
    args: {
        role: v.union(v.literal("admin"), v.literal("teacher"), v.literal("student")),
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const allUsers = await ctx.db
            .query("users")
            .withIndex("by_role", (q) => q.eq("role", args.role))
            .collect();

        return {
            users: allUsers.slice(offset, offset + limit),
            total: allUsers.length,
        };
    },
});

// P1 FIX #1: List all users with PAGINATION (merged with P0 Fix #1)
export const listAll = query({
    args: {
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const allUsers = await ctx.db.query("users").collect();

        return {
            users: allUsers.slice(offset, offset + limit),
            total: allUsers.length,
        };
    },
});

// Check if any admin exists
export const adminExists = query({
    args: {},
    handler: async (ctx) => {
        const admin = await ctx.db
            .query("users")
            .withIndex("by_role", (q) => q.eq("role", "admin"))
            .first();
        return !!admin;
    },
});

// Create a new user
export const create = mutation({
    args: {
        name: v.string(),
        email: v.string(),
        password: v.string(),
        role: v.union(v.literal("admin"), v.literal("teacher"), v.literal("student")),
        phone: v.optional(v.string()),
        isActive: v.boolean(),
        createdAt: v.string(),
        createdBy: v.optional(v.id("users")),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", args.email))
            .first();
        if (existing) {
            throw new Error("Email already registered");
        }
        return await ctx.db.insert("users", {
            ...args,
            tokenVersion: 0,
        });
    },
});

// P1 FIX #3: Atomic Onboarding (merged with P0 tokenVersion Fix)
export const createUserWithTeacherProfile = mutation({
    args: {
        name: v.string(),
        email: v.string(),
        password: v.string(),
        phone: v.optional(v.string()),
        createdBy: v.id("users"),
        employeeId: v.string(),
        department: v.optional(v.string()),
        qualification: v.optional(v.string()),
        joiningDate: v.string(),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", args.email))
            .first();

        if (existing) {
            throw new Error("User with this email already exists");
        }

        const userId = await ctx.db.insert("users", {
            name: args.name,
            email: args.email,
            password: args.password,
            role: "teacher",
            phone: args.phone,
            isActive: true,
            tokenVersion: 0,
            createdAt: new Date().toISOString(),
            createdBy: args.createdBy,
        });

        const profileId = await ctx.db.insert("teacherProfiles", {
            userId,
            employeeId: args.employeeId,
            department: args.department,
            qualification: args.qualification,
            joiningDate: args.joiningDate,
            subjectIds: [],
            classIds: [],
        });

        return { userId, profileId };
    },
});

// P1 FIX #3: Atomic Onboarding (merged with P0 tokenVersion Fix)
export const createUserWithStudentProfile = mutation({
    args: {
        name: v.string(),
        email: v.string(),
        password: v.string(),
        phone: v.optional(v.string()),
        createdBy: v.id("users"),
        studentId: v.string(),
        classId: v.optional(v.id("classes")),
        rollNumber: v.string(),
        parentName: v.optional(v.string()),
        parentPhone: v.optional(v.string()),
        dateOfBirth: v.optional(v.string()),
        joiningDate: v.string(),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("users")
            .withIndex("by_email", (q) => q.eq("email", args.email))
            .first();

        if (existing) {
            throw new Error("User with this email already exists");
        }

        const userId = await ctx.db.insert("users", {
            name: args.name,
            email: args.email,
            password: args.password,
            role: "student",
            phone: args.phone,
            isActive: true,
            tokenVersion: 0,
            createdAt: new Date().toISOString(),
            createdBy: args.createdBy,
        });

        const profileId = await ctx.db.insert("studentProfiles", {
            userId,
            studentId: args.studentId,
            classId: args.classId,
            rollNumber: args.rollNumber,
            parentName: args.parentName,
            parentPhone: args.parentPhone,
            dateOfBirth: args.dateOfBirth,
            joiningDate: args.joiningDate,
        });

        return { userId, profileId };
    },
});

// Update user details
export const update = mutation({
    args: {
        id: v.id("users"),
        name: v.optional(v.string()),
        email: v.optional(v.string()),
        password: v.optional(v.string()),
        phone: v.optional(v.string()),
        isActive: v.optional(v.boolean()),
        tokenVersion: v.optional(v.number()),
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

// Toggle user activity
export const toggleActive = mutation({
    args: { id: v.id("users") },
    handler: async (ctx, args) => {
        const user = await ctx.db.get(args.id);
        if (!user) throw new Error("User not found");
        await ctx.db.patch(args.id, { isActive: !user.isActive });
        return await ctx.db.get(args.id);
    },
});

// Token revocation helpers (from P0 Fix #3)
export const incrementTokenVersion = mutation({
    args: { userId: v.id("users") },
    handler: async (ctx, { userId }) => {
        const user = await ctx.db.get(userId);
        if (!user) throw new Error("User not found");
        const newVersion = (user.tokenVersion || 0) + 1;
        await ctx.db.patch(userId, { tokenVersion: newVersion });
        return newVersion;
    },
});

export const getTokenVersion = query({
    args: { userId: v.id("users") },
    handler: async (ctx, { userId }) => {
        const user = await ctx.db.get(userId);
        return user?.tokenVersion || 0;
    },
});

// P1 FIX #7: Batch retrieval of users to avoid N+1 patterns
export const getByIds = query({
    args: { ids: v.array(v.id("users")) },
    handler: async (ctx, args) => {
        const results = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
        return results.filter(Boolean).map((u) => {
            const { password, ...safeUser } = u!;
            return safeUser;
        });
    },
});

export const getByIdsMap = query({
    args: { ids: v.array(v.id("users")) },
    handler: async (ctx, args) => {
        const results = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
        const map: Record<string, any> = {};
        results.forEach((u) => {
            if (u) {
                const { password, ...safeUser } = u;
                map[u._id] = safeUser;
            }
        });
        return map;
    },
});
