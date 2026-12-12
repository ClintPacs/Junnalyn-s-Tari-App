import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageMimeType,
} from "@/lib/domain/validation";

export interface ImageUploadLike {
  name: string;
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBufferLike>;
}

export const IMAGE_MIME_TO_EXTENSION: Record<
  AllowedImageMimeType,
  "jpg" | "png" | "webp"
> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function hasValidImageMagicBytes(
  bytes: Uint8Array,
  mimeType: AllowedImageMimeType
): boolean {
  switch (mimeType) {
    case "image/jpeg":
      return (
        bytes.byteLength >= 3 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff
      );
    case "image/png":
      return (
        bytes.byteLength >= 4 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    case "image/webp":
      return (
        bytes.byteLength >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
  }
}

export type ValidateImageUploadResult =
  | {
      ok: true;
      contentType: AllowedImageMimeType;
      extension: "jpg" | "png" | "webp";
      body: Uint8Array;
    }
  | {
      ok: false;
      status: 400;
      error: string;
    };

/**
 * Validates uploaded image files by MIME allow-list, finite size bounds,
 * actual byte length, and magic-byte header signature.
 */
export async function validateImageUpload(
  file: ImageUploadLike | null | undefined
): Promise<ValidateImageUploadResult> {
  if (!file) {
    return {
      ok: false,
      status: 400,
      error: "Pumili ng larawan na ia-upload.",
    };
  }

  const normalizedMime = file.type.trim().toLowerCase();
  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(normalizedMime as AllowedImageMimeType)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Larawan na JPG, PNG, o WebP lamang ang puwedeng i-upload.",
    };
  }

  if (
    typeof file.size !== "number" ||
    !Number.isFinite(file.size) ||
    file.size <= 0
  ) {
    return {
      ok: false,
      status: 400,
      error: "Walang laman ang napiling larawan.",
    };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      status: 400,
      error:
        "Masyadong malaki ang larawan (maximum 5 MB). Pumili ng mas maliit na photo.",
    };
  }

  let body: Uint8Array;
  try {
    const buffer = await file.arrayBuffer();
    body = new Uint8Array(buffer);
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Hindi mabasa ang napiling larawan.",
    };
  }

  if (body.byteLength <= 0) {
    return {
      ok: false,
      status: 400,
      error: "Walang laman ang napiling larawan.",
    };
  }

  if (body.byteLength > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      status: 400,
      error:
        "Masyadong malaki ang larawan (maximum 5 MB). Pumili ng mas maliit na photo.",
    };
  }

  const contentType = normalizedMime as AllowedImageMimeType;
  if (!hasValidImageMagicBytes(body, contentType)) {
    return {
      ok: false,
      status: 400,
      error:
        "Hindi wasto o hindi tugma ang nilalaman ng larawan (JPG, PNG, o WebP lamang).",
    };
  }

  return {
    ok: true,
    contentType,
    extension: IMAGE_MIME_TO_EXTENSION[contentType],
    body,
  };
}
