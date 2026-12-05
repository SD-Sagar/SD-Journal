/**
 * Client-side Cloudinary upload and delivery helpers.
 * Never accesses CLOUDINARY_API_SECRET directly; requests short-lived
 * signatures from `/api/cloudinary/sign`.
 */

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateImageFile(file) {
  if (!file) {
    return { valid: false, error: "Please select an image file." };
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return {
      valid: false,
      error: "Unsupported file type. Use JPEG, PNG, WebP, GIF, or AVIF.",
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: "Image exceeds the 10 MB size limit.",
    };
  }
  return { valid: true };
}

/**
 * Safely downscales and compresses large camera photos client-side before upload
 * (max 1920px longest side, WebP 0.85 quality) while preserving animated GIFs
 * and falling back to the original file if compression doesn't save bytes.
 */
async function optimizeImageBeforeUpload(
  file,
  { maxDimension = 1920, quality = 0.85 } = {}
) {
  if (
    typeof document === "undefined" ||
    file.type === "image/gif" ||
    file.size < 180 * 1024
  ) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality)
    );

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}

/**
 * Uploads a validated image file directly to Cloudinary using a server-signed payload.
 * @param {File} file
 * @param {{ scope?: "sticky-notes" | "journal" }} options
 */
export async function uploadImageToCloudinary(file, { scope = "journal" } = {}) {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const optimizedFile = await optimizeImageBeforeUpload(file);

  const signResponse = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scope }),
  });

  if (!signResponse.ok) {
    const payload = await signResponse.json().catch(() => ({}));
    throw new Error(payload.error || "Failed to initialize image upload.");
  }

  const { timestamp, signature, folder, cloudName, apiKey } =
    await signResponse.json();

  const formData = new FormData();
  formData.append("file", optimizedFile);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", folder);

  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;
  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
  });

  if (!uploadResponse.ok) {
    const errBody = await uploadResponse.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || "Cloudinary image upload failed."
    );
  }

  const asset = await uploadResponse.json();

  return {
    cloudinary_public_id: asset.public_id,
    secure_url: asset.secure_url,
    width: asset.width ?? null,
    height: asset.height ?? null,
    format: asset.format ?? null,
    bytes: asset.bytes ?? null,
  };
}

/**
 * Requests server-side deletion of a Cloudinary asset (owner-authenticated).
 */
export async function deleteImageFromCloudinary(publicId) {
  if (!publicId) return;
  const response = await fetch("/api/cloudinary/delete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicId }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || "Failed to delete remote image.");
  }

  return response.json();
}

/**
 * Builds an optimized Cloudinary delivery URL with automatic format/quality.
 */
export function getOptimizedCloudinaryUrl(secureUrl, { width, height, crop = "limit" } = {}) {
  if (!secureUrl || !secureUrl.includes("/image/upload/")) {
    return secureUrl;
  }

  const transforms = ["f_auto", "q_auto"];
  if (width) transforms.push(`w_${width}`);
  if (height) transforms.push(`h_${height}`);
  if (width || height) transforms.push(`c_${crop}`);

  return secureUrl.replace("/image/upload/", `/image/upload/${transforms.join(",")}/`);
}
