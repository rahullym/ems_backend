const { z } = require("zod");

const createSlotSchema = z.object({
    body: z.object({
        classId: z.string(),
        subjectId: z.string(),
        teacherId: z.string(),
        isRecurring: z.boolean(),
        dayOfWeek: z.number().min(0).max(6).optional(),
        specificDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        startTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "HH:MM format"),
        endTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "HH:MM format"),
        meetLink: z.string().url().optional(),
    }).refine(
        (data) => data.isRecurring ? data.dayOfWeek !== undefined : !!data.specificDate,
        { message: "Recurring slots need dayOfWeek, one-time slots need specificDate" }
    ).refine(
        (data) => data.startTime < data.endTime,
        { message: "Start time must be before end time" }
    ),
});

const rescheduleSlotSchema = z.object({
    params: z.object({
        id: z.string(),
    }),
    body: z.object({
        newDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        newStartTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/).optional(),
        newEndTime: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/).optional(),
        reason: z.string().max(500),
    }),
});

module.exports = {
    createSlotSchema,
    rescheduleSlotSchema,
};
