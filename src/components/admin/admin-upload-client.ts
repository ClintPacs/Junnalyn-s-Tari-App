import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageMimeType,
} from "@/lib/domain/validation";
import { compressImageFile } from "@/lib/media/compress";

export type PublicAssetFolder = "products" | "qr" | "brand";

export type UploadAdminImageResult =
  | { ok: true; path: string; publicUrl: string }
  | { ok: false; error: string };

/**
 * Validates, compresses client-side, and uploads a public storefront/admin image
 * to /api/admin/uploads/public-asset.
 */
export async function uploadAdminPublicImage(
  file: File,
  folder: PublicAssetFolder
): Promise<UploadAdminImageResult> {
  const mime = file.type.trim().toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime as AllowedImageMimeType)) {
    return {
      ok: false,
      error: "Larawan na JPG, PNG, o WebP lamang ang puwedeng i-upload.",
    };
  }

  const compressed = await compressImageFile(file);
  if (compressed.size <= 0) {
    return {
      ok: false,
      error: "Walang laman ang napiling larawan.",
    };
  }
  if (compressed.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error:
        "Masyadong malaki ang larawan (maximum 5 MB). Pumili ng mas maliit na photo.",
    };
  }

  const formData = new FormData();
  formData.append("folder", folder);
  formData.append("file", compressed);

  try {
    const response = await fetch("/api/admin/uploads/public-asset", {
      method: "POST",
      body: formData,
    });
    const data = (await response.json().catch(() => null)) as
      | { path?: string; publicUrl?: string; error?: string }
      | null;

    if (!response.ok || !data?.path) {
      return {
        ok: false,
        error:
          data?.error ??
          "Hindi na-upload ang larawan. Pakisubukan muli.",
      };
    }

    return {
      ok: true,
      path: data.path,
      publicUrl: data.publicUrl ?? "",
    };
  } catch {
    return {
      ok: false,
      error: "Nagkaroon ng problema sa koneksyon habang nag-a-upload.",
    };
  }
}
