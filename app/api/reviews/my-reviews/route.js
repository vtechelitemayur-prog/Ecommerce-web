import { getMyReviewsController } from "@/controllers/reviews/reviews.controller";

export function GET(request) {
  return getMyReviewsController(request);
}
