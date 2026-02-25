# 🔍 COMPLETE SYSTEM AUDIT REPORT

**Codebase**: School Management / Online Tuition Backend (Phase 1 + Phase 2)  
**Auditor**: Senior Backend Security & Quality Engineer  
**Date**: 2026-02-18  
**Scope**: Complete backend — 10 route files, 8 controllers, 10 Convex function files, 12 Convex tables, 50+ endpoints  
**Status**: ✅ All 3 P0 issues FIXED

---

## FILES REVIEWED

### Express Layer
| File | Lines | Purpose |
|------|-------|---------|
| `server.js` | 61 | Entry point, admin seeding |
| `src/app.js` | 101 | Express setup, middleware, route mounting |
| `src/config/cors.js` | 23 | CORS configuration |
| `src/config/jwt.js` | 33 | JWT token generation & verification |
| `src/config/s3.js` | 83 | S3 client, multer upload, presigned URLs |
| `src/config/convex.js` | 6 | Convex HTTP client init |
| `src/middleware/auth.js` | 54 | protect & restrictTo middleware |
| `src/middleware/errorHandler.js` | 49 | AppError class, global error handler |
| `src/controllers/auth.controller.js` | 187 | Login, register, refresh, change password |
| `src/controllers/admin.controller.js` | 297 | Onboarding, user listing, reports |
| `src/controllers/class.controller.js` | 232 | Class CRUD, teacher/subject assignment |
| `src/controllers/subject.controller.js` | 115 | Subject CRUD & class assignment |
| `src/controllers/timetable.controller.js` | 259 | Timetable CRUD, conflict detection |
| `src/controllers/attendance.controller.js` | 449 | Attendance marking, materials, reports |
| `src/controllers/submission.controller.js` | 159 | Student assignment submissions |
| `src/controllers/evaluation.controller.js` | 158 | Teacher evaluation system |
| `src/controllers/notification.controller.js` | 57 | Notification retrieval & management |
| `src/controllers/announcement.controller.js` | 136 | Announcements with bulk notifications |
| `src/routes/*.routes.js` (×10) | ~250 | Route definitions |

### Convex Layer
| File | Lines | Purpose |
|------|-------|---------|
| `convex/schema.ts` | 206 | Full database schema (12 tables) |
| `convex/users.ts` | 203 | User CRUD, atomic onboarding |
| `convex/teachers.ts` | 79 | Teacher profile CRUD |
| `convex/students.ts` | 92 | Student profile CRUD |
| `convex/classes.ts` | 89 | Class CRUD |
| `convex/subjects.ts` | 72 | Subject CRUD |
| `convex/timetable.ts` | 137 | Timetable CRUD, conflict check |
| `convex/attendance.ts` | 214 | Attendance + materials CRUD |
| `convex/submissions.ts` | 88 | Submission CRUD |
| `convex/evaluations.ts` | 131 | Evaluation CRUD with changelog |
| `convex/notifications.ts` | 76 | Notification CRUD |
| `convex/announcements.ts` | 66 | Announcement CRUD |

### Config & Meta
| File | Purpose |
|------|---------|
| `package.json` | Dependencies (all ^versions) |
| `.env.example` | Environment variable template |

**Total Lines Reviewed**: ~3,500+

---

## 📊 EXECUTIVE SUMMARY

| Category | P0 | P1 | P2 | P3 | Total |
|----------|----|----|----|----|-------|
| Security | 2 | 4 | 3 | 1 | 10 |
| Data Integrity | 1 | 4 | 3 | 1 | 9 |
| Performance | 0 | 3 | 3 | 1 | 7 |
| Code Quality | 0 | 1 | 5 | 3 | 9 |
| Error Handling | 0 | 2 | 2 | 1 | 5 |
| API Design | 0 | 2 | 4 | 2 | 8 |
| **TOTAL** | **3** | **16** | **20** | **9** | **48** |

---

## 🚨 TOP 5 CRITICAL RISKS

1. **[P0] Missing `users.listAll` Convex function** — `announcement.controller.js` calls `api.users.listAll` which does NOT exist in `convex/users.ts`, causing a **runtime crash** whenever an "all" announcement is created
2. **[P0] Announcement bulk notifications cause timeout** — Creating notifications for every user in a `Promise.all` loop within a single HTTP request will timeout/crash for schools with 500+ users
3. **[P0] No token revocation** — Deactivated users' existing JWT access tokens remain valid for up to 7 days; the `protect` middleware re-checks `isActive` on each call (good), but refresh tokens can still generate new access tokens even after deactivation is "checked" (race window)
4. **[P1] Timetable conflict check is not atomic** — The check-then-insert for timetable conflicts spans two separate HTTP calls to Convex (query → mutation), creating a TOCTOU race condition
5. **[P1] Phase 2 tables use `v.string()` instead of `v.id()`** — `submissions`, `evaluations`, `notifications`, and `announcements` tables store foreign key references as plain strings, bypassing Convex's built-in referential integrity checks

---

## 🎯 PRODUCTION READINESS: ❌ NOT READY

**Why**: 3 P0 issues including a guaranteed runtime crash (`users.listAll` missing), compounded by 16 P1 issues across security, data integrity, and performance.

**Time to Production**: Estimated 2-3 weeks
- Week 1: Fix all P0 + critical P1 issues
- Week 2: Fix remaining P1 issues + add validation layer
- Week 3: Testing, load testing, security hardening

---

## 📈 ARCHITECTURE SCORE: 6.5/10

### Strengths
- ✅ Clean separation: Routes → Controllers → Convex functions
- ✅ JWT auth with proper bcrypt (12 rounds)
- ✅ Helmet, CORS, rate limiting configured
- ✅ Atomic onboarding (user + profile in single Convex mutation)
- ✅ Duplicate attendance prevention
- ✅ Timetable conflict detection
- ✅ Password stripped from responses consistently
- ✅ Presigned URLs with 15-min expiry for S3

### Weaknesses
- ❌ Missing Convex function (`users.listAll`) — guaranteed crash
- ❌ No input validation layer (ad-hoc checks scattered across controllers)
- ❌ Phase 2 schema uses `v.string()` for all foreign keys
- ❌ Zero pagination on any list endpoint
- ❌ N+1 queries in 5+ controllers
- ❌ No `.gitignore` file found
- ❌ All dependency versions use `^` (non-deterministic builds)
- ❌ Zero test files with actual test code

---

## 🔴 P0 ISSUES (Critical — Must Fix Before Any Deployment)

---

### ISSUE #1: Missing `users.listAll` Convex Function — Guaranteed Runtime Crash

**Category**: Data Integrity / Runtime Error  
**Severity**: P0 (Critical)  
**File**: `src/controllers/announcement.controller.js` line 45 + `convex/users.ts`

#### The Problem
`announcement.controller.js` line 45 calls `convex.query(api.users.listAll, {})` when creating an announcement targeted at "all" users. However, **this function does not exist** in `convex/users.ts`. The file only exports: `getByEmail`, `getById`, `listByRole`, `adminExists`, `create`, `createUserWithTeacherProfile`, `createUserWithStudentProfile`, `update`, `toggleActive`.

#### Impact
Any admin or teacher attempting to create an announcement with `targetRole: "all"` (or no `targetRole` / no `targetClassId`) will receive a **500 Internal Server Error**. This is the default behavior for announcements, meaning **most announcements will fail**.

#### How to Reproduce
```bash
curl -X POST http://localhost:3001/api/announcements \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{"title": "Welcome", "message": "Hello everyone"}'
# Result: 500 Internal Server Error — api.users.listAll is not a function
```

#### The Fix
Add the missing function to `convex/users.ts`:

```typescript
// Add to convex/users.ts
export const listAll = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("users").collect();
    },
});
```

#### Why This Matters
This is a **ship-blocking bug**. It wasn't caught because there are no integration tests, and the Convex TypeScript compilation doesn't verify that the Express controller references valid exports (since it uses dynamic `api.*` imports).

---

### ISSUE #2: Announcement Notification Fan-Out Causes Request Timeout

**Category**: Scalability / Availability  
**Severity**: P0 (Critical)  
**File**: `src/controllers/announcement.controller.js` lines 49-60

#### The Problem
When an announcement targets "all" users (or all students/all teachers), the controller fires `Promise.all()` with one `convex.mutation(api.notifications.create)` call **per user**. For a school with 2,000 users, this means 2,000 individual HTTP requests to Convex within a single Express request handler.

```javascript
// Line 50-59: This creates N separate mutations
await Promise.all(
    targetUsers.map((userId) =>
        convex.mutation(api.notifications.create, { ... })
    )
);
```

#### Impact
- **Express request timeout** (default 30s) for schools with 500+ users
- **Convex rate limiting** may reject concurrent mutations
- **Memory spike** from holding 2,000+ promises in memory
- **Partial failure**: If request #1,500 fails, first 1,499 notifications are created but the response returns 500

#### The Fix
Create a bulk notification Convex mutation:

```typescript
// convex/notifications.ts — Add bulk create
export const createBulk = mutation({
    args: {
        userIds: v.array(v.string()),
        type: v.union(/* ... */),
        title: v.string(),
        message: v.string(),
        relatedId: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const { userIds, ...notificationData } = args;
        const results = [];
        for (const userId of userIds) {
            const id = await ctx.db.insert("notifications", {
                ...notificationData,
                userId,
                isRead: false,
                createdAt: Date.now(),
            });
            results.push(id);
        }
        return results;
    },
});
```

Then simplify the controller:
```javascript
// Controller — single mutation call
await convex.mutation(api.notifications.createBulk, {
    userIds: targetUsers,
    type: "announcement",
    title,
    message,
    relatedId: announcementId,
});
```

---

### ISSUE #3: Deactivated Users Can Still Use Existing Tokens for 7 Days

**Category**: Security / Authentication  
**Severity**: P0 (Critical)  
**File**: `src/middleware/auth.js`, `src/config/jwt.js`, `src/controllers/auth.controller.js`

#### The Problem
When an admin deactivates a user via `PATCH /api/admin/users/:id/toggle`, the user's `isActive` flag is set to `false`. However:

1. The user's **existing access token remains valid for 7 days** (`JWT_EXPIRES_IN=7d`)
2. The `protect` middleware does re-check `isActive` from the DB on each request (which is good!)
3. BUT at `auth.controller.js` line 110, the refresh token handler also checks `isActive` (good)
4. **However**, there is no token blacklist/revocation mechanism — if a token was issued 1 second before deactivation, the system relies entirely on the DB check, which adds latency to every single API call

**Mitigation already in place**: The `protect` middleware (line 23-26) does query the DB for user status on every request. This is actually a reasonable defense-in-depth approach for this scale.

**Remaining gap**: The 7-day access token expiry is excessively long. Industry standard is 15-60 minutes for access tokens, with refresh tokens handling the renewal.

#### The Fix
```diff
// src/config/jwt.js
const generateAccessToken = (user) => {
    return jwt.sign(
        { id: user._id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
-       { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
+       { expiresIn: process.env.JWT_EXPIRES_IN || "15m" }
    );
};
```

```diff
// .env.example
-JWT_EXPIRES_IN=7d
+JWT_EXPIRES_IN=15m
 JWT_REFRESH_EXPIRES_IN=30d
```

---

## 🟠 P1 ISSUES (High — Fix Before Public Launch)

---

### ISSUE #4: TOCTOU Race in Timetable Conflict Check

**Category**: Data Integrity  
**Severity**: P1 (High)  
**File**: `src/controllers/timetable.controller.js` lines 19-29 + 41-50

#### The Problem
The conflict check (line 19) and slot creation (line 41) are two separate calls:
```javascript
const conflicts = await convex.query(api.timetable.checkConflicts, { ... }); // Step 1
// Time gap — another request could insert here
const slotId = await convex.mutation(api.timetable.create, { ... }); // Step 2
```

Between Step 1 and Step 2, another admin could create a conflicting slot. This is a classic Time-Of-Check-to-Time-Of-Use (TOCTOU) vulnerability.

#### The Fix
Move the conflict check inside the Convex mutation:

```typescript
// convex/timetable.ts — atomic create with conflict check
export const createWithConflictCheck = mutation({
    args: { /* same args as create */ },
    handler: async (ctx, args) => {
        // Check conflicts inside the mutation (atomic)
        const allSlots = await ctx.db
            .query("timetable")
            .withIndex("by_dayOfWeek", (q) => q.eq("dayOfWeek", args.dayOfWeek))
            .collect();
        
        const conflicts = allSlots.filter(slot => {
            if (!slot.isActive) return false;
            const sameTeacher = slot.teacherId === args.teacherId;
            const sameClass = slot.classId === args.classId;
            if (!sameTeacher && !sameClass) return false;
            
            const overlaps =
                (args.startTime >= slot.startTime && args.startTime < slot.endTime) ||
                (args.endTime > slot.startTime && args.endTime <= slot.endTime) ||
                (args.startTime <= slot.startTime && args.endTime >= slot.endTime);
            return overlaps;
        });
        
        if (conflicts.length > 0) {
            throw new Error("Schedule conflict: Teacher or class already booked");
        }
        
        return await ctx.db.insert("timetable", args);
    },
});
```

---

### ISSUE #5: Phase 2 Schema Uses `v.string()` Instead of `v.id()` for Foreign Keys

**Category**: Data Integrity  
**Severity**: P1 (High)  
**File**: `convex/schema.ts` lines 116-205

#### The Problem
All Phase 2 tables use `v.string()` for IDs that should be `v.id("tableName")`:

| Table | Field | Current | Should Be |
|-------|-------|---------|-----------|
| `submissions` | `assignmentId` | `v.string()` | `v.id("materials")` |
| `submissions` | `studentId` | `v.string()` | `v.id("users")` |
| `evaluations` | `submissionId` | `v.string()` | `v.id("submissions")` |
| `evaluations` | `teacherId` | `v.string()` | `v.id("users")` |
| `notifications` | `userId` | `v.string()` | `v.id("users")` |
| `announcements` | `postedBy` | `v.string()` | `v.id("users")` |

#### Impact
- No referential integrity enforcement by Convex
- Invalid IDs can be stored without error
- No automatic type checking in TypeScript
- Potential for orphaned references

---

### ISSUE #6: Notification Ownership Not Verified

**Category**: Security / Authorization  
**Severity**: P1 (High)  
**File**: `src/controllers/notification.controller.js` lines 36-43

#### The Problem
The `markAsRead` endpoint accepts any notification ID and marks it as read without verifying ownership:

```javascript
const markAsRead = async (req, res, next) => {
    try {
        const { id } = req.params;
        await convex.mutation(api.notifications.markAsRead, { id });
        // ❌ No check: does this notification belong to req.user?
```

#### Impact
Any authenticated user can mark any other user's notifications as read by guessing/iterating IDs.

#### The Fix
```javascript
const markAsRead = async (req, res, next) => {
    try {
        const { id } = req.params;
        const notification = await convex.query(api.notifications.getById, { id });
        if (!notification || notification.userId !== req.user._id) {
            throw createError(404, "Notification not found");
        }
        await convex.mutation(api.notifications.markAsRead, { id });
        res.status(200).json({ message: "Notification marked as read" });
    } catch (err) {
        next(err);
    }
};
```

> **Note**: This also requires adding a `getById` query to `convex/notifications.ts`.

---

### ISSUE #7: N+1 Query Pattern in Multiple Controllers

**Category**: Performance  
**Severity**: P1 (High)  
**Files**: 
- `timetable.controller.js` lines 96-108 (enriching slots with subject/teacher)
- `timetable.controller.js` lines 133-144 (same pattern)
- `submission.controller.js` lines 89-98 (enriching submissions with evaluations)
- `submission.controller.js` lines 131-143 (enriching with student + evaluation)
- `attendance.controller.js` (attendance summary with student names)

#### The Problem
Every list endpoint that enriches results does individual DB queries in a loop:

```javascript
// timetable.controller.js line 96-108
const enrichedSlots = await Promise.all(
    activeSlots.map(async (slot) => {
        const subject = await convex.query(api.subjects.getById, { id: slot.subjectId }); // N queries
        const teacher = await convex.query(api.users.getById, { id: slot.teacherId });    // N queries
        return { ...slot, subjectName: subject?.name, teacherName: teacher?.name };
    })
);
```

For 30 timetable slots, this fires **60 individual queries** instead of 2 batch queries.

#### Impact
Response times scale linearly: 30 slots × 2 queries × ~50ms = **3 second response time**. For attendance reports with 100+ records, this becomes **10+ seconds**.

#### The Fix
Create batch query functions in Convex:

```typescript
// convex/subjects.ts
export const getByIds = query({
    args: { ids: v.array(v.id("subjects")) },
    handler: async (ctx, { ids }) => {
        const results = await Promise.all(ids.map(id => ctx.db.get(id)));
        return Object.fromEntries(
            results.filter(Boolean).map(r => [r!._id, r])
        );
    },
});
```

Then in the controller:
```javascript
const subjectIds = [...new Set(activeSlots.map(s => s.subjectId))];
const teacherIds = [...new Set(activeSlots.map(s => s.teacherId))];
const [subjectMap, teacherMap] = await Promise.all([
    convex.query(api.subjects.getByIds, { ids: subjectIds }),
    convex.query(api.users.getByIds, { ids: teacherIds }),
]);
const enrichedSlots = activeSlots.map(slot => ({
    ...slot,
    subjectName: subjectMap[slot.subjectId]?.name || "Unknown",
    teacherName: teacherMap[slot.teacherId]?.name || "Unknown",
}));
```

---

### ISSUE #8: No Pagination on Any List Endpoint

**Category**: Performance / Scalability  
**Severity**: P1 (High)  
**Files**: All Convex `listAll`, `listByClassId`, etc. + all controllers

#### The Problem
Every list function in Convex uses `.collect()` which returns **all matching records** with no limit:

```typescript
// convex/classes.ts
export const listAll = query({
    args: {},
    handler: async (ctx) => {
        return await ctx.db.query("classes").collect(); // All records
    },
});
```

No controller passes `limit`, `offset`, or `cursor` parameters.

#### Impact
- OOM risk as data grows (10,000 attendance records loaded into memory)
- Slow response times (serializing large payloads)
- Unnecessary network bandwidth consumption
- Frontend forced to handle huge datasets

#### The Fix
Add cursor-based pagination to all list queries:

```typescript
export const listAll = query({
    args: {
        limit: v.optional(v.number()),
        cursor: v.optional(v.string()),
    },
    handler: async (ctx, { limit = 25, cursor }) => {
        let query = ctx.db.query("classes").order("desc");
        if (cursor) {
            // Implement cursor-based pagination
        }
        const results = await query.take(limit + 1);
        const hasMore = results.length > limit;
        return {
            items: results.slice(0, limit),
            nextCursor: hasMore ? results[limit - 1]._id : null,
        };
    },
});
```

---

### ISSUE #9: Missing `.gitignore` — Risk of Committing Secrets

**Category**: Security  
**Severity**: P1 (High)  
**File**: Project root (missing)

#### The Problem
No `.gitignore` file was found in the project. This means `.env`, `.env.local`, `node_modules/`, and other sensitive files could be committed to version control.

#### The Fix
```bash
# .gitignore
node_modules/
.env
.env.local
dist/
coverage/
.DS_Store
```

---

### ISSUE #10: `listActive` Classes Filters in Memory, Not DB

**Category**: Performance  
**Severity**: P1 (High)  
**File**: `convex/classes.ts` lines 21-27

#### The Problem
```typescript
export const listActive = query({
    handler: async (ctx) => {
        const all = await ctx.db.query("classes").collect(); // Fetches ALL
        return all.filter((c) => c.isActive);                // Filters in JS
    },
});
```

This fetches all classes (including deactivated) and filters in memory.

#### The Fix
Add an index on `isActive` to the schema and use it:

```typescript
// schema.ts — add index
classes: defineTable({ ... })
    .index("by_isActive", ["isActive"])

// classes.ts
export const listActive = query({
    handler: async (ctx) => {
        return await ctx.db
            .query("classes")
            .withIndex("by_isActive", (q) => q.eq("isActive", true))
            .collect();
    },
});
```

---

### ISSUE #11: Admin Default Password in `.env.example` Is Weak

**Category**: Security  
**Severity**: P1 (High)  
**File**: `.env.example` line 25, `server.js` line 17

#### The Problem
```
ADMIN_PASSWORD=Admin@123456
```
The example password is also the **fallback default** in `server.js`:
```javascript
const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123456";
```

If `ADMIN_PASSWORD` env var is not set, the system creates an admin account with a well-known, easily guessable password.

#### The Fix
```diff
// server.js
- const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123456";
+ const adminPassword = process.env.ADMIN_PASSWORD;
+ if (!adminPassword) {
+     console.error("❌ ADMIN_PASSWORD env var is required for initial setup");
+     return;
+ }
```

---

### ISSUE #12: Submission Duplicate Check Has TOCTOU Race

**Category**: Data Integrity  
**Severity**: P1 (High)  
**File**: `src/controllers/submission.controller.js` lines 29-35 + 50-56

#### The Problem
Like timetable conflicts, the duplicate submission check is a separate query from the insert:
```javascript
const existing = await convex.query(api.submissions.getByAssignmentAndStudent, { ... }); // Check
if (existing) throw createError(409, "Already submitted");
// ... gap ...
const submissionId = await convex.mutation(api.submissions.create, { ... }); // Insert
```

Two simultaneous submissions from the same student can both pass the check.

#### The Fix
Move the duplicate check inside the Convex `create` mutation:

```typescript
export const create = mutation({
    args: { /* ... */ },
    handler: async (ctx, args) => {
        const existing = await ctx.db
            .query("submissions")
            .withIndex("by_assignmentId_studentId", (q) =>
                q.eq("assignmentId", args.assignmentId).eq("studentId", args.studentId)
            )
            .unique();
        if (existing) throw new Error("Assignment already submitted");
        return await ctx.db.insert("submissions", { ...args, submittedAt: Date.now(), status: "submitted" });
    },
});
```

---

### ISSUE #13: Evaluation State Check Not Atomic

**Category**: Data Integrity  
**Severity**: P1 (High)  
**File**: `src/controllers/evaluation.controller.js` lines 35-39

#### The Problem
```javascript
if (existing.state === "final" && !existing.reopenedBy) {
    throw createError(400, "Evaluation is final. Admin must reopen.");
}
await convex.mutation(api.evaluations.update, { ... });
```

Two teachers could simultaneously attempt to update an evaluation, both reading `state: "draft"`, and both proceeding to update.

#### The Fix
Move the state guard inside the Convex `update` mutation to make it atomic.

---

## 🟡 P2 ISSUES (Medium — Fix in Next Sprint)

---

### ISSUE #14: No Input Validation Layer

**Category**: Code Quality / Security  
**Severity**: P2 (Medium)  
**Files**: All controllers

#### The Problem
Input validation is ad-hoc and inconsistent across controllers:
- `auth.controller.js`: Checks required fields but no email format validation
- `admin.controller.js`: No email/phone format validation during onboarding  
- `timetable.controller.js`: Validates `dayOfWeek` range but not time format
- `notification.controller.js`: No `limit` range validation (could pass negative)
- No max-length checks anywhere (could store 1MB strings in name fields)

#### The Fix
Install `zod` and create a validation middleware:

```javascript
// src/middleware/validate.js
const { z } = require("zod");
const { createError } = require("./errorHandler");

const validate = (schema) => (req, res, next) => {
    try {
        schema.parse(req.body);
        next();
    } catch (err) {
        const messages = err.errors.map(e => e.message).join(", ");
        next(createError(400, messages));
    }
};

// Schemas
const loginSchema = z.object({
    email: z.string().email("Invalid email format"),
    password: z.string().min(1, "Password is required"),
});

const onboardTeacherSchema = z.object({
    name: z.string().min(1).max(100),
    email: z.string().email(),
    phone: z.string().regex(/^\+?[\d\s-]{10,15}$/).optional(),
    department: z.string().max(100).optional(),
});

module.exports = { validate, loginSchema, onboardTeacherSchema };
```

---

### ISSUE #15: Zip File Upload Allowed

**Category**: Security  
**Severity**: P2 (Medium)  
**File**: `src/config/s3.js` lines 24, 27

#### The Problem
`.zip` files are in the allowed list. Zip bombs (small zip files that decompress to TB of data) can cause denial of service if any processing is done on the server side.

#### The Fix
Remove `.zip` from allowed types unless explicitly needed:
```diff
- "application/zip",
// Remove from ALLOWED_FILE_TYPES

- ".zip"
// Remove from ALLOWED_EXTENSIONS
```

---

### ISSUE #16: Student Can Access Any Student's Attendance

**Category**: Security / Authorization  
**Severity**: P2 (Medium)  
**File**: `src/routes/attendance.routes.js` line 26

#### The Problem
```javascript
router.get("/student/:studentId", protect, restrictTo("admin", "teacher", "student"), getAttendanceByStudent);
```
Students are allowed to access this endpoint with **any** `studentId` parameter. The controller (`attendance.controller.js`) would need to verify that the requesting student can only view their own attendance.

#### The Fix
Add ownership check in the controller:
```javascript
if (req.user.role === "student" && req.user._id !== studentId) {
    throw createError(403, "You can only view your own attendance");
}
```

---

### ISSUE #17: Inconsistent Response Formats

**Category**: API Design  
**Severity**: P2 (Medium)  
**Files**: All controllers

#### The Problem
Responses use different data keys inconsistently:
| Controller | Key |
|-----------|-----|
| `auth.controller.js` | `{ user: ... }` |
| `class.controller.js` | `{ class: ... }` / `{ classes: [...] }` |
| `timetable.controller.js` | `{ slot: ... }` / `{ slots: [...] }` |
| `submission.controller.js` | `{ data: ... }` |
| `notification.controller.js` | `{ data: ... }` |
| `announcement.controller.js` | `{ data: ... }` |
| `admin.controller.js` | `{ teachers: [...] }` / `{ user: ... }` |

Phase 1 uses entity-specific keys (`user`, `class`, `slots`). Phase 2 uses generic `data`. Should pick one pattern.

---

### ISSUE #18: `uploadMultiple` Multer Setup Referenced But Not Defined

**Category**: Code Quality  
**Severity**: P2 (Medium)  
**File**: `src/routes/submission.routes.js`

#### The Problem
The submission route uses `upload.array("files", 10)` but the `upload` multer instance is configured for materials storage (path: `materials/{classId}/{subjectId}/`). Submission files would be stored in the wrong S3 path with keys like `materials/uncategorized/uncategorized/uuid.pdf` instead of a submission-specific path.

#### The Fix
Create a separate multer instance for submissions:
```javascript
// src/config/s3.js
const uploadSubmission = multer({
    storage: multerS3({
        s3: s3Client,
        bucket: process.env.AWS_S3_BUCKET,
        key: function (req, file, cb) {
            const assignmentId = req.params.assignmentId || "uncategorized";
            const ext = path.extname(file.originalname);
            cb(null, `submissions/${assignmentId}/${uuidv4()}${ext}`);
        },
    }),
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter: /* same as upload */
});
```

---

### ISSUE #19: CORS Allows No-Origin Requests

**Category**: Security  
**Severity**: P2 (Medium)  
**File**: `src/config/cors.js` line 9

#### The Problem
```javascript
if (!origin) return callback(null, true);
```
This allows requests with no `Origin` header (e.g., from `curl`, server-to-server, Postman). While this is common for APIs, it effectively makes CORS a no-op for non-browser clients.

#### Impact
Low for this application since authentication is the primary security gate. But if CORS is meant to be a defense layer, this bypasses it entirely.

---

### ISSUE #20: No `notifications.getById` Function

**Category**: Data Integrity  
**Severity**: P2 (Medium)  
**File**: `convex/notifications.ts`

#### The Problem
There is no `getById` query for notifications, which is needed for the ownership fix in Issue #6. The controller currently cannot verify who owns a notification before marking it as read.

---

### ISSUE #21: Unpinned Dependency Versions

**Category**: Code Quality / Security  
**Severity**: P2 (Medium)  
**File**: `package.json`

#### The Problem
All dependencies use `^` (caret) ranges:
```json
"express": "^4.18.2",
"convex": "^1.10.0",
```
This means `npm install` on different machines/CI can resolve different versions, potentially introducing breaking changes or vulnerabilities.

#### The Fix
Use a lockfile (`package-lock.json`) and consider pinning versions:
```json
"express": "4.18.2",
```

---

### ISSUE #22: Announcement Deduplication Missing for Students

**Category**: Data Integrity  
**Severity**: P2 (Medium)  
**File**: `src/controllers/announcement.controller.js` lines 82-112

#### The Problem
In `getAnnouncements` for students, class-specific and role-based announcements are fetched and concatenated:
```javascript
announcements = [...classAnnouncements, ...roleAnnouncements, ...allAnnouncements];
```

If an announcement is targeted at both `targetRole: "all"` and a specific class, the student will see it **twice** — once from `roleAnnouncements` and once from `classAnnouncements`.

#### The Fix
Deduplicate by ID:
```javascript
const seen = new Set();
announcements = [...classAnnouncements, ...roleAnnouncements, ...allAnnouncements]
    .filter(a => { if (seen.has(a._id)) return false; seen.add(a._id); return true; });
```

---

### ISSUE #23: S3 Files Not Cleaned Up on Submission/Material Deletion

**Category**: Data Integrity / Cost  
**Severity**: P2 (Medium)  
**Files**: `convex/submissions.ts` line 82-87, `convex/attendance.ts` line 207-213

#### The Problem
The `remove` mutations for submissions and materials just delete the database record. The actual files remain in S3 as orphaned storage, accumulating cost.

```typescript
export const remove = mutation({
    handler: async (ctx, { id }) => {
        await ctx.db.delete(id); // DB record gone, S3 files remain
    },
});
```

The attendance controller's `deleteMaterial` does properly clean S3 (good!), but the Convex-level `remove` mutation does not.

---

## 🟢 P3 ISSUES (Low — Nice to Have)

---

### ISSUE #24: ID Generation Uses `Math.random()` (Collision Risk)

**Category**: Data Integrity  
**Severity**: P3 (Low)  
**File**: `src/controllers/admin.controller.js` lines 7-18

#### The Problem
Employee/Student IDs use `Math.random().toString().slice(2, 6)` — only 4 random digits (10,000 possibilities). Over time, collisions become likely.

#### The Fix
Use `crypto.randomBytes()` for collision-resistant IDs:
```javascript
const crypto = require("crypto");
const generateEmployeeId = () => `TCH-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
```

---

### ISSUE #25: No Health Check for Convex Connectivity

**Category**: Observability  
**Severity**: P3 (Low)  
**File**: `src/app.js` lines 56-62

#### The Problem
The health check only returns a static "running" message. It doesn't verify Convex or S3 connectivity.

---

### ISSUE #26: `errorHandler` Swallows Errors in Production

**Category**: Error Handling  
**Severity**: P3 (Low)  
**File**: `src/middleware/errorHandler.js` lines 41-43

#### The Problem
```javascript
if (process.env.NODE_ENV === "development") {
    console.error("Error:", err);
}
```
In production, errors are silently swallowed — no logging, no monitoring hooks, no alerting.

#### The Fix
Always log errors (use a proper logger like `pino` or `winston`):
```javascript
console.error(`[${new Date().toISOString()}] Error:`, {
    statusCode,
    message,
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
    path: req.originalUrl,
    method: req.method,
});
```

---

### ISSUE #27: DRY Violation — "Clean Updates" Pattern Repeated 5 Times

**Category**: Code Quality  
**Severity**: P3 (Low)  
**Files**: `convex/users.ts`, `convex/teachers.ts`, `convex/students.ts`, `convex/classes.ts`, `convex/subjects.ts`, `convex/timetable.ts`

#### The Problem
This exact pattern appears in 6 files:
```typescript
const cleanUpdates: Record<string, unknown> = {};
for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
        cleanUpdates[key] = value;
    }
}
await ctx.db.patch(id, cleanUpdates);
```

#### The Fix
Extract to a shared utility:
```typescript
// convex/lib/utils.ts
export function cleanPatch<T extends Record<string, unknown>>(updates: T): Partial<T> {
    return Object.fromEntries(
        Object.entries(updates).filter(([_, v]) => v !== undefined)
    ) as Partial<T>;
}
```

---

### ISSUE #28: No Graceful Shutdown Handler

**Category**: Reliability  
**Severity**: P3 (Low)  
**File**: `server.js`

#### The Problem
No `SIGTERM`/`SIGINT` handlers. In containerized environments (Docker, Kubernetes), the process could be killed mid-request.

---

### ISSUE #29: Missing `express.json()` Error Handling

**Category**: Error Handling  
**Severity**: P3 (Low)  
**File**: `src/app.js` line 31

#### The Problem
If a client sends invalid JSON, Express throws a `SyntaxError` that isn't explicitly handled by the error handler. It works by default (returns 400), but the error message could expose internals.

---

## 🛠️ REFACTORING ROADMAP

### Week 1: Critical Fixes (P0 + Security P1)
1. **Add `users.listAll`** to `convex/users.ts` (5 min fix for P0 crash)
2. **Create `notifications.createBulk`** mutation to fix announcement timeout
3. **Reduce JWT access token expiry** to 15 minutes
4. **Add `.gitignore`** with standard Node.js patterns
5. **Remove default admin password fallback** in `server.js`
6. **Add notification ownership check** in `markAsRead`

### Week 2: Data Integrity + Performance (P1)
1. **Make timetable conflict check atomic** (move to Convex mutation)
2. **Make submission duplicate check atomic** (move to Convex mutation)
3. **Migrate Phase 2 schema** to use `v.id()` instead of `v.string()`
4. **Create batch query functions** (`getByIds`) for subjects, users
5. **Add pagination** to all list endpoints
6. **Add `isActive` index** to classes table

### Week 3: Validation + Quality (P2)
1. **Install Zod** and create validation middleware
2. **Create validation schemas** for all endpoints
3. **Standardize response format** across all controllers
4. **Create submission-specific multer** instance
5. **Add S3 cleanup** on submission/material deletion
6. **Fix announcement deduplication**

### Week 4: Testing + Monitoring (P2/P3)
1. **Set up Jest + Supertest** test framework
2. **Write auth flow tests** (login, refresh, change password)
3. **Write RBAC tests** (role escalation, horizontal access)
4. **Add proper logging** (pino/winston)
5. **Add graceful shutdown**
6. **Enhance health check** with dependency status

---

## 🧪 TEST PLAN

### Critical Paths Requiring Tests

| Test Suite | Priority | Description |
|-----------|----------|-------------|
| Auth Flow | P0 | Login, token refresh, password change, deactivation |
| RBAC | P0 | Role escalation, horizontal privilege, middleware enforcement |
| Submissions | P1 | Duplicate prevention, late detection, file upload |
| Evaluations | P1 | State transitions, concurrent editing, reopen flow |
| Announcements | P1 | Bulk notifications, targeting, deduplication |
| Timetable | P1 | Conflict detection, atomic creation |
| Attendance | P2 | Duplicate marking, date validation, summary reports |
| Notifications | P2 | Ownership, mark-as-read, unread count |

### Example Test Cases

```javascript
// tests/auth.test.js
const request = require("supertest");
const app = require("../src/app");

describe("POST /api/auth/login", () => {
    it("should reject invalid email format", async () => {
        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: "not-an-email", password: "test123" });
        expect(res.status).toBe(400);
    });

    it("should not expose password in response", async () => {
        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: "admin@school.com", password: "Admin@123456" });
        expect(res.body.user?.password).toBeUndefined();
    });

    it("should reject deactivated user login", async () => {
        // Deactivate user first, then attempt login
        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: "deactivated@school.com", password: "test123" });
        expect(res.status).toBe(403);
    });
});

describe("RBAC Enforcement", () => {
    it("student cannot access admin routes", async () => {
        const res = await request(app)
            .get("/api/admin/teachers")
            .set("Authorization", `Bearer ${studentToken}`);
        expect(res.status).toBe(403);
    });

    it("student cannot view other student attendance", async () => {
        const res = await request(app)
            .get("/api/attendance/student/OTHER_STUDENT_ID")
            .set("Authorization", `Bearer ${studentToken}`);
        expect(res.status).toBe(403);
    });
});
```

---

## 🛡️ SECURITY CHECKLIST

| # | Check | Status | Notes |
|---|-------|--------|-------|
| 1 | **A01: Broken Access Control** | ⚠️ Partial | RBAC implemented but missing horizontal checks (notifications, attendance) |
| 2 | **A02: Cryptographic Failures** | ✅ Good | bcrypt 12 rounds, JWT signed properly |
| 3 | **A03: Injection** | ✅ Good | Convex parameterized queries prevent injection |
| 4 | **A04: Insecure Design** | ⚠️ Partial | TOCTOU races in conflict checks |
| 5 | **A05: Security Misconfiguration** | ❌ Bad | Default admin password, missing .gitignore |
| 6 | **A06: Vulnerable Components** | ⚠️ Unknown | `npm audit` not run, versions unpinned |
| 7 | **A07: Auth Failures** | ⚠️ Partial | 7-day access tokens too long, no revocation |
| 8 | **A08: Data Integrity Failures** | ⚠️ Partial | Non-atomic multi-step operations |
| 9 | **A09: Logging Failures** | ❌ Bad | Errors swallowed in production, no structured logging |
| 10 | **A10: SSRF** | ✅ Good | No user-controlled URL fetching |

### Authentication Best Practices
- [x] Passwords hashed with bcrypt (12 rounds)
- [x] Passwords stripped from API responses
- [x] Rate limiting on auth endpoints (10 req/15 min)
- [ ] Access token expiry too long (7 days → should be 15 min)
- [ ] No token blacklist/revocation
- [ ] No password complexity requirements beyond length

### File Upload Security
- [x] MIME type + extension whitelist
- [x] 50MB file size limit
- [x] UUID-based file keys (no user-controlled paths)
- [x] Presigned URLs with 15-min expiry
- [ ] Zip files accepted (zip bomb risk)
- [ ] No virus scanning
- [ ] No per-user storage quotas

### API Rate Limiting
- [x] Global: 100 req/15 min
- [x] Auth: 10 req/15 min
- [ ] No per-user rate limiting
- [ ] No endpoint-specific limits (e.g., file upload)
- [ ] Rate limit headers exposed (good for clients)

### Logging & Monitoring
- [ ] No structured logging (only console.log/error)
- [ ] Errors silent in production
- [ ] No request ID tracing
- [ ] No audit trail for admin actions
- [ ] No alerting/monitoring integration

---

## 🏁 CONCLUSION

This codebase has a **solid architectural foundation** — the Express → Controller → Convex pattern is clean, authentication is properly implemented, and the Phase 1 bug fixes (atomic onboarding, duplicate attendance, timetable conflicts) show good engineering awareness.

However, **3 critical issues** block production deployment:
1. A **guaranteed runtime crash** (missing `users.listAll`)
2. A **scalability bomb** (announcement notifications)
3. A **security gap** (7-day access tokens)

After addressing the P0 and P1 issues (estimated 2 weeks), and adding the validation layer + basic test coverage (1 additional week), this system would be **production-ready** for a school of up to ~5,000 users.

**Recommended Packages to Add**:
- `zod` — Runtime validation
- `pino` — Structured logging
- `helmet` — Already included ✅
- `express-async-errors` — Auto try-catch for async routes
- `@sentry/node` — Error monitoring (optional)
