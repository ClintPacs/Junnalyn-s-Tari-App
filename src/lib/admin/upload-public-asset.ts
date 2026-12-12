import { randomUUID } from "node:crypto";
import { getPublicAssetUrl } from "@/lib/data/catalog-utils";
import type { AllowedImageMimeType } from "@/lib/domain/validation";
import {
  validateImageUpload,
  type ImageUploadLike,
} from "@/lib/media/validate-image-upload";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const PUBLIC_ASSET_FOLDERS = ["products", "qr", "brand"] as const;

export type PublicAssetFolder = (typeof PUBLIC_ASSET_FOLDERS)[number];

export type UploadPublicAssetLike = ImageUploadLike;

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

export interface PreparedPublicAssetUpload {
  folder: PublicAssetFolder;
  contentType: AllowedImageMimeType;
  extension: "jpg" | "png" | "webp";
  body: Uint8Array;
}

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

export async function preparePublicAssetUpload(
  input: UploadPublicAssetInput
): Promise<
  | { ok: true; data: PreparedPublicAssetUpload }
  | { ok: false; status: 400; error: string }
> {
  if (!isAllowedFolder(input.folder)) {
    return {
      ok: false,
      status: 400,
      error:
        "Hindi wasto ang folder ng pag-upload. Puwede lang ang products, qr, o brand.",
    };
  }

  const validated = await validateImageUpload(input.file);
  if (!validated.ok) {
    return validated;
  }

  return {
    ok: true,
    data: {
      folder: input.folder,
      contentType: validated.contentType,
      extension: validated.extension,
      body: validated.body,
    },
  };
}

export async function uploadPreparedPublicAsset(
  prepared: PreparedPublicAssetUpload,
  deps: UploadPublicAssetDeps
): Promise<UploadPublicAssetResult> {
  const yearMonth = formatYearMonth(deps.now?.() ?? new Date());
  const rawId = deps.generateId?.() ?? randomUUID();
  const safeId = rawId.replace(/[^a-zA-Z0-9-]/g, "");
  const storagePath = `${prepared.folder}/${yearMonth}/${safeId || randomUUID()}.${prepared.extension}`;

  let uploadResult: { error?: string | null };
  try {
    uploadResult = await deps.uploadToStorage({
      bucket: "public-assets",
      path: storagePath,
      body: prepared.body,
      contentType: prepared.contentType,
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

/**
 * Validates admin public-asset uploads (products, qr, brand) strictly by MIME type,
 * finite file size, actual byte length, and magic bytes, deriving the storage extension from MIME only.
 */
export async function uploadPublicAssetService(
  input: UploadPublicAssetInput,
  deps: UploadPublicAssetDeps
): Promise<UploadPublicAssetResult> {
  const prepared = await preparePublicAssetUpload(input);
  if (!prepared.ok) {
    return prepared;
  }
  return uploadPreparedPublicAsset(prepared.data, deps);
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
