import { NextResponse } from "next/server";
import {
  archiveAdminProductService,
  createDefaultAdminCatalogDeps,
  hasSupabaseAdminEnv,
  isSafeUuid,
  productPatchSchema,
  updateAdminProductService,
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
      { error: "Hindi mahanap ang produkto." },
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

  const parsed = productPatchSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "May hindi wastong detalye sa pag-update ng produkto.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await updateAdminProductService(
    id,
    parsed.data,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/");
  safeRevalidatePath(`/products/${result.product.slug}`, "page");
  if (result.previousSlug && result.previousSlug !== result.product.slug) {
    safeRevalidatePath(`/products/${result.previousSlug}`, "page");
  }

  return NextResponse.json({ product: result.product }, { status: 200 });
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
      { error: "Hindi mahanap ang produkto." },
      { status: 404 }
    );
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await archiveAdminProductService(
    id,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/");
  safeRevalidatePath(`/products/${result.product.slug}`, "page");

  return NextResponse.json({ product: result.product }, { status: 200 });
}
