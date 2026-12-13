import { Resend } from "resend";
import {
  FULFILLMENT_METHOD_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
  formatPhp,
} from "@/lib/domain/tagalog";
import type { Order, OrderItem, StoreSettings } from "@/types/store";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeHeaderText(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function formatSenderDisplayName(rawName: string): string {
  const cleaned = sanitizeHeaderText(rawName)
    .replace(/["\\<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return `"${cleaned || "Mollaneda Tari"}"`;
}

export function buildFallbackFromEmail(storeName?: string | null): string {
  return `${formatSenderDisplayName(storeName || "Mollaneda Tari")} <onboarding@resend.dev>`;
}

export function buildNewOrderEmailContent(
  order: Order,
  items: OrderItem[],
  settings: StoreSettings
): {
  subject: string;
  html: string;
  text: string;
  adminOrderUrl: string;
} {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000"
  ).replace(/\/+$/, "");
  const adminOrderUrl = `${baseUrl}/admin/orders/${encodeURIComponent(order.id)}`;

  const paymentSummary =
    order.payment_mode === "for_quote_pending"
      ? "Pa-quote pa"
      : PAYMENT_MODE_LABELS[order.payment_mode];

  const subject = `[Bagong Order] ${sanitizeHeaderText(order.order_code)} — ${sanitizeHeaderText(order.buyer_name)} (${sanitizeHeaderText(paymentSummary)})`;

  const fulfillmentLabel = FULFILLMENT_METHOD_LABELS[order.fulfillment_method];
  const paymentModeLabel = PAYMENT_MODE_LABELS[order.payment_mode];
  const paymentStatusLabel = PAYMENT_STATUS_LABELS[order.payment_status];

  const receiptStatusText = order.receipt_image_path
    ? "May na-upload na QR receipt photo (tingnan sa Admin)"
    : "Walang na-upload na QR receipt photo";

  const itemLinesText = items
    .map((item, index) => {
      const priceText =
        item.is_for_quote || item.unit_price_snapshot === null
          ? "Pa-quote pa"
          : `${formatPhp(item.unit_price_snapshot)} bawat piraso (${formatPhp(
              item.unit_price_snapshot * item.quantity
            )})`;
      const parts = [`${index + 1}. ${item.quantity} × ${item.title_snapshot} — ${priceText}`];
      if (item.custom_specs_json) {
        const s = item.custom_specs_json;
        parts.push(
          `   Specs: Kurba=${s.curve}, Haba=${s.length}, Bakal=${s.steel}, Ring=${s.ring}, Finish=${s.finish}`
        );
        if (s.notes) {
          parts.push(`   Note: ${s.notes}`);
        }
      }
      if (item.reference_image_path) {
        parts.push("   Sample Photo: May kalakip na sample photo (tingnan sa Admin)");
      }
      return parts.join("\n");
    })
    .join("\n");

  const itemRowsHtml = items
    .map((item) => {
      const priceText =
        item.is_for_quote || item.unit_price_snapshot === null
          ? "Pa-quote pa"
          : `${formatPhp(item.unit_price_snapshot)} × ${item.quantity} = ${formatPhp(
              item.unit_price_snapshot * item.quantity
            )}`;
      const specsHtml = item.custom_specs_json
        ? `<div style="margin-top:4px;font-size:13px;color:#44403C;">
            Kurba: ${escapeHtml(item.custom_specs_json.curve)} |
            Haba: ${escapeHtml(item.custom_specs_json.length)} |
            Bakal: ${escapeHtml(item.custom_specs_json.steel)} |
            Ring: ${escapeHtml(item.custom_specs_json.ring)} |
            Finish: ${escapeHtml(item.custom_specs_json.finish)}
            ${
              item.custom_specs_json.notes
                ? `<br/>Note: ${escapeHtml(item.custom_specs_json.notes)}`
                : ""
            }
          </div>`
        : "";
      const refHtml = item.reference_image_path
        ? `<div style="margin-top:4px;font-size:13px;color:#A16207;">May kalakip na sample photo (buksan sa Admin).</div>`
        : "";

      return `<li style="margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #E7E5E4;">
        <strong>${item.quantity} × ${escapeHtml(item.title_snapshot)}</strong>
        <div style="font-size:14px;color:#1C1917;">${escapeHtml(priceText)}</div>
        ${specsHtml}
        ${refHtml}
      </li>`;
    })
    .join("");

  const fulfillmentDetailLabel =
    order.fulfillment_method === "cod" ? "Delivery Address" : "LBC Branch (COP)";
  const fulfillmentDetailValue =
    order.fulfillment_method === "cod"
      ? order.delivery_address || "-"
      : order.pickup_note || "Walang nilagay na LBC Branch";

  const text = [
    `Bagong Order sa ${settings.store_name || "Mollaneda Tari"}`,
    `Order Code: ${order.order_code}`,
    "",
    "DETALYE NG BUYER",
    `Pangalan: ${order.buyer_name}`,
    `Mobile Number: ${order.buyer_phone}`,
    `Messenger: ${order.buyer_messenger || "Hindi nilagay"}`,
    `Paraan: ${fulfillmentLabel}`,
    `${fulfillmentDetailLabel}: ${fulfillmentDetailValue}`,
    "",
    "MGA ITEM",
    itemLinesText,
    "",
    "BAYAD AT KABUUAN",
    `Payment Mode: ${paymentModeLabel}`,
    `Payment Status: ${paymentStatusLabel}`,
    `Items Subtotal: ${formatPhp(order.items_subtotal)}`,
    ...(order.deposit_required !== null
      ? [`Downpayment (QR): ${formatPhp(order.deposit_required)}`]
      : []),
    `Natitirang Balanse: ${formatPhp(order.balance_due)}`,
    `QR Label: ${order.qr_code_label || "-"}`,
    `Reference Number: ${order.payment_reference || "Walang nilagay"}`,
    `Receipt Photo: ${receiptStatusText}`,
    "",
    `Buksan sa Admin: ${adminOrderUrl}`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="tl">
<body style="margin:0;padding:16px;background-color:#FAFAF9;color:#0C0A09;font-family:Arial,Helvetica,sans-serif;line-height:1.5;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #D6D3D1;border-radius:12px;padding:20px;">
    <p style="margin:0 0 6px;font-size:13px;font-weight:bold;color:#A16207;text-transform:uppercase;">
      ${escapeHtml(settings.store_name || "Mollaneda Tari")}
    </p>
    <h1 style="margin:0 0 16px;font-size:22px;color:#0C0A09;">
      Bagong Order: ${escapeHtml(order.order_code)}
    </h1>

    <div style="margin-bottom:16px;padding:14px;background:#F5F5F4;border-radius:8px;">
      <h2 style="margin:0 0 8px;font-size:16px;">Detalye ng Buyer</h2>
      <p style="margin:4px 0;"><strong>Pangalan:</strong> ${escapeHtml(order.buyer_name)}</p>
      <p style="margin:4px 0;"><strong>Mobile:</strong> ${escapeHtml(order.buyer_phone)}</p>
      <p style="margin:4px 0;"><strong>Messenger:</strong> ${escapeHtml(
        order.buyer_messenger || "Hindi nilagay"
      )}</p>
      <p style="margin:4px 0;"><strong>Paraan:</strong> ${escapeHtml(fulfillmentLabel)}</p>
      <p style="margin:4px 0;"><strong>${escapeHtml(
        fulfillmentDetailLabel
      )}:</strong> ${escapeHtml(fulfillmentDetailValue)}</p>
    </div>

    <div style="margin-bottom:16px;">
      <h2 style="margin:0 0 8px;font-size:16px;">Mga Item</h2>
      <ul style="margin:0;padding-left:18px;list-style:disc;">
        ${itemRowsHtml}
      </ul>
    </div>

    <div style="margin-bottom:20px;padding:14px;background:#F5F5F4;border-radius:8px;">
      <h2 style="margin:0 0 8px;font-size:16px;">Bayad at Kabuuan</h2>
      <p style="margin:4px 0;"><strong>Payment Mode:</strong> ${escapeHtml(paymentModeLabel)}</p>
      <p style="margin:4px 0;"><strong>Payment Status:</strong> ${escapeHtml(paymentStatusLabel)}</p>
      <p style="margin:4px 0;"><strong>Items Subtotal:</strong> ${escapeHtml(
        formatPhp(order.items_subtotal)
      )}</p>
      ${
        order.deposit_required !== null
          ? `<p style="margin:4px 0;"><strong>Downpayment (QR):</strong> ${escapeHtml(
              formatPhp(order.deposit_required)
            )}</p>`
          : ""
      }
      <p style="margin:4px 0;"><strong>Natitirang Balanse:</strong> ${escapeHtml(
        formatPhp(order.balance_due)
      )}</p>
      <p style="margin:4px 0;"><strong>QR Account:</strong> ${escapeHtml(
        order.qr_code_label || "-"
      )}</p>
      <p style="margin:4px 0;"><strong>Reference Number:</strong> ${escapeHtml(
        order.payment_reference || "Walang nilagay"
      )}</p>
      <p style="margin:4px 0;"><strong>Receipt Photo:</strong> ${escapeHtml(receiptStatusText)}</p>
    </div>

    <a href="${escapeHtml(adminOrderUrl)}" style="display:inline-block;padding:12px 20px;background:#1C1917;color:#FFFFFF;text-decoration:none;font-weight:bold;border-radius:8px;">
      Buksan ang Order sa Admin
    </a>
  </div>
</body>
</html>`;

  return { subject, html, text, adminOrderUrl };
}

export async function sendNewOrderEmail(
  order: Order,
  items: OrderItem[],
  settings: StoreSettings
): Promise<{ sent: boolean; error?: string }> {
  try {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      console.warn("RESEND_API_KEY is missing; skipping new order email alert.");
      return { sent: false, error: "RESEND_API_KEY is not configured." };
    }

    const toEmail =
      settings.owner_alert_email?.trim() || process.env.OWNER_ALERT_EMAIL?.trim();
    if (!toEmail) {
      console.warn("Owner alert email is missing; skipping new order email alert.");
      return { sent: false, error: "Owner alert email is not configured." };
    }

    const fromEmail =
      process.env.ALERT_FROM_EMAIL?.trim() ||
      buildFallbackFromEmail(settings.store_name);

    const { subject, html, text } = buildNewOrderEmailContent(
      order,
      items,
      settings
    );

    const resend = new Resend(apiKey);
    const response = await resend.emails.send({
      from: fromEmail,
      to: toEmail,
      subject,
      html,
      text,
    });

    if (response.error) {
      console.warn("Resend failed to send order alert:", response.error);
      return { sent: false, error: response.error.message };
    }

    return { sent: true };
  } catch (error) {
    console.warn("Unexpected error while sending new order email:", error);
    return {
      sent: false,
      error: error instanceof Error ? error.message : "Unknown email error",
    };
  }
}
