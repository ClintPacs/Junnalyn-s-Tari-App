import { NextResponse } from "next/server";
import {
  createAdminCustomTariOptionService,
  createDefaultAdminCatalogDeps,
  customTariOptionMutationSchema,
  customTariOptionPatchSchema,
  customTariSettingsSchema,
  deleteAdminCustomTariOptionService,
  getAdminCustomTariConfigService,
  hasSupabaseAdminEnv,
  isSafeUuid,
  updateAdminCustomTariOptionService,
  updateAdminCustomTariSettingsService,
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
    const config = await getAdminCustomTariConfigService(
      createDefaultAdminCatalogDeps()
    );
    return NextResponse.json(config, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch admin custom tari config:", error);
    return NextResponse.json(
      { error: "Hindi makuha ang Custom Tari settings. Pakisubukan muli." },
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
      { error: "Hindi wasto ang format ng ipinadalang update." },
      { status: 400 }
    );
  }

  const record =
    body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : null;

  if (
    record &&
    (record.action === "update_option" || typeof record.optionId === "string")
  ) {
    const optionId =
      typeof record.optionId === "string"
        ? record.optionId
        : typeof record.id === "string"
          ? record.id
          : "";

    if (!isSafeUuid(optionId)) {
      return NextResponse.json(
        { error: "Hindi mahanap ang custom tari option." },
        { status: 404 }
      );
    }

    const parsedOption = customTariOptionPatchSchema.safeParse({
      label: record.label,
      price_delta: record.price_delta,
      is_active: record.is_active,
      sort_order: record.sort_order,
    });

    if (
      !parsedOption.success ||
      !Object.values(parsedOption.data).some((v) => v !== undefined)
    ) {
      const message = !parsedOption.success
        ? (parsedOption.error.issues[0]?.message ??
          "May hindi wastong detalye sa pag-update ng opsyon.")
        : "Walang pagbabagong ipinadala para sa opsyon.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    if (!hasSupabaseAdminEnv()) {
      return missingAdminEnvResponse();
    }

    const result = await updateAdminCustomTariOptionService(
      optionId,
      parsedOption.data,
      createDefaultAdminCatalogDeps()
    );

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    safeRevalidatePath("/custom-tari");
    return NextResponse.json({ option: result.option }, { status: 200 });
  }

  const parsedSettings = customTariSettingsSchema.safeParse(body);
  if (!parsedSettings.success) {
    const message =
      parsedSettings.error.issues[0]?.message ??
      "May hindi wastong detalye sa Custom Tari settings.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await updateAdminCustomTariSettingsService(
    parsedSettings.data,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/", "layout");
  safeRevalidatePath("/custom-tari");
  safeRevalidatePath("/checkout");

  return NextResponse.json({ settings: result.settings }, { status: 200 });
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
      { error: "Hindi wasto ang format ng bagong opsyon." },
      { status: 400 }
    );
  }

  const parsed = customTariOptionMutationSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "May kulang o hindi wastong detalye ng opsyon.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await createAdminCustomTariOptionService(
    parsed.data,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/custom-tari");
  return NextResponse.json({ option: result.option }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  let optionId = searchParams.get("id")?.trim() ?? "";

  if (!optionId) {
    try {
      const body = (await request.json()) as { id?: unknown };
      if (typeof body?.id === "string") {
        optionId = body.id.trim();
      }
    } catch {
      optionId = "";
    }
  }

  if (!isSafeUuid(optionId)) {
    return NextResponse.json(
      { error: "Hindi mahanap ang custom tari option." },
      { status: 404 }
    );
  }

  if (!hasSupabaseAdminEnv()) {
    return missingAdminEnvResponse();
  }

  const result = await deleteAdminCustomTariOptionService(
    optionId,
    createDefaultAdminCatalogDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  safeRevalidatePath("/custom-tari");
  return NextResponse.json({ deletedId: result.deletedId }, { status: 200 });
}
