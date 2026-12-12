import { NextResponse } from "next/server";
import { trackOrderPayloadSchema } from "@/lib/domain/validation";
import {
  createDefaultTrackOrderDeps,
  extractTrackRateLimitKey,
  lookupTrackedOrder,
} from "@/lib/orders/track-order";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Hindi wasto ang format ng ipinadalang request." },
      { status: 400 }
    );
  }

  const parsed = trackOrderPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ??
      "Ilagay ang tamang Order Code at huling 4 na numero ng iyong mobile.";
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const rateLimitKey = extractTrackRateLimitKey(request);
  const result = await lookupTrackedOrder(
    {
      orderCode: parsed.data.orderCode,
      last4: parsed.data.last4,
      rateLimitKey,
    },
    createDefaultTrackOrderDeps()
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.data, { status: 200 });
}
