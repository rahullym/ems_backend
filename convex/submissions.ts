import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// ─── Queries ──────────────────────────────────────────────────────────────────

export const getById = query({
    args: { id: v.id("submissions") },
    handler: async (ctx, { id }) => {
        return await ctx.db.get(id);
    },
});

export const listByMaterial = query({
    args: {
        materialId: v.id("materials"),
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;

        const results = await ctx.db
            .query("submissions")
            .withIndex("by_materialId", (q) => q.eq("materialId", args.materialId))
            .collect();

        return {
            submissions: results.slice(offset, offset + limit),
            total: results.length,
        };
    },
});

export const listByStudent = query({
    args: { studentId: v.id("users") },
    handler: async (ctx, { studentId }) => {
        return await ctx.db
            .query("submissions")
            .withIndex("by_studentId", (q) => q.eq("studentId", studentId))
            .collect();
    },
});

export const getByAssignmentAndStudent = query({
    args: {
        materialId: v.id("materials"),
        studentId: v.id("users"),
    },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("submissions")
            .withIndex("by_materialId_studentId", (q) =>
                q.eq("materialId", args.materialId).eq("studentId", args.studentId)
            )
            .unique();
    },
});

// P1 FIX #7: Batch retrieval
export const getByIdsMap = query({
    args: { ids: v.array(v.id("submissions")) },
    handler: async (ctx, args) => {
        const results = await Promise.all(args.ids.map((id) => ctx.db.get(id)));
        const map: Record<string, any> = {};
        results.forEach((s) => {
            if (s) map[s._id] = s;
        });
        return map;
    },
});

// ─── Mutations ────────────────────────────────────────────────────────────────

// FEATURE #4: Updated create with isLate + penaltyPercent tracking
export const create = mutation({
    args: {
        materialId: v.id("materials"),
        studentId: v.id("users"),
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        fileUrls: v.array(v.string()),
        fileKeys: v.array(v.string()),
        isLate: v.optional(v.boolean()),
        penaltyPercent: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        // P1 FIX #12: Atomic Duplicate Check
        const existing = await ctx.db
            .query("submissions")
            .withIndex("by_materialId_studentId", (q) =>
                q.eq("materialId", args.materialId).eq("studentId", args.studentId)
            )
            .unique();

        if (existing) {
            throw new Error("You have already submitted this assignment");
        }

        return await ctx.db.insert("submissions", {
            materialId: args.materialId,
            studentId: args.studentId,
            classId: args.classId,
            subjectId: args.subjectId,
            fileUrls: args.fileUrls,
            fileKeys: args.fileKeys,
            status: "submitted",
            submittedAt: Date.now(),
            isLate: args.isLate || false,
            penaltyPercent: args.penaltyPercent || 0,
        });
    },
});

export const updateStatus = mutation({
    args: {
        id: v.id("submissions"),
        status: v.union(v.literal("submitted"), v.literal("evaluated"), v.literal("reopened")),
        evaluationId: v.optional(v.id("evaluations")),
    },
    handler: async (ctx, { id, status, evaluationId }) => {
        await ctx.db.patch(id, { status, evaluationId });
    },
});

export const remove = mutation({
    args: { id: v.id("submissions") },
    handler: async (ctx, { id }) => {
        await ctx.db.delete(id);
    },
});
