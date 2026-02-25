import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

const annotationSchema = v.object({
    id: v.string(),
    type: v.union(
        v.literal("tick"),
        v.literal("cross"),
        v.literal("underline"),
        v.literal("circle"),
        v.literal("comment")
    ),
    pageIndex: v.number(),
    x: v.number(),
    y: v.number(),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    text: v.optional(v.string()),
    color: v.optional(v.string()),
});

// ─── Queries ──────────────────────────────────────────────────────────────────

export const getById = query({
    args: { id: v.id("evaluations") },
    handler: async (ctx, { id }) => {
        return await ctx.db.get(id);
    },
});

export const getBySubmissionId = query({
    args: { submissionId: v.id("submissions") },
    handler: async (ctx, { submissionId }) => {
        return await ctx.db
            .query("evaluations")
            .withIndex("by_submissionId", (q) => q.eq("submissionId", submissionId))
            .unique();
    },
});

export const listByTeacherId = query({
    args: { teacherId: v.id("users") },
    handler: async (ctx, { teacherId }) => {
        return await ctx.db
            .query("evaluations")
            .withIndex("by_teacherId", (q) => q.eq("teacherId", teacherId))
            .collect();
    },
});

export const listByStudent = query({
    args: { studentId: v.id("users") },
    handler: async (ctx, { studentId }) => {
        return await ctx.db
            .query("evaluations")
            .withIndex("by_studentId", (q) => q.eq("studentId", studentId))
            .collect();
    },
});

// P1 FIX #7: Batch retrieval
export const getByIdsMap = query({
    args: { ids: v.array(v.id("evaluations")) },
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

export const create = mutation({
    args: {
        submissionId: v.id("submissions"),
        studentId: v.id("users"),
        materialId: v.id("materials"),
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        teacherId: v.id("users"),
        annotations: v.array(annotationSchema),
        score: v.number(),
        remarks: v.optional(v.string()),
        state: v.union(v.literal("draft"), v.literal("final")),
    },
    handler: async (ctx, args) => {
        const evaluationId = await ctx.db.insert("evaluations", {
            ...args,
            evaluatedAt: Date.now(),
            changeLog: [
                {
                    timestamp: Date.now(),
                    action: args.state === "draft" ? "created" : "finalized",
                    by: args.teacherId,
                    // Initial create: no diff changes needed
                    changes: {
                        annotationsAdded: args.annotations.length,
                        annotationsRemoved: 0,
                        marksChanged: false,
                        oldMarks: args.score,
                        newMarks: args.score,
                    },
                },
            ],
        });

        // Update submission status if finalized
        if (args.state === "final") {
            await ctx.db.patch(args.submissionId, {
                status: "evaluated",
                evaluationId,
            });
        }

        return evaluationId;
    },
});

// FEATURE #7: Detailed change logging — diffs annotation added/removed, marks changes
export const update = mutation({
    args: {
        id: v.id("evaluations"),
        annotations: v.array(annotationSchema),
        score: v.number(),
        remarks: v.optional(v.string()),
        state: v.union(v.literal("draft"), v.literal("final")),
        userId: v.id("users"),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db.get(args.id);
        if (!existing) throw new Error("Evaluation not found");

        // P1 FIX #13: Atomic State Check
        if (existing.state === "final" && args.state === "final") {
            throw new Error("Cannot modify a finalized evaluation. Please reopen it first.");
        }

        // FEATURE #7: Calculate annotation diff for detailed change logging
        const oldAnnotationIds = new Set(existing.annotations.map((a: { id: string }) => a.id));
        const newAnnotationIds = new Set(args.annotations.map((a) => a.id));

        const annotationsAdded = [...newAnnotationIds].filter((id) => !oldAnnotationIds.has(id)).length;
        const annotationsRemoved = [...oldAnnotationIds].filter((id) => !newAnnotationIds.has(id)).length;
        const marksChanged = existing.score !== args.score;

        const newLogEntry = {
            timestamp: Date.now(),
            action: args.state === "final" ? "finalized" : "updated",
            by: args.userId,
            changes: {
                annotationsAdded,
                annotationsRemoved,
                marksChanged,
                oldMarks: existing.score,
                newMarks: args.score,
            },
        };

        await ctx.db.patch(args.id, {
            annotations: args.annotations,
            score: args.score,
            remarks: args.remarks,
            state: args.state,
            evaluatedAt: Date.now(),
            changeLog: [...existing.changeLog, newLogEntry],
        });

        // Update submission status if finalizing now
        if (existing.state === "draft" && args.state === "final") {
            await ctx.db.patch(existing.submissionId, {
                status: "evaluated",
                evaluationId: args.id,
            });
        }
    },
});

export const reopen = mutation({
    args: {
        id: v.id("evaluations"),
        reopenedBy: v.id("users"),
    },
    handler: async (ctx, args) => {
        const existing = await ctx.db.get(args.id);
        if (!existing) throw new Error("Evaluation not found");

        await ctx.db.patch(args.id, {
            state: "draft",
            reopenedBy: args.reopenedBy,
            reopenedAt: Date.now(),
            changeLog: [
                ...existing.changeLog,
                {
                    timestamp: Date.now(),
                    action: "reopened",
                    by: args.reopenedBy,
                    // No annotation diff on reopen
                    changes: {
                        annotationsAdded: 0,
                        annotationsRemoved: 0,
                        marksChanged: false,
                        oldMarks: existing.score,
                        newMarks: existing.score,
                    },
                },
            ],
        });

        // Update submission status
        await ctx.db.patch(existing.submissionId, {
            status: "reopened",
        });
    },
});
