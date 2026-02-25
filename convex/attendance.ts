import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const getById = query({
    args: { id: v.id("attendance") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

export const getBySlotAndDate = query({
    args: {
        timetableSlotId: v.id("timetable"),
        date: v.string(),
    },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("attendance")
            .withIndex("by_slot_date", (q) =>
                q.eq("timetableSlotId", args.timetableSlotId).eq("date", args.date)
            )
            .first();
    },
});

export const listByClassIdAndDateRange = query({
    args: {
        classId: v.id("classes"),
        fromDate: v.optional(v.string()),
        toDate: v.optional(v.string()),
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;
        let q = ctx.db
            .query("attendance")
            .withIndex("by_classId", (q) => q.eq("classId", args.classId));
        let records = await q.collect();
        if (args.fromDate || args.toDate) {
            records = records.filter((r) => {
                const date = r.date;
                if (args.fromDate && date < args.fromDate) return false;
                if (args.toDate && date > args.toDate) return false;
                return true;
            });
        }
        return {
            records: records.slice(offset, offset + limit),
            total: records.length,
        };
    },
});

export const listByStudentIdAndDateRange = query({
    args: {
        studentId: v.id("users"),
        fromDate: v.optional(v.string()),
        toDate: v.optional(v.string()),
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;
        // Optimization: if we had a student-profile with classId, we could narrow by classId first
        // But for now, we scan all attendance (might be slow if large, but we filter by date if possible)
        let records = await ctx.db.query("attendance").collect();

        records = records.filter(r => {
            const isStudentPresent = r.studentsPresent.includes(args.studentId);
            const isStudentAbsent = r.studentsAbsent.includes(args.studentId);
            if (!isStudentPresent && !isStudentAbsent) return false;

            if (args.fromDate && r.date < args.fromDate) return false;
            if (args.toDate && r.date > args.toDate) return false;
            return true;
        });

        return {
            records: records.slice(offset, offset + limit),
            total: records.length,
        };
    },
});

export const getTeachingHoursByTeacherId = query({
    args: {
        teacherId: v.id("users"),
        fromDate: v.optional(v.string()),
        toDate: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        let records = await ctx.db
            .query("attendance")
            .withIndex("by_teacherId", (q) => q.eq("teacherId", args.teacherId))
            .collect();

        if (args.fromDate || args.toDate) {
            records = records.filter((r) => {
                if (args.fromDate && r.date < args.fromDate) return false;
                if (args.toDate && r.date > args.toDate) return false;
                return true;
            });
        }

        // Calculate hours (simple HH:MM parsing)
        let totalMinutes = 0;
        records.forEach(r => {
            const [startH, startM] = r.sessionStart.split(":").map(Number);
            const [endH, endM] = r.sessionEnd.split(":").map(Number);
            const duration = (endH * 60 + endM) - (startH * 60 + startM);
            if (duration > 0) totalMinutes += duration;
        });

        return {
            sessionCount: records.length,
            totalMinutes,
            totalHours: Math.round((totalMinutes / 60) * 10) / 10
        };
    },
});

export const listByTeacherIdAndDateRange = query({
    args: {
        teacherId: v.id("users"),
        fromDate: v.optional(v.string()),
        toDate: v.optional(v.string()),
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;
        let q = ctx.db
            .query("attendance")
            .withIndex("by_teacherId", (q) => q.eq("teacherId", args.teacherId));
        let records = await q.collect();
        if (args.fromDate || args.toDate) {
            records = records.filter((r) => {
                const date = r.date;
                if (args.fromDate && date < args.fromDate) return false;
                if (args.toDate && date > args.toDate) return false;
                return true;
            });
        }
        return {
            records: records.slice(offset, offset + limit),
            total: records.length,
        };
    },
});

export const getSummaryByClassId = query({
    args: {
        classId: v.id("classes"),
        fromDate: v.optional(v.string()),
        toDate: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        let records = await ctx.db
            .query("attendance")
            .withIndex("by_classId", (q) => q.eq("classId", args.classId))
            .collect();

        if (args.fromDate || args.toDate) {
            records = records.filter((r) => {
                if (args.fromDate && r.date < args.fromDate) return false;
                if (args.toDate && r.date > args.toDate) return false;
                return true;
            });
        }

        const studentStats: Record<string, { present: number; absent: number; total: number }> = {};

        records.forEach(r => {
            r.studentsPresent.forEach(sid => {
                if (!studentStats[sid]) studentStats[sid] = { present: 0, absent: 0, total: 0 };
                studentStats[sid].present++;
                studentStats[sid].total++;
            });
            r.studentsAbsent.forEach(sid => {
                if (!studentStats[sid]) studentStats[sid] = { present: 0, absent: 0, total: 0 };
                studentStats[sid].absent++;
                studentStats[sid].total++;
            });
        });

        return {
            totalSessions: records.length,
            studentStats
        };
    },
});

export const create = mutation({
    args: {
        timetableSlotId: v.id("timetable"),
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        teacherId: v.id("users"),
        date: v.string(),
        sessionStart: v.string(),
        sessionEnd: v.string(),
        studentsPresent: v.array(v.id("users")),
        studentsAbsent: v.array(v.id("users")),
        totalStudents: v.number(),
        markedBy: v.id("users"),
        notes: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("attendance", args);
    },
});

// Materials
export const getMaterialById = query({
    args: { id: v.id("materials") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

export const listMaterialsByClass = query({
    args: {
        classId: v.id("classes"),
        subjectId: v.optional(v.id("subjects")),
        limit: v.optional(v.number()),
        offset: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const limit = args.limit || 50;
        const offset = args.offset || 0;
        let q = ctx.db
            .query("materials")
            .withIndex("by_classId", (q) => q.eq("classId", args.classId));
        let records = await q.collect();
        if (args.subjectId) {
            records = records.filter((r) => r.subjectId === args.subjectId);
        }
        return {
            materials: records.slice(offset, offset + limit),
            total: records.length,
        };
    },
});

// FEATURE #5: Expanded type union; FEATURE #4: Late submission fields
export const createMaterial = mutation({
    args: {
        title: v.string(),
        description: v.optional(v.string()),
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        fileUrl: v.string(),
        fileKey: v.string(),
        fileType: v.string(),
        fileSize: v.number(),
        uploadedBy: v.id("users"),
        type: v.union(
            v.literal("note"),
            v.literal("assignment"),
            v.literal("resource"),
            v.literal("homework"),
            v.literal("practice"),
            v.literal("test"),
            v.literal("testPaper")
        ),
        dueDate: v.optional(v.string()),
        totalMarks: v.optional(v.number()),
        createdAt: v.optional(v.number()),
        allowLateSubmission: v.optional(v.boolean()),
        latePenaltyPercent: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        return await ctx.db.insert("materials", {
            ...args,
            createdAt: args.createdAt || Date.now(),
        });
    },
});

// Migration helper and update endpoint
export const updateMaterial = mutation({
    args: {
        id: v.id("materials"),
        allowLateSubmission: v.optional(v.boolean()),
        latePenaltyPercent: v.optional(v.number()),
    },
    handler: async (ctx, { id, ...updates }) => {
        const cleanUpdates: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(updates)) {
            if (value !== undefined) cleanUpdates[key] = value;
        }
        await ctx.db.patch(id, cleanUpdates);
    },
});

// List all materials (admin / migration use)
export const listAllMaterials = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("materials").collect();
    },
});

/**
 * PERF: List materials by exact due date using the by_dueDate index.
 * Replaces the full table scan (listAllMaterials + JS filter) in the reminder cron.
 * O(log n) vs O(n).
 */
export const listByDueDate = query({
    args: { dueDate: v.string() },
    handler: async (ctx, { dueDate }) => {
        return await ctx.db
            .query("materials")
            .withIndex("by_dueDate", (q) => q.eq("dueDate", dueDate))
            .collect();
    },
});

export const deleteMaterial = mutation({
    args: { id: v.id("materials") },
    handler: async (ctx, args) => {
        await ctx.db.delete(args.id);
    },
});
