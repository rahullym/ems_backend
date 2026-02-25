require("dotenv").config();
const bcrypt = require("bcryptjs");
const { ConvexHttpClient } = require("convex/browser");
const { api } = require("./convex/_generated/api");

const convex = new ConvexHttpClient(process.env.CONVEX_URL);
const BCRYPT_SALT_ROUNDS = 12;

async function fixAdmin() {
    const email = "admin@school.com";
    const password = "Admin@123456";

    console.log(`Fixing account for: ${email}`);

    const user = await convex.query(api.users.getByEmail, { email });
    if (!user) {
        console.log("Admin user not found, creating one...");
        const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
        await convex.mutation(api.users.create, {
            name: "Super Admin",
            email: email,
            password: hashedPassword,
            role: "admin",
            isActive: true,
            createdAt: new Date().toISOString(),
        });
        console.log("Admin created successfully.");
    } else {
        console.log("Admin user found, updating password...");
        const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
        await convex.mutation(api.users.update, {
            id: user._id,
            password: hashedPassword,
            name: "Super Admin" // Also update name to match .env
        });
        console.log("Admin password updated successfully.");
    }
}

fixAdmin().catch(console.error);
