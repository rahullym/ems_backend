import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
    users: defineTable({
        name: v.string(),
        email: v.string(),
        password: v.string(),
        role: v.union(v.literal("admin"), v.literal("teacher"), v.literal("student")),
        phone: v.optional(v.string()),
        isActive: v.boolean(),
        tokenVersion: v.optional(v.number()),
        createdAt: v.string(),
        createdBy: v.optional(v.id("users")),
    })
        .index("by_email", ["email"])
        .index("by_role", ["role"]),

    teacherProfiles: defineTable({
        userId: v.id("users"),
        employeeId: v.string(),
        department: v.optional(v.string()),
        qualification: v.optional(v.string()),
        joiningDate: v.string(),
        subjectIds: v.array(v.id("subjects")),
        classIds: v.array(v.id("classes")),
    })
        .index("by_userId", ["userId"])
        .index("by_employeeId", ["employeeId"]),

    studentProfiles: defineTable({
        userId: v.id("users"),
        studentId: v.string(),
        classId: v.optional(v.id("classes")),
        rollNumber: v.string(),
        parentName: v.optional(v.string()),
        parentPhone: v.optional(v.string()),
        dateOfBirth: v.optional(v.string()),
        joiningDate: v.string(),
    })
        .index("by_userId", ["userId"])
        .index("by_studentId", ["studentId"])
        .index("by_classId", ["classId"]),

    classes: defineTable({
        name: v.string(),
        section: v.string(),
        academicYear: v.string(),
        classTeacherId: v.optional(v.id("users")),
        subjectIds: v.array(v.id("subjects")),
        studentIds: v.array(v.id("users")),
        isActive: v.boolean(),
    })
        .index("by_name", ["name"])
        .index("by_academicYear", ["academicYear"])
        .index("by_isActive", ["isActive"]),

    subjects: defineTable({
        name: v.string(),
        code: v.string(),
        description: v.optional(v.string()),
        totalHours: v.optional(v.number()),
    }).index("by_code", ["code"]),

    // FEATURE #2: Ad-hoc / Date-based Scheduling
    // Added isRecurring and specificDate for one-time class support
    timetable: defineTable({
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        teacherId: v.id("users"),
        dayOfWeek: v.optional(v.number()),     // Required when isRecurring=true
        isRecurring: v.optional(v.boolean()),   // true = weekly, false = one-time
        specificDate: v.optional(v.string()),   // "YYYY-MM-DD", required when isRecurring=false
        startTime: v.string(),
        endTime: v.string(),
        meetLink: v.optional(v.string()),
        isActive: v.boolean(),
    })
        .index("by_classId", ["classId"])
        .index("by_teacherId", ["teacherId"])
        .index("by_dayOfWeek", ["dayOfWeek"])
        .index("by_specificDate", ["specificDate"]),

    attendance: defineTable({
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
    })
        .index("by_classId", ["classId"])
        .index("by_teacherId", ["teacherId"])
        .index("by_date", ["date"])
        .index("by_classId_date", ["classId", "date"])
        .index("by_slot_date", ["timetableSlotId", "date"]),

    // FEATURE #5: Assignment Type Labels (expanded type union)
    // FEATURE #4: Late Submission Rule Enforcement (new fields)
    materials: defineTable({
        title: v.string(),
        description: v.optional(v.string()),
        type: v.union(
            v.literal("note"),
            v.literal("assignment"),
            v.literal("resource"),
            v.literal("homework"),     // NEW
            v.literal("practice"),     // NEW
            v.literal("test"),         // NEW
            v.literal("testPaper")     // Backward compatibility
        ),
        subjectId: v.id("subjects"),
        classId: v.id("classes"),
        uploadedBy: v.id("users"),
        fileUrl: v.string(),
        fileKey: v.string(),
        fileType: v.string(),
        fileSize: v.number(),
        dueDate: v.optional(v.string()),
        totalMarks: v.optional(v.number()),
        createdAt: v.number(),
        // FEATURE #4: Late submission control
        allowLateSubmission: v.optional(v.boolean()),
        latePenaltyPercent: v.optional(v.number()), // 0-100
    })
        .index("by_classId", ["classId"])
        .index("by_subjectId", ["subjectId"])
        .index("by_uploadedBy", ["uploadedBy"])
        .index("by_dueDate", ["dueDate"]),  // PERF: eliminates full table scan in reminder cron

    // FEATURE #4: Late Submission Tracking in submissions
    submissions: defineTable({
        materialId: v.id("materials"),
        studentId: v.id("users"),
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        fileUrls: v.array(v.string()),
        fileKeys: v.array(v.string()),
        submittedAt: v.number(),
        status: v.union(v.literal("submitted"), v.literal("evaluated"), v.literal("reopened")),
        evaluationId: v.optional(v.id("evaluations")),
        // FEATURE #4: Late submission metadata
        isLate: v.optional(v.boolean()),
        penaltyPercent: v.optional(v.number()),
    })
        .index("by_materialId", ["materialId"])
        .index("by_studentId", ["studentId"])
        .index("by_materialId_studentId", ["materialId", "studentId"]),

    // FEATURE #7: Re-evaluation Change Logging (detailed changeLog entries)
    evaluations: defineTable({
        submissionId: v.id("submissions"),
        studentId: v.id("users"),
        materialId: v.id("materials"),
        classId: v.id("classes"),
        subjectId: v.id("subjects"),
        teacherId: v.id("users"),
        score: v.number(),
        remarks: v.optional(v.string()),
        annotations: v.array(v.object({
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
        })),
        state: v.union(v.literal("draft"), v.literal("final")),
        evaluatedAt: v.number(),
        reopenedBy: v.optional(v.id("users")),
        reopenedAt: v.optional(v.number()),
        // FEATURE #7: Detailed change log (annotation diffs + marks changes)
        changeLog: v.array(v.object({
            timestamp: v.number(),
            action: v.string(), // "created", "updated", "finalized", "reopened"
            by: v.id("users"),
            changes: v.optional(v.object({
                annotationsAdded: v.optional(v.number()),
                annotationsRemoved: v.optional(v.number()),
                marksChanged: v.optional(v.boolean()),
                oldMarks: v.optional(v.number()),
                newMarks: v.optional(v.number()),
            })),
        })),
    })
        .index("by_submissionId", ["submissionId"])
        .index("by_studentId", ["studentId"])
        .index("by_teacherId", ["teacherId"])
        .index("by_materialId", ["materialId"]),

    notifications: defineTable({
        userId: v.id("users"),
        type: v.union(
            v.literal("assignment_created"),
            v.literal("assignment_reminder"),
            v.literal("class_reminder"),       // NEW: upcoming class reminder
            v.literal("evaluation_ready"),
            v.literal("class_scheduled"),
            v.literal("class_rescheduled"),
            v.literal("announcement")
        ),
        title: v.string(),
        message: v.string(),
        relatedId: v.optional(v.string()),
        isRead: v.boolean(),
        createdAt: v.number(),
    })
        .index("by_userId", ["userId"])
        .index("by_userId_isRead", ["userId", "isRead"]),

    announcements: defineTable({
        postedBy: v.id("users"),
        targetRole: v.union(v.literal("admin"), v.literal("teacher"), v.literal("student"), v.literal("all")),
        targetClassId: v.optional(v.id("classes")),
        title: v.string(),
        message: v.string(),
        createdAt: v.number(),
    })
        .index("by_targetRole", ["targetRole"])
        .index("by_targetClassId", ["targetClassId"]),

    // FEATURE #1: WhatsApp delivery tracking
    whatsappLogs: defineTable({
        notificationId: v.string(),
        phone: v.string(),
        messageId: v.optional(v.string()),
        status: v.union(
            v.literal("queued"),
            v.literal("sent"),
            v.literal("delivered"),
            v.literal("failed")
        ),
        error: v.optional(v.string()),
        sentAt: v.number(),
        retryCount: v.number(),
    })
        .index("by_notificationId", ["notificationId"])
        .index("by_status", ["status"]),

    // FEATURE #3: Class Rescheduling/Cancellation audit log
    scheduleChanges: defineTable({
        timetableSlotId: v.string(),
        action: v.union(v.literal("rescheduled"), v.literal("cancelled")),
        reason: v.optional(v.string()),
        cancelledBy: v.optional(v.string()),
        changedAt: v.number(),
    }).index("by_timetableSlotId", ["timetableSlotId"]),

    // FEATURE #9 & #10: Reminder deduplication log
    // Prevents the same reminder being sent twice within a cron window.
    // key = "class:<slotId>:<YYYY-MM-DD>" or "assignment:<materialId>:<studentId>"
    reminderLogs: defineTable({
        key: v.string(),          // Unique idempotency key
        type: v.union(
            v.literal("class_reminder"),
            v.literal("assignment_reminder")
        ),
        sentAt: v.number(),
    })
        .index("by_key", ["key"])
        .index("by_type", ["type"]),
});

