# Manual Test Commands for Bug Fixes

Use these commands to verify the fixes in a live environment (Dev or Production).

## 🔑 Prerequisites
```bash
# 1. Login to get tokens (or use postman)
export BASE_URL="http://localhost:3001"
export ADMIN_TOKEN="<REPLACE_WITH_JWT>"
export TEACHER_TOKEN="<REPLACE_WITH_JWT>"
```

---

## 🔴 Bug #1: Password Exposure in Onboarding
**Verification Goal**: Ensure temporary credentials are NOT leaked in the HTTP response.

```bash
curl -X POST $BASE_URL/api/admin/onboard/teacher \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Security Test Teacher",
    "email": "security.test@school.com",
    "department": "IT"
  }' | jq .
```
**✅ Expected Result**: Response should have a `user` object with NO `password`, `temporaryPassword`, or `credentials` fields.

---

## 🔴 Bug #2: Admin Seed Logs
**Verification Goal**: Ensure the server doesn't print the seed password to terminal/logs.

```bash
# Check recent logs or restart server
tail -n 100 app.log | grep "Admin account created"
```
**✅ Expected Result**: Log should say `✅ Admin account created. Credentials are in .env file.` and should NOT contain the actual email/password.

---

## 🟠 Bug #3: Atomic Onboarding
**Verification Goal**: Confirm User and Profile are linked correctly and created in one go.

```bash
# Onboard a student
curl -X POST $BASE_URL/api/admin/onboard/student \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Atomic Student", "email": "atomic.student@test.com"}' | jq .

# Verify profile exists
# Get the user id from the previous response and use it here:
curl -H "Authorization: Bearer $ADMIN_TOKEN" $BASE_URL/api/admin/students/<USER_ID> | jq .
```
**✅ Expected Result**: The response should contain both the user details and the associated student profile.

---

## 🟠 Bug #4: S3 Cleanup
**Verification Goal**: Verify that deleting a record actually removes the file from S3.

```bash
# 1. Upload a material via dashboard or curl
# 2. Get the MATERIAL_ID and FILE_KEY
# 3. Delete the material
curl -X DELETE $BASE_URL/api/materials/<MATERIAL_ID> \
  -H "Authorization: Bearer $TEACHER_TOKEN"

# 4. Try to list the file using AWS CLI
aws s3 ls s3://<BUCKET_NAME>/<FILE_KEY>
```
**✅ Expected Result**: AWS CLI should return a "404 Not Found" error for the deleted key.

---

## 🟠 Bug #5: Timetable Conflicts
**Verification Goal**: Block double-booking of teachers/classes.

```bash
# Attempt to create an overlapping slot for the SAME teacher at the SAME day/time
curl -X POST $BASE_URL/api/timetable \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "classId": "<CLASS_ID>",
    "subjectId": "<SUBJECT_ID>",
    "teacherId": "<TEACHER_ID>",
    "dayOfWeek": 1,
    "startTime": "09:00",
    "endTime": "10:00"
  }'
```
**✅ Expected Result**: Second request (or overlapping one) should return `409 Conflict`.

---

## 🟠 Bug #6: Duplicate Attendance
**Verification Goal**: Prevent marking attendance twice for the same class session.

```bash
# Mark attendance for a slot/date
curl -X POST $BASE_URL/api/attendance/mark \
  -H "Authorization: Bearer $TEACHER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"timetableSlotId": "<SLOT_ID>", "date": "2024-12-25", "studentsPresent": [], "studentsAbsent": []}'

# Try to mark the SAME session again
# (Repeat the same curl command)
```
**✅ Expected Result**: Second request should return `409 Already Marked`.

---

## 🟡 Bug #7: Performance (Filtered reports)
**Verification Goal**: Ensure reports work with date filters efficiently.

```bash
curl "$BASE_URL/api/admin/reports/attendance?classId=<CLASS_ID>&from=2024-01-01&to=2024-12-31" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq .
```
**✅ Expected Result**: Rapid response with records strictly bounded by the dates provided.

---

## 🟡 Bug #8: Teacher Scoping
**Verification Goal**: Ensure teachers don't peek at other classes.

```bash
# While logged in as a teacher with ONLY 1 assigned class:
curl -H "Authorization: Bearer $TEACHER_TOKEN" $BASE_URL/api/classes | jq .
```
**✅ Expected Result**: The `classes` array should contain ONLY the classes assigned to that teacher.
