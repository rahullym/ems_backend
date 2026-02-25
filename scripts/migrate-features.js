/**
 * One-time migration script for new features in PRD v1.
 *
 * Safely backfills new fields on existing Convex documents so existing data
 * remains compatible with the updated schema and controllers.
 *
 * What this script does:
 *  1. Timetable slots → sets isRecurring=true (existing slots are all recurring)
 *  2. Materials (type=assignment) → sets allowLateSubmission=true, latePenaltyPercent=0
 *     (safe default: allow late, no penalty, preserving existing behaviour)
 *
 * Usage:
 *   node scripts/migrate-features.js
 *
 * Prerequisites:
 *   - .env must contain a valid CONVEX_URL
 *   - Run AFTER deploying the updated Convex schema (npx convex deploy)
 */

require("dotenv").config();

const { ConvexHttpClient } = require("convex/browser");
const { api } = require("../convex/_generated/api");

if (!process.env.CONVEX_URL) {
    console.error("❌ CONVEX_URL is not set in .env");
    process.exit(1);
}

const convex = new ConvexHttpClient(process.env.CONVEX_URL);

async function migrate() {
    console.log("🔄 Starting PRD v1 feature migration…\n");

    // ──────────────────────────────────────────────────────────────────────────
    // 1. Backfill timetable.isRecurring = true for existing slots
    // ──────────────────────────────────────────────────────────────────────────
    console.log("📅 [1/2] Backfilling timetable.isRecurring…");

    let slots;
    try {
        slots = await convex.query(api.timetable.listAll, {});
    } catch (err) {
        console.error("   ⚠️  Could not fetch timetable slots:", err.message);
        slots = [];
    }

    let ttUpdated = 0;
    let ttSkipped = 0;

    for (const slot of slots) {
        if (slot.isRecurring === undefined || slot.isRecurring === null) {
            try {
                await convex.mutation(api.timetable.update, {
                    id: slot._id,
                    isRecurring: true,
                });
                ttUpdated++;
            } catch (err) {
                console.error(`   ⚠️  Failed to update slot ${slot._id}:`, err.message);
            }
        } else {
            ttSkipped++;
        }
    }

    console.log(`   ✅ Updated ${ttUpdated} slot(s) — skipped ${ttSkipped} already-set slot(s)\n`);

    // ──────────────────────────────────────────────────────────────────────────
    // 2. Backfill materials.allowLateSubmission and latePenaltyPercent
    // ──────────────────────────────────────────────────────────────────────────
    console.log("📝 [2/2] Backfilling materials late-submission config…");

    let materials;
    try {
        materials = await convex.query(api.attendance.listAllMaterials, {});
    } catch (err) {
        console.error("   ⚠️  Could not fetch materials:", err.message);
        materials = [];
    }

    let matUpdated = 0;
    let matSkipped = 0;

    for (const material of materials) {
        // Only backfill assignment-like types that might have a due-date
        const needsBackfill = ["assignment", "homework", "test", "testPaper"].includes(material.type);

        if (needsBackfill && material.allowLateSubmission === undefined) {
            try {
                await convex.mutation(api.attendance.updateMaterial, {
                    id: material._id,
                    allowLateSubmission: true,   // Safe default: allow late submissions
                    latePenaltyPercent: 0,        // No penalty until teacher configures
                });
                matUpdated++;
            } catch (err) {
                console.error(`   ⚠️  Failed to update material ${material._id}:`, err.message);
            }
        } else {
            matSkipped++;
        }
    }

    console.log(`   ✅ Updated ${matUpdated} material(s) — skipped ${matSkipped}\n`);

    // ──────────────────────────────────────────────────────────────────────────
    // Done
    // ──────────────────────────────────────────────────────────────────────────
    console.log("🎉 Migration complete!");
    console.log("\nNext steps:");
    console.log("  1. Add Twilio credentials to .env (see .env.example)");
    console.log("  2. Run `npm run dev` or `node server.js` to start the updated server");
}

migrate().catch((err) => {
    console.error("❌ Migration failed:", err.message);
    process.exit(1);
});
