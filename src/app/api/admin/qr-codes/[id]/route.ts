import { NextResponse } from "next/server";
import {
  createDefaultAdminCatalogDeps,
  deleteAdminQrCodeService,
  hasSupabaseAdminEnv,
  isSafeUuid,
  paymentQrPatchSchema,
  updateAdminQrCodeService,
} from "@/lib/admin/catalog";
import { missingAdminEnvResponse, safeRevalidatePath } from "@/lib/admin/http";
import { requireAdminSession } from "@/lib/auth/admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!isSafeUuid(id)) {
    return NextResponse.json(
      { error: "Hindi mahanap ang QR code." },
      { status: 404 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Hindi wasto ang format ng ipinadalang update." },
      { status: 400 }
    );
  }

  const parsed = paymentQrPatchSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "May hindi wastong detalye sa pag-update ng QR code.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await updateAdminQrCodeService(
    id,
    parsed.data,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/checkout");
  safeRevalidatePath("/admin/settings");

  return NextResponse.json({ qrCode: result.qrCode }, { status: 200 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!isSafeUuid(id)) {
    return NextResponse.json(
      { error: "Hindi mahanap ang QR code." },
      { status: 404 }
    );
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await deleteAdminQrCodeService(
    id,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/checkout");
  safeRevalidatePath("/admin/settings");

  return NextResponse.json({ deletedId: result.deletedId }, { status: 200 });
}
