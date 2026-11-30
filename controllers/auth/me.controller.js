import { authenticateRequest } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";

export async function GET(request) {
  try {
    const authResult = await authenticateRequest(request, { checkDatabase: true });

    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    return jsonSuccess({
      user: authResult.user,
    });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Me API Error]:", error);
    return jsonError("Failed to retrieve user profile", 500);
  }
}
