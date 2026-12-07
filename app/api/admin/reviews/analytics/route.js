import { getAdminReviewAnalyticsController } from "@/controllers/reviews/admin-reviews.controller";

export function GET(request) {
  return getAdminReviewAnalyticsController(request);
}
