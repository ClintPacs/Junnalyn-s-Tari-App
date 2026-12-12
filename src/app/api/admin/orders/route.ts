import { NextResponse } from "next/server";
import {
  createDefaultAdminOrdersDeps,
  hasSupabaseAdminEnv,
  listAdminOrdersService,
  parseAdminOrderFilter,
} from "@/lib/admin/orders";
import { requireAdminSession } from "@/lib/auth/admin";

export async function GET(request: Request) {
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

  const { searchParams } = new URL(request.url);
  const filter = parseAdminOrderFilter(
    searchParams.get("filter"),
    searchParams.get("status")
  );

  try {
    const orders = await listAdminOrdersService(
      filter,
      createDefaultAdminOrdersDeps()
    );
    return NextResponse.json({ orders, filter }, { status: 200 });
  } catch (error) {
    console.error("Failed to list admin orders:", error);
    return NextResponse.json(
      { error: "Hindi makuha ang listahan ng mga order. Pakisubukan muli." },
      { status: 500 }
    );
  }
}
