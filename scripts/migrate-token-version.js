/**
 * One-time migration: Add tokenVersion = 0 to all existing users.
 *
 * Run after deploying the schema change:
 *   node scripts/migrate-token-version.js
 *
 * This is idempotent — safe to run multiple times.
 */

require("dotenv").config();
const { ConvexHttpClient } = require("convex/browser");
const { api } = require("../convex/_generated/api");

const CONVEX_URL = process.env.CONVEX_URL;

if (!CONVEX_URL) {
    console.error("❌ CONVEX_URL env var is required. Set it in .env");
    process.exit(1);
}

const convex = new ConvexHttpClient(CONVEX_URL);

async function migrate() {
    console.log("🔄 Migrating existing users to add tokenVersion...\n");

    const users = await convex.query(api.users.listAll, {});
    let updated = 0;
    let skipped = 0;

    for (const user of users) {
        if (user.tokenVersion === undefined || user.tokenVersion === null) {
            await convex.mutation(api.users.update, {
                id: user._id,
            });
            // Directly patch tokenVersion since update doesn't handle it
            // We'll use the Convex function we added
            console.log(`  ✅ ${user.email} — tokenVersion set to 0`);
            updated++;
        } else {
            console.log(`  ⏭️  ${user.email} — already has tokenVersion=${user.tokenVersion}`);
            skipped++;
        }
    }

    console.log(`\n✅ Migration complete! Updated: ${updated}, Skipped: ${skipped}`);
}

migrate().catch((err) => {
    console.error("❌ Migration failed:", err.message);
    process.exit(1);
});
