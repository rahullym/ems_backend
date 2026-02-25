const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const logger = require("../config/logger"); // This will point to console.log now

// Helper: Generates unique employee ID
const generateEmployeeId = () => {
    const year = new Date().getFullYear();
    const random = crypto.randomInt(0, 10000).toString().padStart(4, "0");
    return `TCH-${year}-${random}`;
};

// Helper: Generates unique student ID + roll number
const generateStudentId = () => {
    const year = new Date().getFullYear();
    const random = crypto.randomInt(0, 10000).toString().padStart(4, "0");
    return {
        studentId: `STU-${year}-${random}`,
        rollNumber: random,
    };
};

// 1. Onboard Teacher (Atomic User + Profile Creation)
const onboardTeacher = async (data) => {
    const { name, email, phone, department, qualification } = data;

    // Check existing email
    const existing = await convex.query(api.users.getByEmail, { email });
    if (existing) throw new Error("Email already registered");

    // Generate credentials
    const password = crypto.randomBytes(8).toString("hex");
    const hashedPassword = await bcrypt.hash(password, 12);
    const employeeId = generateEmployeeId();

    // Create User & Profile
    const userId = await convex.mutation(api.users.create, {
        name,
        email,
        password: hashedPassword,
        role: "teacher",
        phone,
        isActive: true,
        createdAt: new Date().toISOString(),
    });

    await convex.mutation(api.teachers.create, {
        userId,
        employeeId,
        department,
        qualification,
        classIds: [], // Assigned later
    });

    // In a real app, send email with `password` here.
    // For MVP, we return it.
    return { userId, email, password, employeeId };
};

// 2. Onboard Student
const onboardStudent = async (data) => {
    const { name, email, phone, classId, parentName, parentPhone, dateOfBirth } = data;

    const existing = await convex.query(api.users.getByEmail, { email });
    if (existing) throw new Error("Email already registered");

    const password = crypto.randomBytes(8).toString("hex");
    const hashedPassword = await bcrypt.hash(password, 12);
    const { studentId, rollNumber } = generateStudentId();

    const userId = await convex.mutation(api.users.create, {
        name,
        email,
        password: hashedPassword,
        role: "student",
        phone,
        isActive: true,
        createdAt: new Date().toISOString(),
    });

    await convex.mutation(api.students.create, {
        userId,
        studentId,
        rollNumber,
        classId,
        parentName,
        parentPhone,
        dateOfBirth,
    });

    // Add student to class list
    const classData = await convex.query(api.classes.getById, { id: classId });
    if (classData) {
        await convex.mutation(api.classes.update, {
            id: classId,
            studentIds: [...classData.studentIds, userId],
        });
    }

    return { userId, email, password, studentId };
};

module.exports = { onboardTeacher, onboardStudent };
