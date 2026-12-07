import { toggleHelpfulVoteController } from "@/controllers/reviews/reviews.controller";

export function POST(request, context) {
  return toggleHelpfulVoteController(request, context);
}
