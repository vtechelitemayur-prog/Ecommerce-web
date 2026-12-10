  import { NextResponse } from "next/server";
  import { writeFile, mkdir } from "node:fs/promises";
  import path from "node:path";
  import { authenticateRequest, hasPermission } from "@/middleware/auth";
  import { jsonError, jsonSuccess } from "@/lib/api-response";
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
  
  // Upload targets: map a logical folder key to its Cloudinary folder and the
  // permissions required to upload into it.
  const UPLOAD_TARGETS = {
    products: {
      folder: "mayur-poshak/products",
      permissions: ["products.create", "products.edit"],
      errorMessage: "Forbidden: Product image upload permission required.",
    },
    categories: {
      folder: "mayur-poshak/categories",
      permissions: ["categories.create", "categories.edit"],
      errorMessage: "Forbidden: Category image upload permission required.",
    },
  };

  /**
   * Fallback storage used when Cloudinary cannot be reached (e.g. offline or
   * network-restricted environments). Persists the image under `public/uploads`
   * so Next.js serves it statically at the returned URL.
   * @param {Buffer} buffer - File buffer
   * @param {File} file - Original upload (used for the extension)
   * @param {string} folder - Cloudinary-style folder key (e.g. "mayur-poshak/categories")
   * @returns {Promise<{ url: string, publicId: null }>}
   */
  async function saveUploadLocally(buffer, file, folder) {
    const extension = (path.extname(file.name) || ".jpg").toLowerCase();
    const fileName = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}${extension}`;
    const subFolder = folder.replace(/^mayur-poshak\//, "");
    const uploadDir = path.join(process.cwd(), "public", "uploads", subFolder);

    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, fileName), buffer);

    return { url: `/uploads/${subFolder}/${fileName}`, publicId: null };
  }

  export async function POST(request) {
    try {
      // 1. RBAC Check: Admin only
      const authResult = await authenticateRequest(request);
      if (!authResult.authenticated) {
        return jsonError(authResult.error, authResult.status);
      }

      // 2. Parse FormData
      const formData = await request.formData().catch(() => null);
      if (!formData) {
        return jsonError("Invalid form data submission", 400);
      }

      const folderKey = formData.get("folder");
      const target = UPLOAD_TARGETS[folderKey] || UPLOAD_TARGETS.products;

      if (!target.permissions.some((permission) => hasPermission(authResult.user, permission))) {
        return jsonError(target.errorMessage, 403);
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
          "Cloudinary credentials are not configured. Contact an administrator to enable image uploads.",
          503,
          { unconfigured: true }
        );
      }

      // 5. Convert file to buffer and upload
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      let uploadResult;
      try {
        uploadResult = await uploadToCloudinary(buffer, {
          folder: target.folder,
        });
      } catch (cloudinaryError) {
        // Cloudinary is unreachable (network-restricted / offline). Fall back to
        // local disk storage so uploads keep working.
        console.error(
          "[Upload API] Cloudinary upload failed, using local storage fallback:",
          cloudinaryError?.message || cloudinaryError
        );
        uploadResult = await saveUploadLocally(buffer, file, target.folder);
      }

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
