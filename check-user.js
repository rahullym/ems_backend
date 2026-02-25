require("dotenv").config();
const { ConvexHttpClient } = require("convex/browser");
const { api } = require("./convex/_generated/api");

const convex = new ConvexHttpClient(process.env.CONVEX_URL);

async function checkUser() {
    const email = "admin@school.com";
    const user = await convex.query(api.users.getByEmail, { email });
    if (user) {
        console.log("User found:", user.email);
        console.log("Password starts with:", user.password.substring(0, 7));
        console.log("Password length:", user.password.length);
        if (user.password === "hashed_password") {
            console.log("CRITICAL: Password is set to literal 'hashed_password'");
        }
    } else {
        console.log("User not found:", email);
    }
}

checkUser().catch(console.error);
