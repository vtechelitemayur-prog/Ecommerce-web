import { NextResponse } from "next/server";
import { authenticateRequest, hasRole } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { USER_ROLES } from "@/constants/auth";
import { uploadToCloudinary, isCloudinaryConfigured } from "@/lib/cloudinary";

// Max file size: 5MB
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
  "image/avif",
];

export async function POST(request) {
  try {
    // 1. RBAC Check: Admin only
    const authResult = await authenticateRequest(request, { checkDatabase: true });
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (!hasRole(authResult.user, USER_ROLES.ADMIN)) {
      return jsonError("Forbidden: Only administrators can upload product images.", 403);
    }

    // 2. Parse FormData
    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return jsonError("Invalid form data submission", 400);
    }

    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return jsonError("No file provided for upload", 400);
    }

    // 3. Validation
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return jsonError(
        `Invalid file type (${file.type}). Allowed types: JPG, PNG, WEBP, AVIF`,
        400
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return jsonError("File size exceeds 5MB limit", 400);
    }

    // 4. Cloudinary configuration check
    if (!isCloudinaryConfigured()) {
      return jsonError(
        "Cloudinary credentials are not configured in .env.local. You can still paste direct image URLs (e.g. Unsplash or your CDN) in the product form.",
        503,
        { unconfigured: true }
      );
    }

    // 5. Convert file to buffer and upload
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploadResult = await uploadToCloudinary(buffer, {
      folder: "mayur-poshak/products",
    });

    return jsonSuccess(
      {
        message: "Image uploaded successfully",
        image: {
          url: uploadResult.url,
          publicId: uploadResult.publicId,
          alt: file.name.replace(/\.[^/.]+$/, ""),
        },
      },
      201
    );
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Upload API Error]:", error);
    return jsonError(error.message || "Failed to process image upload", 500);
  }
}
