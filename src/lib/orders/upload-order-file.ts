import { randomUUID } from "node:crypto";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageMimeType,
} from "@/lib/domain/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export type OrderUploadKind = "receipt" | "reference";

export interface UploadOrderFileLike {
  name: string;
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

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
