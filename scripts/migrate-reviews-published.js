import mongoose from "mongoose";
import connectDB from "../lib/db.js";
import Review, {
  PUBLISHED_REVIEW_STATUSES,
  REVIEW_STATUS,
} from "../models/Review.js";
import Product from "../models/Product.js";
import Role from "../models/Role.js";
import { calculateAverageRatingFromRatings } from "../lib/reviews.js";
import { seedBuiltInRoles } from "../services/rbac/roles.service.js";

const isDryRun = process.argv.includes("--dry-run");
const shouldPublishPending = process.argv.includes("--publish-pending");

async function main() {
  await connectDB();

  const [
    publishedCount,
    approvedCount,
    pendingCount,
    rejectedCount,
    legacyRolesCount,
  ] = await Promise.all([
    Review.countDocuments({ status: REVIEW_STATUS.PUBLISHED }),
    Review.countDocuments({ status: "approved" }),
    Review.countDocuments({ status: "pending" }),
    Review.countDocuments({ status: "rejected" }),
    Role.countDocuments({ permissions: "reviews.moderate" }),
  ]);

  console.log("Review migration inventory:", {
    publishedCount,
    legacyApprovedCount: approvedCount,
    legacyPendingCount: pendingCount,
    legacyRejectedCount: rejectedCount,
    rolesWithLegacyModeratePermission: legacyRolesCount,
    dryRun: isDryRun,
    publishPending: shouldPublishPending,
  });

  if (isDryRun) {
    console.log("Dry-run completed. No database records were modified.");
    return;
  }

  // 1. Convert legacy "approved" reviews to "published"
  if (approvedCount > 0) {
    const approvedResult = await Review.collection.updateMany(
      { status: "approved" },
      {
        $set: { status: REVIEW_STATUS.PUBLISHED },
        $unset: {
          moderatedBy: "",
          moderatedAt: "",
          rejectionReason: "",
        },
      },
    );
    console.log(
      `Updated ${approvedResult.modifiedCount} legacy "approved" reviews to "published".`,
    );
  }

  // 2. Optionally publish legacy "pending" reviews only when explicitly requested
  if (shouldPublishPending && pendingCount > 0) {
    const pendingResult = await Review.collection.updateMany(
      { status: "pending" },
      {
        $set: { status: REVIEW_STATUS.PUBLISHED },
        $unset: {
          moderatedBy: "",
          moderatedAt: "",
          rejectionReason: "",
        },
      },
    );
    console.log(
      `Published ${pendingResult.modifiedCount} legacy "pending" reviews.`,
    );
  } else if (pendingCount > 0) {
    console.log(
      `Left ${pendingCount} legacy "pending" reviews untouched. Pass --publish-pending to publish them.`,
    );
  }

  if (rejectedCount > 0) {
    console.log(
      `Left ${rejectedCount} legacy "rejected" reviews untouched so no records are deleted silently.`,
    );
  }

  // 3. Migrate RBAC permissions ("reviews.moderate" -> "reviews.reply") and sync built-in roles
  await seedBuiltInRoles();
  const rolesWithLegacy = await Role.find({ permissions: "reviews.moderate" });
  for (const role of rolesWithLegacy) {
    const nextPermissions = Array.from(
      new Set(
        (role.permissions || []).map((perm) =>
          perm === "reviews.moderate" ? "reviews.reply" : perm,
        ),
      ),
    );
    role.permissions = nextPermissions;
    await role.save();
  }
  console.log(
    `Updated ${rolesWithLegacy.length} role(s) from "reviews.moderate" to "reviews.reply".`,
  );

  // 4. Recalculate rating, numReviews, and reviews across all products
  const products = await Product.find({}).select("_id").lean();
  for (const prod of products) {
    const publishedDocs = await Review.find({
      product: prod._id,
      status: { $in: PUBLISHED_REVIEW_STATUSES },
    })
      .select("rating")
      .lean();
    const { averageRating, numReviews } = calculateAverageRatingFromRatings(
      publishedDocs.map((r) => r.rating),
    );
    await Product.updateOne(
      { _id: prod._id },
      {
        $set: {
          rating: averageRating,
          numReviews,
          reviews: numReviews,
        },
      },
    );
  }
  console.log(`Recalculated ratings across ${products.length} product(s).`);
}

main()
  .catch((err) => {
    console.error("Review migration failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
