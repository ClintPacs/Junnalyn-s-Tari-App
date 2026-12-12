import { randomUUID } from "node:crypto";
import { getPublicAssetUrl } from "@/lib/data/catalog-utils";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageMimeType,
} from "@/lib/domain/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const PUBLIC_ASSET_FOLDERS = ["products", "qr", "brand"] as const;

export type PublicAssetFolder = (typeof PUBLIC_ASSET_FOLDERS)[number];

export interface UploadPublicAssetLike {
  name: string;
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

export interface UploadPublicAssetInput {
  folder: string | null | undefined;
  file: UploadPublicAssetLike | null | undefined;
}

export interface UploadPublicAssetDeps {
  uploadToStorage: (input: {
    bucket: "public-assets";
    path: string;
    body: Uint8Array;
    contentType: AllowedImageMimeType;
  }) => Promise<{ error?: string | null }>;
  getPublicUrl?: (path: string) => string;
  now?: () => Date;
  generateId?: () => string;
}

export type UploadPublicAssetResult =
  | { ok: true; status: 200; path: string; publicUrl: string }
  | { ok: false; status: 400 | 500; error: string };

const MIME_TO_EXTENSION: Record<AllowedImageMimeType, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function formatYearMonth(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function isAllowedFolder(value: string | null | undefined): value is PublicAssetFolder {
  return (
    typeof value === "string" &&
    PUBLIC_ASSET_FOLDERS.includes(value as PublicAssetFolder)
  );
}

/**
 * Validates admin public-asset uploads (products, qr, brand) strictly by MIME type,
 * file size, and actual byte length, deriving the storage extension from MIME only.
 */
export async function uploadPublicAssetService(
  input: UploadPublicAssetInput,
  deps: UploadPublicAssetDeps
): Promise<UploadPublicAssetResult> {
  if (!isAllowedFolder(input.folder)) {
    return {
      ok: false,
      status: 400,
      error:
        "Hindi wasto ang folder ng pag-upload. Puwede lang ang products, qr, o brand.",
    };
  }

  const file = input.file;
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

  if (typeof file.size !== "number" || file.size <= 0) {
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
  const ext = MIME_TO_EXTENSION[contentType];
  const yearMonth = formatYearMonth(deps.now?.() ?? new Date());
  const rawId = deps.generateId?.() ?? randomUUID();
  const safeId = rawId.replace(/[^a-zA-Z0-9-]/g, "");
  const storagePath = `${input.folder}/${yearMonth}/${safeId || randomUUID()}.${ext}`;

  let uploadResult: { error?: string | null };
  try {
    uploadResult = await deps.uploadToStorage({
      bucket: "public-assets",
      path: storagePath,
      body,
      contentType,
    });
  } catch (error) {
    console.error("Failed to upload public asset to Supabase Storage:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-upload ang larawan sa server. Pakisubukan muli.",
    };
  }

  if (uploadResult.error) {
    console.error(
      "Failed to upload public asset to Supabase Storage:",
      uploadResult.error
    );
    return {
      ok: false,
      status: 500,
      error: "Hindi na-upload ang larawan sa server. Pakisubukan muli.",
    };
  }

  const publicUrl =
    deps.getPublicUrl?.(storagePath) || getPublicAssetUrl(storagePath);

  return {
    ok: true,
    status: 200,
    path: storagePath,
    publicUrl,
  };
}

export function createSupabasePublicAssetUploadDeps(): UploadPublicAssetDeps {
  return {
    uploadToStorage: async ({ bucket, path, body, contentType }) => {
      const supabase = createAdminSupabaseClient();
      const { error } = await supabase.storage.from(bucket).upload(path, body, {
        contentType,
        upsert: false,
      });
      return { error: error?.message ?? null };
    },
    getPublicUrl: (path) => {
      try {
        const supabase = createAdminSupabaseClient();
        const { data } = supabase.storage.from("public-assets").getPublicUrl(path);
        return data.publicUrl || getPublicAssetUrl(path);
      } catch {
        return getPublicAssetUrl(path);
      }
    },
  };
}
