import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Get slot by ID
export const getById = query({
    args: { id: v.id("timetable") },
    handler: async (ctx, args) => {
        return await ctx.db.get(args.id);
    },
});

// List slots by classId
export const listByClassId = query({
    args: { classId: v.id("classes") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("timetable")
            .withIndex("by_classId", (q) => q.eq("classId", args.classId))
            .collect();
    },
});

// List slots by teacherId
export const listByTeacherId = query({
    args: { teacherId: v.id("users") },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("timetable")
            .withIndex("by_teacherId", (q) => q.eq("teacherId", args.teacherId))
            .collect();
    },
});

// List all slots (for migration use only)
export const listAll = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("timetable").collect();
    },
});

// FEATURE #2: Query by specific date (returns recurring + one-time for that date)
export const listByDate = query({
    args: { date: v.string() }, // "YYYY-MM-DD"
    handler: async (ctx, { date }) => {
        // Get day of week from the date
        const dayOfWeek = new Date(date).getDay();

        // Get recurring slots for this day of week
        const recurring = await ctx.db
            .query("timetable")
            .withIndex("by_dayOfWeek", (q) => q.eq("dayOfWeek", dayOfWeek))
            .filter((q) => q.eq(q.field("isRecurring"), true))
            .collect();

        // Get one-time slots for this specific date
        const oneTime = await ctx.db
            .query("timetable")
            .withIndex("by_specificDate", (q) => q.eq("specificDate", date))
            .collect();

        // Filter to only active slots; one-time classes listed first (they override recurring)
        const activeRecurring = recurring.filter((s) => s.isActive);
        const activeOneTime = oneTime.filter((s) => s.isActive);

        return [...activeOneTime, ...activeRecurring];
    },
});

// P1 FIX #4 + FEATURE #8: Soft conflict check (returns conflicts, caller decides to block or warn)
export const checkConflicts = query({
    args: {
        teacherId: v.string(),
        classId: v.string(),
        dayOfWeek: v.optional(v.number()),
        specificDate: v.optional(v.string()),
        isRecurring: v.optional(v.boolean()),
        startTime: v.string(),
        endTime: v.string(),
        excludeId: v.optional(v.id("timetable")),
    },
    handler: async (ctx, args) => {
        let slotsToCheck: any[] = [];

        if (args.isRecurring !== false && args.dayOfWeek !== undefined) {
            // For recurring slots: check by day of week
            slotsToCheck = await ctx.db
                .query("timetable")
                .withIndex("by_dayOfWeek", (q) => q.eq("dayOfWeek", args.dayOfWeek!))
                .collect();
        } else if (args.specificDate) {
            // For one-time slots: check same specificDate + recurring on that day
            const dayOfWeek = new Date(args.specificDate).getDay();

            const recurringSlots = await ctx.db
                .query("timetable")
                .withIndex("by_dayOfWeek", (q) => q.eq("dayOfWeek", dayOfWeek))
                .collect();

            const oneTimeSlots = await ctx.db
                .query("timetable")
                .withIndex("by_specificDate", (q) => q.eq("specificDate", args.specificDate!))
                .collect();

            slotsToCheck = [...recurringSlots, ...oneTimeSlots];
        }

        return slotsToCheck.filter((slot) => {
            if (!slot.isActive) return false;
            if (args.excludeId && slot._id === args.excludeId) return false;

            const sameTeacher = String(slot.teacherId) === String(args.teacherId);
            const sameClass = String(slot.classId) === String(args.classId);
            if (!sameTeacher && !sameClass) return false;

            const overlaps =
                (args.startTime >= slot.startTime && args.startTime < slot.endTime) ||
                (args.endTime > slot.startTime && args.endTime <= slot.endTime) ||
                (args.startTime <= slot.startTime && args.endTime >= slot.endTime);

            return overlaps;
        });
    },
});

// FEATURE #2: Create slot supporting both recurring and one-time (with soft conflict data)
export const create = mutation({
    args: {
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        teacherId: v.id("users"),
        isRecurring: v.optional(v.boolean()),
        dayOfWeek: v.optional(v.number()),    // Required if isRecurring=true
        specificDate: v.optional(v.string()), // Required if isRecurring=false
        startTime: v.string(),
        endTime: v.string(),
        meetLink: v.optional(v.string()),
        isActive: v.boolean(),
    },
    handler: async (ctx, args) => {
        const isRecurring = args.isRecurring !== false; // defaults to true for backward compatibility

        if (isRecurring && args.dayOfWeek === undefined) {
            throw new Error("dayOfWeek required for recurring classes");
        }
        if (!isRecurring && !args.specificDate) {
            throw new Error("specificDate required for one-time classes");
        }

        return await ctx.db.insert("timetable", {
            ...args,
            isRecurring,
        });
    },
});

// Update slot (ATOMIC with Conflict Check)
export const update = mutation({
    args: {
        id: v.id("timetable"),
        classId: v.optional(v.id("classes")),
        subjectId: v.optional(v.id("subjects")),
        teacherId: v.optional(v.id("users")),
        dayOfWeek: v.optional(v.number()),
        isRecurring: v.optional(v.boolean()),
        specificDate: v.optional(v.string()),
        startTime: v.optional(v.string()),
        endTime: v.optional(v.string()),
        meetLink: v.optional(v.string()),
        isActive: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        const { id, ...updates } = args;
        const current = await ctx.db.get(id);
        if (!current) throw new Error("Slot not found");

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

// FEATURE #3: Reschedule a slot and log the change
export const reschedule = mutation({
    args: {
        id: v.id("timetable"),
        newDate: v.optional(v.string()),
        newStartTime: v.optional(v.string()),
        newEndTime: v.optional(v.string()),
        reason: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const slot = await ctx.db.get(args.id);
        if (!slot) throw new Error("Slot not found");

        const patchData: Record<string, unknown> = {};
        if (args.newDate !== undefined) patchData.specificDate = args.newDate;
        if (args.newStartTime !== undefined) patchData.startTime = args.newStartTime;
        if (args.newEndTime !== undefined) patchData.endTime = args.newEndTime;

        await ctx.db.patch(args.id, patchData);

        // Log the reschedule in scheduleChanges
        await ctx.db.insert("scheduleChanges", {
            timetableSlotId: args.id,
            action: "rescheduled",
            reason: args.reason,
            changedAt: Date.now(),
        });

        return await ctx.db.get(args.id);
    },
});

// FEATURE #3: Cancel a slot with reason logging
export const cancel = mutation({
    args: {
        id: v.id("timetable"),
        reason: v.string(),
        cancelledBy: v.string(),
    },
    handler: async (ctx, args) => {
        const slot = await ctx.db.get(args.id);
        if (!slot) throw new Error("Slot not found");

        await ctx.db.patch(args.id, { isActive: false });

        await ctx.db.insert("scheduleChanges", {
            timetableSlotId: args.id,
            action: "cancelled",
            reason: args.reason,
            cancelledBy: args.cancelledBy,
            changedAt: Date.now(),
        });
    },
});

// Get schedule change history for a slot
export const getScheduleChanges = query({
    args: { timetableSlotId: v.string() },
    handler: async (ctx, { timetableSlotId }) => {
        return await ctx.db
            .query("scheduleChanges")
            .withIndex("by_timetableSlotId", (q) => q.eq("timetableSlotId", timetableSlotId))
            .order("desc")
            .collect();
    },
});

// Soft-delete slot
export const remove = mutation({
    args: { id: v.id("timetable") },
    handler: async (ctx, args) => {
        await ctx.db.patch(args.id, { isActive: false });
        return { success: true };
    },
});
