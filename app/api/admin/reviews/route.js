import { listAdminReviewsController } from "@/controllers/reviews/admin-reviews.controller";

export function GET(request) {
  return listAdminReviewsController(request);
}
