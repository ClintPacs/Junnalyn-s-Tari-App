import { randomUUID } from "node:crypto";
import type { AllowedImageMimeType } from "@/lib/domain/validation";
import {
  validateImageUpload,
  type ImageUploadLike,
} from "@/lib/media/validate-image-upload";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export type OrderUploadKind = "receipt" | "reference";

export type UploadOrderFileLike = ImageUploadLike;

export interface UploadOrderFileInput {
  kind: string | null | undefined;
  file: UploadOrderFileLike | null | undefined;
}

export interface UploadOrderFileDeps {
  uploadToStorage: (input: {
    bucket: "order-uploads";
    path: string;
    body: Uint8Array;
    contentType: AllowedImageMimeType;
  }) => Promise<{ error?: string | null }>;
  now?: () => Date;
  generateId?: () => string;
}

export type UploadOrderFileResult =
  | { ok: true; status: 200; path: string }
  | { ok: false; status: 400 | 500; error: string };

function formatYearMonth(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export async function uploadOrderFileService(
  input: UploadOrderFileInput,
  deps: UploadOrderFileDeps
): Promise<UploadOrderFileResult> {
  if (input.kind !== "receipt" && input.kind !== "reference") {
    return {
      ok: false,
      status: 400,
      error: "Hindi wasto ang uri ng file upload.",
    };
  }

  const validated = await validateImageUpload(input.file);
  if (!validated.ok) {
    return validated;
  }

  const { contentType, extension: ext, body } = validated;
  const folder = input.kind === "receipt" ? "receipts" : "references";
  const yearMonth = formatYearMonth(deps.now?.() ?? new Date());
  const rawId = deps.generateId?.() ?? randomUUID();
  const safeId = rawId.replace(/[^a-zA-Z0-9-]/g, "");
  const storagePath = `${folder}/${yearMonth}/${safeId || randomUUID()}.${ext}`;

  let uploadResult: { error?: string | null };
  try {
    uploadResult = await deps.uploadToStorage({
      bucket: "order-uploads",
      path: storagePath,
      body,
      contentType,
    });
  } catch (error) {
    console.error("Failed to upload order file to Supabase Storage:", error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-upload ang larawan sa server. Pakisubukan muli.",
    };
  }

  if (uploadResult.error) {
    console.error("Failed to upload order file to Supabase Storage:", uploadResult.error);
    return {
      ok: false,
      status: 500,
      error: "Hindi na-upload ang larawan sa server. Pakisubukan muli.",
    };
  }

  return {
    ok: true,
    status: 200,
    path: storagePath,
  };
}

export function createSupabaseUploadDeps(): UploadOrderFileDeps {
  return {
    uploadToStorage: async ({ bucket, path, body, contentType }) => {
      const supabase = createAdminSupabaseClient();
      const { error } = await supabase.storage.from(bucket).upload(path, body, {
        contentType,
        upsert: false,
      });
      return { error: error?.message ?? null };
    },
  };
}
