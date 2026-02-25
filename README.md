# 🏫 School Management System Backend

Node.js, Express, Convex, AWS S3 backend — PRD v1 compliant.

## 🚀 Core Features

- **JWT Authentication**: Short-lived access tokens (15m) + server-side revocation.
- **Role-Based Access Control**: Admin, Teacher, Student roles.
- **Convex Database**: Real-time subscriptions and ACID transactions.
- **AWS S3 Integration**: Managed file uploads with automatic cleanup.
- **Pagination**: Consistent across all list endpoints (`limit`, `offset`).
- **Validation**: Robust input sanitization and error handling.
- **Timetable Management**: Recurring + one-time scheduling with conflict detection.

---

## ✨ PRD v1 — 8 New Features

### Feature #1 — WhatsApp Integration

Sends WhatsApp notifications for critical events using Twilio.

- **Triggers automatically** when a notification is created for a user.
- **Parent alerts**: Students' `parentPhone` receives a `[Parent Alert]` copy.
- **Delivery tracking**: Every send attempt is logged in `whatsappLogs` table.
- **Retry logic**: `retryFailedMessages()` can be called by a cron job.
- **Admin view**: `GET /api/admin/whatsapp-logs?status=failed`

**Required env vars:**
```
TWILIO_ACCOUNT_SID=ACxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_NUMBER=+14155238886
```

---

### Feature #2 — Ad-hoc / Date-based Scheduling

Classes can now be **one-time** (specific date) or **recurring** (weekly).

**Create a recurring class** (existing behaviour):
```json
POST /api/timetable
{
  "classId": "...",
  "subjectId": "...",
  "teacherId": "...",
  "isRecurring": true,
  "dayOfWeek": 1,
  "startTime": "09:00",
  "endTime": "10:00"
}
```

**Create a one-time class** (new):
```json
POST /api/timetable
{
  "isRecurring": false,
  "specificDate": "2026-03-15",
  "startTime": "09:00",
  "endTime": "10:00",
  ...
}
```

**Get all classes for a specific date** (new endpoint):
```
GET /api/timetable/date/2026-03-15
```
Returns both one-time and recurring classes for that day (one-time listed first).

---

### Feature #3 — Class Rescheduling / Cancellation

Dedicated endpoints with automatic student notifications (including WhatsApp).

```
POST /api/timetable/:id/reschedule
Body: { newDate, newStartTime, newEndTime, reason }

POST /api/timetable/:id/cancel
Body: { reason }   ← REQUIRED
```

- All affected students receive in-app + WhatsApp notifications.
- Changes are recorded in the `scheduleChanges` audit table.
- Teachers can only reschedule / cancel their own slots; admins can reschedule any.

---

### Feature #4 — Late Submission Enforcement

Per-assignment control with optional grade penalty.

**Upload an assignment with late-submission policy:**
```json
POST /api/attendance/materials  (multipart/form-data)
{
  "type": "assignment",
  "dueDate": "2026-03-10",
  "allowLateSubmission": false,
  "latePenaltyPercent": 0
}
```

**Behaviour on `POST /api/submissions`:**
- If `dueDate` has passed and `allowLateSubmission=false` → `403 Forbidden`.
- If `allowLateSubmission=true` and `latePenaltyPercent > 0` → submission accepted; response includes `{ isLate: true, penaltyPercent: 20 }`.

---

### Feature #5 — Assignment Type Labels

New material types for clearer categorisation:

| Type | Description |
|------|-------------|
| `note` | Lecture notes |
| `assignment` | Standard assignment |
| `resource` | Reference material |
| `homework` | ✨ NEW — home practice |
| `practice` | ✨ NEW — in-class practice |
| `test` | ✨ NEW — scheduled test |
| `testPaper` | Legacy test paper (kept) |

---

### Feature #6 — WhatsApp Delivery Status Tracking

Covered by Feature #1. Admin endpoint:

```
GET /api/admin/whatsapp-logs               → all logs
GET /api/admin/whatsapp-logs?status=failed → failed sends
GET /api/admin/whatsapp-logs?notificationId=<id> → logs for one notification
```

Response includes: `phone`, `status`, `messageId`, `error`, `sentAt`, `retryCount`.

---

### Feature #7 — Re-evaluation Change Logging (Detailed)

Every evaluation update now records a detailed diff:

```json
{
  "changeLog": [
    {
      "timestamp": 1740000000000,
      "action": "updated",
      "by": "<teacherId>",
      "changes": {
        "annotationsAdded": 3,
        "annotationsRemoved": 1,
        "marksChanged": true,
        "oldMarks": 78,
        "newMarks": 82
      }
    }
  ]
}
```

---

### Feature #8 — Soft Conflict Warnings

Instead of blocking with a `409 Conflict`, the API now **warns** and proceeds:

```json
POST /api/timetable  →  201 Created
{
  "message": "Timetable slot created successfully",
  "slotId": "...",
  "warning": "WARNING: Teacher already has a class scheduled at this time (slot j57abc...)"
}
```

`warning` is `null` when there are no conflicts.

---

## 🛠 Setup

```bash
# 1. Clone & install
npm install

# 2. Configure environment
cp .env.example .env
# Fill in CONVEX_URL, AWS, JWT, Twilio credentials

# 3. Deploy Convex schema
npx convex deploy

# 4. Run one-time migration (backfills new fields on existing data)
node scripts/migrate-features.js

# 5. Seed admin user (first run only)
# Follow existing seed instructions

# 6. Start dev server
npm run dev
```

---

## 📦 Pagination

All `GET` list endpoints support `limit` and `offset`:
- **Default**: `limit=50`, `offset=0` · **Maximum**: `limit=100`

```json
{
  "data": [...],
  "pagination": {
    "total": 245,
    "limit": 50,
    "offset": 0,
    "hasMore": true,
    "nextOffset": 50
  }
}
```

---

## 🔒 Security

| Feature | Detail |
|---------|--------|
| Token Revocation | Deactivating a user instantly invalidates all JWTs via `tokenVersion` |
| Atomic Onboarding | User + Profile created in a single Convex transaction |
| RBAC | Every route is gated by `protect` + `restrictTo()` middleware |
| S3 Cleanup | Material + Submission deletes cascade to S3 files |

---

## 📁 Project Structure

```
src/
  controllers/   Route handlers
  services/      whatsapp.js — Twilio integration
  routes/        Express routers
  middleware/    auth, validation, pagination, error handling
  config/        convex, s3, jwt
convex/
  schema.ts      Database schema (all tables)
  *.ts           Query + mutation modules
scripts/
  migrate-features.js   One-time data migration
```
