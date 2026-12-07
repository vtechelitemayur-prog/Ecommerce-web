import {
  deleteUnsavedReviewImageController,
  uploadReviewImageController,
} from "@/controllers/reviews/reviews.controller";

export function POST(request) {
  return uploadReviewImageController(request);
}

export function DELETE(request) {
  return deleteUnsavedReviewImageController(request);
}
