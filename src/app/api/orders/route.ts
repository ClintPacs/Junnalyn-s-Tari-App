import { NextResponse } from "next/server";
import { createOrderPayloadSchema } from "@/lib/domain/validation";
import {
  createDefaultOrderDeps,
  createOrderService,
} from "@/lib/orders/create-order";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Hindi wasto ang format ng ipinadalang order." },
      { status: 400 }
    );
  }

  const parsed = createOrderPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ??
      "May kulang o mali sa mga detalyeng inilagay.";
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const result = await createOrderService(
    parsed.data,
    createDefaultOrderDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    {
      orderCode: result.order.order_code,
      order: result.order,
      items: result.items,
    },
    { status: 201 }
  );
}
