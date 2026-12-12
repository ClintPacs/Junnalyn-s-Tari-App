import { NextResponse } from "next/server";
import {
  createDefaultAdminCatalogDeps,
  hasSupabaseAdminEnv,
  storeSettingsMutationSchema,
  updateAdminStoreSettingsService,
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
    const settings = await createDefaultAdminCatalogDeps().getStoreSettings();
    return NextResponse.json({ settings }, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch admin store settings:", error);
    return NextResponse.json(
      { error: "Hindi makuha ang settings ng tindahan. Pakisubukan muli." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Hindi wasto ang format ng ipinadalang settings." },
      { status: 400 }
    );
  }

  const parsed = storeSettingsMutationSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "May hindi wastong detalye sa settings ng tindahan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await updateAdminStoreSettingsService(
    parsed.data,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/", "layout");
  safeRevalidatePath("/");
  safeRevalidatePath("/custom-tari");
  safeRevalidatePath("/checkout");
  safeRevalidatePath("/track");
  safeRevalidatePath("/admin/settings");

  return NextResponse.json({ settings: result.settings }, { status: 200 });
}
