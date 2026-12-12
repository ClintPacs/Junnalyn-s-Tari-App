import { NextResponse } from "next/server";
import {
  createAdminProductService,
  createDefaultAdminCatalogDeps,
  hasSupabaseAdminEnv,
  listAdminProductsService,
} from "@/lib/admin/catalog";
import { missingAdminEnvResponse, safeRevalidatePath } from "@/lib/admin/http";
import { requireAdminSession } from "@/lib/auth/admin";
import { productMutationSchema } from "@/lib/domain/validation";

export async function GET(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const { searchParams } = new URL(request.url);
  const includeArchived = searchParams.get("includeArchived") === "true";

  try {
    const products = await listAdminProductsService(
      createDefaultAdminCatalogDeps(),
      includeArchived
    );
    return NextResponse.json({ products }, { status: 200 });
  } catch (error) {
    console.error("Failed to list admin products:", error);
    return NextResponse.json(
      { error: "Hindi makuha ang listahan ng mga produkto. Pakisubukan muli." },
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
      { error: "Hindi wasto ang format ng ipinadalang produkto." },
      { status: 400 }
    );
  }

  const parsed = productMutationSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "May kulang o hindi wastong detalye ng produkto.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await createAdminProductService(
    parsed.data,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/");
  safeRevalidatePath(`/products/${result.product.slug}`, "page");

  return NextResponse.json({ product: result.product }, { status: 201 });
}
