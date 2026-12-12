import { NextResponse } from "next/server";
import { hasSupabaseAdminEnv } from "@/lib/admin/catalog";
import { missingAdminEnvResponse } from "@/lib/admin/http";
import {
  createSupabasePublicAssetUploadDeps,
  preparePublicAssetUpload,
  uploadPreparedPublicAsset,
  type UploadPublicAssetLike,
} from "@/lib/admin/upload-public-asset";
import { requireAdminSession } from "@/lib/auth/admin";

function isFileLike(value: FormDataEntryValue | null): value is File {
  return (
    value !== null &&
    typeof value === "object" &&
    "arrayBuffer" in value &&
    typeof (value as Blob).arrayBuffer === "function"
  );
}

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Hindi wasto ang format ng pag-upload." },
      { status: 400 }
    );
  }

  const rawFolder = formData.get("folder");
  const rawFile = formData.get("file");

  const fileLike: UploadPublicAssetLike | null = isFileLike(rawFile)
    ? {
        name: rawFile.name || "upload",
        type: rawFile.type || "",
        size: rawFile.size,
        arrayBuffer: () => rawFile.arrayBuffer(),
      }
    : null;

  const prepared = await preparePublicAssetUpload({
    folder: typeof rawFolder === "string" ? rawFolder : null,
    file: fileLike,
  });

  if (!prepared.ok) {
    return NextResponse.json(
      { error: prepared.error },
      { status: prepared.status }
    );
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await uploadPreparedPublicAsset(
    prepared.data,
    createSupabasePublicAssetUploadDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    {
      path: result.path,
      publicUrl: result.publicUrl,
    },
    { status: 200 }
  );
}
