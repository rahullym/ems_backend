const { ConvexHttpClient } = require("convex/browser");
require("dotenv").config();

const convex = new ConvexHttpClient(process.env.CONVEX_URL);
const { api } = require("../convex/_generated/api");

const test = async () => {
    try {
        console.log("Querying Convex...");
        const exists = await convex.query(api.users.adminExists, {});
        console.log("Result:", exists);
    } catch (err) {
        console.error("Convex Error:", err);
    }
};

test();
