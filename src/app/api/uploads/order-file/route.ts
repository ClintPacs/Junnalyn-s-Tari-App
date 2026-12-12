import { NextResponse } from "next/server";
import {
  createSupabaseUploadDeps,
  uploadOrderFileService,
  type UploadOrderFileLike,
} from "@/lib/orders/upload-order-file";

function isFileLike(value: FormDataEntryValue | null): value is File {
  return (
    value !== null &&
    typeof value === "object" &&
    "arrayBuffer" in value &&
    typeof (value as Blob).arrayBuffer === "function"
  );
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Hindi wasto ang format ng pag-upload." },
      { status: 400 }
    );
  }

  const rawKind = formData.get("kind");
  const rawFile = formData.get("file");

  const fileLike: UploadOrderFileLike | null = isFileLike(rawFile)
    ? {
        name: rawFile.name || "upload",
        type: rawFile.type || "",
        size: rawFile.size,
        arrayBuffer: () => rawFile.arrayBuffer(),
      }
    : null;

  const result = await uploadOrderFileService(
    {
      kind: typeof rawKind === "string" ? rawKind : null,
      file: fileLike,
    },
    createSupabaseUploadDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ path: result.path }, { status: result.status });
}
