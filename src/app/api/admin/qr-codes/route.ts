import { NextResponse } from "next/server";
import {
  createAdminQrCodeService,
  createDefaultAdminCatalogDeps,
  hasSupabaseAdminEnv,
  paymentQrMutationSchema,
} from "@/lib/admin/catalog";
import { missingAdminEnvResponse, safeRevalidatePath } from "@/lib/admin/http";
import { requireAdminSession } from "@/lib/auth/admin";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  try {
    const qrCodes = await createDefaultAdminCatalogDeps().listQrCodes();
    return NextResponse.json({ qrCodes }, { status: 200 });
  } catch (error) {
    console.error("Failed to list payment QR codes:", error);
    return NextResponse.json(
      { error: "Hindi makuha ang listahan ng mga QR code. Pakisubukan muli." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Hindi wasto ang format ng ipinadalang QR code." },
      { status: 400 }
    );
  }

  const parsed = paymentQrMutationSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "May kulang o hindi wastong detalye ng QR code.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await createAdminQrCodeService(
    parsed.data,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/checkout");
  safeRevalidatePath("/admin/settings");

  return NextResponse.json({ qrCode: result.qrCode }, { status: 201 });
}
