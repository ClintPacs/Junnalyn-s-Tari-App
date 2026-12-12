import { NextResponse } from "next/server";
import {
  createDefaultAdminOrdersDeps,
  getAdminOrderDetailService,
  hasSupabaseAdminEnv,
  updateAdminOrderService,
} from "@/lib/admin/orders";
import { requireAdminSession } from "@/lib/auth/admin";
import { adminOrderUpdateSchema } from "@/lib/domain/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!hasSupabaseAdminEnv()) {
    return NextResponse.json(
      { error: "Hindi pa naka-configure ang Supabase service role sa server." },
      { status: 503 }
    );
  }

  const { id } = await context.params;

  try {
    const detail = await getAdminOrderDetailService(
      id,
      createDefaultAdminOrdersDeps()
    );
    if (!detail) {
      return NextResponse.json(
        { error: "Hindi mahanap ang order." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        order: detail.order,
        items: detail.items,
        receiptSignedUrl: detail.receiptSignedUrl,
        itemReferenceSignedUrls: detail.itemReferenceSignedUrls,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to fetch admin order detail:", error);
    return NextResponse.json(
      { error: "Hindi mabasa ang detalye ng order. Pakisubukan muli." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const parsed = adminOrderUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ??
      "May hindi wastong detalye sa pag-update ng order.";
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  if (!hasSupabaseAdminEnv()) {
    return NextResponse.json(
      { error: "Hindi pa naka-configure ang Supabase service role sa server." },
      { status: 503 }
    );
  }

  const { id } = await context.params;

  const result = await updateAdminOrderService(
    id,
    parsed.data,
    createDefaultAdminOrdersDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    {
      order: result.order,
      items: result.items,
    },
    { status: 200 }
  );
}
