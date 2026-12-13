import QRCode from "qrcode";
import type { OrderConfirmationContactSnapshot } from "@/components/order/confirmation-snapshot";
import {
  DEFAULT_STORE_LOGO_PATH,
  DEMO_STORE_SETTINGS,
  FIXED_CUSTOM_TARI_FINISH,
  getPublicAssetUrl,
} from "@/lib/data/catalog-utils";
import { formatPhPhoneDisplay, normalizePhPhone } from "@/lib/domain/phone";
import {
  FULFILLMENT_METHOD_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
  formatPhp,
} from "@/lib/domain/tagalog";
import type { Order, OrderItem } from "@/types/store";

export const RECEIPT_CANVAS_WIDTH = 800;

export interface ReceiptStoreInfo
  extends Partial<OrderConfirmationContactSnapshot> {
  store_name?: string;
  logo_path?: string | null;
  messenger_url?: string;
  sms_number?: string;
  sms_number_secondary?: string;
}

export interface ReceiptGeneratorInput {
  order: Order;
  items: OrderItem[];
  storeSettings?: ReceiptStoreInfo;
  origin?: string;
}

export interface ReceiptItemSummary {
  titleLine: string;
  specLines: string[];
  priceText: string;
}

export interface ReceiptSummaryData {
  storeName: string;
  logoUrl: string;
  orderCode: string;
  createdAtLabel: string;
  buyerName: string;
  fulfillmentLabel: string;
  destinationLabel: string;
  destinationValue: string;
  paymentModeLabel: string;
  paymentStatusLabel: string;
  paymentReference: string | null;
  items: ReceiptItemSummary[];
  subtotalValue: string;
  lbcFeeValue: string;
  depositValue: string | null;
  totalValue: string;
  balanceValue: string;
  trackingUrl: string;
  phonesDisplay: string;
  facebookUrl: string;
  facebookDisplay: string;
}

function formatReceiptDate(isoString: string): string {
  if (!isoString) {
    return "-";
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

function formatFacebookDisplay(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return "fb.com/lyn.mollaneda.1";
  }
  return trimmed
    .replace(/^https?:\/\/(www\.)?facebook\.com\//i, "fb.com/")
    .replace(/\/+$/, "");
}

function resolvePhonesDisplay(storeSettings?: ReceiptStoreInfo): string {
  const rawPrimary =
    storeSettings?.sms_number !== undefined
      ? storeSettings.sms_number
      : DEMO_STORE_SETTINGS.sms_number;
  const rawSecondary =
    storeSettings?.sms_number_secondary !== undefined
      ? storeSettings.sms_number_secondary
      : DEMO_STORE_SETTINGS.sms_number_secondary;

  const formatted: string[] = [];
  const seenNormalized = new Set<string>();

  for (const raw of [rawPrimary, rawSecondary]) {
    const trimmed = raw?.trim() ?? "";
    if (!trimmed) {
      continue;
    }
    const parsed = normalizePhPhone(trimmed);
    const key = parsed ? parsed.normalized : trimmed;
    if (seenNormalized.has(key)) {
      continue;
    }
    seenNormalized.add(key);
    formatted.push(formatPhPhoneDisplay(trimmed));
  }

  return formatted.join(" / ") || "0932 574 4332 / 0916 298 3019";
}

function resolveOrigin(explicitOrigin?: string): string {
  if (explicitOrigin && explicitOrigin.trim()) {
    return explicitOrigin.trim().replace(/\/+$/, "");
  }
  if (
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null"
  ) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return "";
}

/**
 * Builds deterministic Tagalog receipt summary lines for both Canvas rendering
 * and unit testing.
 */
export function buildReceiptSummaryData(
  input: ReceiptGeneratorInput
): ReceiptSummaryData {
  const { order, items, storeSettings } = input;
  const orderCode = order.order_code.trim().toUpperCase();
  const storeName =
    storeSettings?.store_name?.trim() || DEMO_STORE_SETTINGS.store_name;
  const logoUrl =
    getPublicAssetUrl(storeSettings?.logo_path ?? DEMO_STORE_SETTINGS.logo_path) ||
    DEFAULT_STORE_LOGO_PATH;

  const destinationLabel =
    order.fulfillment_method === "cod" ? "Delivery Address" : "LBC Branch";
  const destinationValue =
    order.fulfillment_method === "cod"
      ? order.delivery_address?.trim() || "Ilagay ang delivery address"
      : order.pickup_note?.trim() || "LBC Branch";

  const receiptItems: ReceiptItemSummary[] = items.map((item) => {
    const linePrice =
      item.is_for_quote || item.unit_price_snapshot === null
        ? "Pa-quote pa"
        : formatPhp(item.unit_price_snapshot * item.quantity);

    const specLines: string[] = [];
    if (item.custom_specs_json) {
      const s = item.custom_specs_json;
      specLines.push(`${s.curve} • ${s.length} • ${s.steel} • ${s.ring}`);
      specLines.push(`Finish: ${s.finish?.trim() || FIXED_CUSTOM_TARI_FINISH}`);
      if (s.notes?.trim()) {
        specLines.push(`Note: ${s.notes.trim()}`);
      }
    } else if (
      item.unit_price_snapshot !== null &&
      !item.is_for_quote &&
      item.quantity > 1
    ) {
      specLines.push(`${formatPhp(item.unit_price_snapshot)} bawat piraso`);
    }

    return {
      titleLine: `${item.quantity} × ${item.title_snapshot}`,
      specLines,
      priceText: linePrice,
    };
  });

  let lbcFeeValue: string;
  if (order.delivery_fee !== null) {
    lbcFeeValue = `${formatPhp(order.delivery_fee)} ${
      order.shipping_payer === "seller_paid_lbc"
        ? "(Seller nagbayad sa LBC)"
        : "(Babayaran sa LBC)"
    }`;
  } else if (order.fulfillment_method === "cop") {
    lbcFeeValue = "Hindi pa kasama (sa LBC Branch)";
  } else {
    lbcFeeValue = "Hindi pa kasama (sa LBC courier)";
  }

  const origin = resolveOrigin(input.origin);
  const trackingPath = `/track?code=${encodeURIComponent(orderCode)}`;
  const trackingUrl = origin ? `${origin}${trackingPath}` : trackingPath;

  const facebookUrl =
    storeSettings?.messenger_url?.trim() || DEMO_STORE_SETTINGS.messenger_url;

  return {
    storeName,
    logoUrl,
    orderCode,
    createdAtLabel: formatReceiptDate(order.created_at),
    buyerName: order.buyer_name.trim(),
    fulfillmentLabel: FULFILLMENT_METHOD_LABELS[order.fulfillment_method],
    destinationLabel,
    destinationValue,
    paymentModeLabel: PAYMENT_MODE_LABELS[order.payment_mode],
    paymentStatusLabel: PAYMENT_STATUS_LABELS[order.payment_status],
    paymentReference: order.payment_reference?.trim() || null,
    items: receiptItems,
    subtotalValue: formatPhp(order.items_subtotal),
    lbcFeeValue,
    depositValue:
      order.deposit_required !== null ? formatPhp(order.deposit_required) : null,
    totalValue: formatPhp(order.final_total),
    balanceValue: formatPhp(order.balance_due),
    trackingUrl,
    phonesDisplay: resolvePhonesDisplay(storeSettings),
    facebookUrl,
    facebookDisplay: formatFacebookDisplay(facebookUrl),
  };
}

function loadOptionalImage(
  src: string,
  timeoutMs = 3000
): Promise<HTMLImageElement | null> {
  if (
    typeof window === "undefined" ||
    typeof Image === "undefined" ||
    !src.trim()
  ) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (result: HTMLImageElement | null) => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timerId);
      img.onload = null;
      img.onerror = null;
      resolve(result);
    };

    const timerId = window.setTimeout(() => finish(null), timeoutMs);

    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      const hasDimensions =
        (img.naturalWidth || img.width) > 0 &&
        (img.naturalHeight || img.height) > 0;
      finish(hasDimensions ? img : null);
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function measureTextWidth(ctx: CanvasRenderingContext2D, text: string): number {
  if (typeof ctx.measureText === "function") {
    return ctx.measureText(text).width;
  }
  return text.length * 9.5;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string
): string[] {
  ctx.font = font;
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmedParagraph = paragraph.trim();
    if (!trimmedParagraph) {
      continue;
    }

    const words = trimmedParagraph.split(/\s+/);
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (measureTextWidth(ctx, candidate) <= maxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = "";
      }

      if (measureTextWidth(ctx, word) <= maxWidth) {
        currentLine = word;
      } else {
        // Hard-break ultra-long tokens such as URLs.
        let chunk = "";
        for (const ch of word) {
          const nextChunk = chunk + ch;
          if (chunk && measureTextWidth(ctx, nextChunk) > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk = nextChunk;
          }
        }
        currentLine = chunk;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [""];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fillAndStrokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fillStyle: string,
  strokeStyle?: string,
  lineWidth = 2
): void {
  drawRoundedRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawQrMatrix(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  boxSize: number
): void {
  fillAndStrokeRoundedRect(ctx, x, y, boxSize, boxSize, 12, "#FFFFFF", "#E5DDD0", 2);

  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const moduleCount = qr.modules.size;
  const padding = 14;
  const drawArea = boxSize - padding * 2;
  const cellSize = drawArea / moduleCount;

  ctx.fillStyle = "#1C1917";
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qr.modules.get(row, col)) {
        const rx = Math.floor(x + padding + col * cellSize);
        const ry = Math.floor(y + padding + row * cellSize);
        const rw = Math.ceil(x + padding + (col + 1) * cellSize) - rx;
        const rh = Math.ceil(y + padding + (row + 1) * cellSize) - ry;
        ctx.fillRect(rx, ry, Math.max(1, rw), Math.max(1, rh));
      }
    }
  }
}

const FONT_HEADING_LG = '700 28px "Lexend", system-ui, sans-serif';
const FONT_HEADING_CODE = '700 38px "Lexend", system-ui, sans-serif';
const FONT_SECTION_TITLE = '700 18px "Lexend", system-ui, sans-serif';
const FONT_LABEL = '700 14px "Source Sans 3", system-ui, sans-serif';
const FONT_BODY_BOLD = '700 18px "Source Sans 3", system-ui, sans-serif';
const FONT_BODY = '600 17px "Source Sans 3", system-ui, sans-serif';
const FONT_SPEC = '600 15px "Source Sans 3", system-ui, sans-serif';
const FONT_TOTAL = '700 26px "Lexend", system-ui, sans-serif';

/**
 * Generates an 800px-wide PNG data URL receipt with Mollaneda Tari branding,
 * LBC COD/COP details, itemized specs, totals, scannable `/track?code=...` QR,
 * and dual contact footer. Falls back gracefully if logo image loading fails.
 */
export async function renderOrderReceiptDataUrl(
  input: ReceiptGeneratorInput
): Promise<string> {
  if (typeof document === "undefined") {
    throw new Error("Receipt image generation requires a browser document.");
  }

  const summary = buildReceiptSummaryData(input);
  const canvas = document.createElement("canvas");
  canvas.width = RECEIPT_CANVAS_WIDTH;
  canvas.height = 1200;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  const logoImage = await loadOptionalImage(summary.logoUrl);

  const outerPad = 24;
  const cardX = outerPad;
  const cardWidth = RECEIPT_CANVAS_WIDTH - outerPad * 2; // 752
  const innerPad = 28;
  const contentX = cardX + innerPad;
  const contentWidth = cardWidth - innerPad * 2; // 696
  const valueColWidth = 430;

  // Measure dynamic blocks first so canvas height fits every line without clipping
  const buyerLines = wrapTextLines(ctx, summary.buyerName, valueColWidth, FONT_BODY_BOLD);
  const fulfillmentLines = wrapTextLines(
    ctx,
    summary.fulfillmentLabel,
    valueColWidth,
    FONT_BODY_BOLD
  );
  const destinationLines = wrapTextLines(
    ctx,
    summary.destinationValue,
    valueColWidth,
    FONT_BODY
  );

  const measuredItems = summary.items.map((item) => {
    const titleLines = wrapTextLines(ctx, item.titleLine, 480, FONT_BODY_BOLD);
    const wrappedSpecs = item.specLines.flatMap((spec) =>
      wrapTextLines(ctx, spec, 480, FONT_SPEC)
    );
    const height = 14 + titleLines.length * 24 + wrappedSpecs.length * 21 + 12;
    return {
      ...item,
      titleLines,
      wrappedSpecs,
      height,
    };
  });

  const paymentModeLines = wrapTextLines(
    ctx,
    summary.paymentModeLabel,
    valueColWidth,
    FONT_BODY_BOLD
  );
  const paymentStatusLines = wrapTextLines(
    ctx,
    summary.paymentStatusLabel,
    valueColWidth,
    FONT_BODY_BOLD
  );
  const referenceLines = summary.paymentReference
    ? wrapTextLines(
        ctx,
        summary.paymentReference,
        contentWidth - 220,
        FONT_BODY_BOLD
      )
    : [];
  const lbcFeeLines = wrapTextLines(
    ctx,
    summary.lbcFeeValue,
    valueColWidth,
    FONT_BODY
  );
  const trackingUrlLines = wrapTextLines(
    ctx,
    summary.trackingUrl,
    contentWidth - 220,
    FONT_SPEC
  );

  const headerHeight = 112;
  const orderCodeBoxHeight = 118;
  const detailRowsHeight =
    buyerLines.length * 24 +
    14 +
    fulfillmentLines.length * 24 +
    14 +
    destinationLines.length * 23 +
    28;
  const itemsSectionHeight =
    44 +
    Math.max(
      48,
      measuredItems.reduce((sum, item) => sum + item.height, 0)
    ) +
    12;

  const totalsRowsHeight =
    44 +
    paymentModeLines.length * 24 +
    12 +
    paymentStatusLines.length * 24 +
    12 +
    (referenceLines.length > 0 ? referenceLines.length * 24 + 10 : 0) +
    36 +
    lbcFeeLines.length * 23 +
    12 +
    (summary.depositValue ? 36 : 0) +
    44 +
    52 +
    20;

  const qrBoxHeight = Math.max(204, 158 + trackingUrlLines.length * 20);
  const footerHeight = 108;

  const totalCardHeight =
    headerHeight +
    20 +
    orderCodeBoxHeight +
    18 +
    detailRowsHeight +
    18 +
    itemsSectionHeight +
    18 +
    totalsRowsHeight +
    18 +
    qrBoxHeight +
    22 +
    footerHeight;

  const totalHeight = outerPad * 2 + totalCardHeight;
  canvas.width = RECEIPT_CANVAS_WIDTH;
  canvas.height = totalHeight;

  // Warm Ivory canvas background
  ctx.fillStyle = "#FDFBF7";
  ctx.fillRect(0, 0, RECEIPT_CANVAS_WIDTH, totalHeight);

  // Outer white receipt card
  fillAndStrokeRoundedRect(
    ctx,
    cardX,
    outerPad,
    cardWidth,
    totalCardHeight,
    20,
    "#FFFFFF",
    "#E5DDD0",
    2
  );

  // 1. Crimson Brand Header
  let y = outerPad;
  fillAndStrokeRoundedRect(ctx, cardX, y, cardWidth, headerHeight, 20, "#991B1B");
  // Square off bottom corners of header strip so it meets the white card cleanly
  ctx.fillStyle = "#991B1B";
  ctx.fillRect(cardX, y + headerHeight - 20, cardWidth, 20);

  const logoSize = 72;
  const logoX = contentX;
  const logoY = y + 20;

  if (logoImage) {
    fillAndStrokeRoundedRect(
      ctx,
      logoX - 2,
      logoY - 2,
      logoSize + 4,
      logoSize + 4,
      14,
      "#FFFFFF",
      "#F59E0B",
      2
    );
    ctx.save();
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 12);
    ctx.clip();
    ctx.drawImage(logoImage, logoX, logoY, logoSize, logoSize);
    ctx.restore();
  } else {
    // Graceful crimson/gold monogram fallback when logo Image load fails
    fillAndStrokeRoundedRect(
      ctx,
      logoX,
      logoY,
      logoSize,
      logoSize,
      14,
      "#FEF3C7",
      "#F59E0B",
      2
    );
    ctx.fillStyle = "#991B1B";
    ctx.font = '700 28px "Lexend", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MT", logoX + logoSize / 2, logoY + logoSize / 2);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = FONT_HEADING_LG;
  ctx.fillText(summary.storeName, logoX + logoSize + 18, y + 52);

  ctx.fillStyle = "#FEF3C7";
  ctx.font = FONT_BODY;
  ctx.fillText("Opisyal na Resibo ng Order", logoX + logoSize + 18, y + 80);

  y += headerHeight + 20;

  // 2. Giant Order Code Gold Highlight Box
  fillAndStrokeRoundedRect(
    ctx,
    contentX,
    y,
    contentWidth,
    orderCodeBoxHeight,
    16,
    "#FEF3C7",
    "#F59E0B",
    2
  );
  ctx.fillStyle = "#B45309";
  ctx.font = FONT_LABEL;
  ctx.fillText("IYONG ORDER CODE", contentX + 20, y + 30);

  ctx.fillStyle = "#0C0A09";
  ctx.font = FONT_HEADING_CODE;
  ctx.fillText(summary.orderCode, contentX + 20, y + 74);

  ctx.fillStyle = "#44403C";
  ctx.font = FONT_SPEC;
  ctx.fillText(`Petsa: ${summary.createdAtLabel}`, contentX + 20, y + 101);

  y += orderCodeBoxHeight + 18;

  // 3. Buyer & LBC Fulfillment Card
  fillAndStrokeRoundedRect(
    ctx,
    contentX,
    y,
    contentWidth,
    detailRowsHeight,
    16,
    "#F7F2E8",
    "#E5DDD0",
    1.5
  );

  let detailY = y + 28;
  const drawDetailRow = (
    label: string,
    lines: string[],
    font: string,
    lineHeight: number
  ) => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#44403C";
    ctx.font = FONT_SPEC;
    ctx.fillText(label, contentX + 18, detailY);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0C0A09";
    ctx.font = font;
    lines.forEach((line, idx) => {
      ctx.fillText(line, contentX + contentWidth - 18, detailY + idx * lineHeight);
    });
    detailY += lines.length * lineHeight + 14;
  };

  drawDetailRow("Pangalan ng Umorder:", buyerLines, FONT_BODY_BOLD, 24);
  drawDetailRow("Paraan ng Pagkuha:", fulfillmentLines, FONT_BODY_BOLD, 24);
  drawDetailRow(
    `${summary.destinationLabel}:`,
    destinationLines,
    FONT_BODY,
    23
  );
  ctx.textAlign = "left";

  y += detailRowsHeight + 18;

  // 4. Itemized Blades Card
  fillAndStrokeRoundedRect(
    ctx,
    contentX,
    y,
    contentWidth,
    itemsSectionHeight,
    16,
    "#FFFFFF",
    "#E5DDD0",
    1.5
  );

  ctx.fillStyle = "#991B1B";
  ctx.font = FONT_SECTION_TITLE;
  ctx.fillText("Mga Inorder na Talim", contentX + 18, y + 30);

  ctx.strokeStyle = "#E5DDD0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(contentX + 18, y + 42);
  ctx.lineTo(contentX + contentWidth - 18, y + 42);
  ctx.stroke();

  let itemY = y + 46;
  measuredItems.forEach((item, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = "#E5DDD0";
      ctx.beginPath();
      ctx.moveTo(contentX + 18, itemY);
      ctx.lineTo(contentX + contentWidth - 18, itemY);
      ctx.stroke();
    }

    const rowTop = itemY + 22;
    ctx.textAlign = "right";
    ctx.fillStyle = "#0C0A09";
    ctx.font = FONT_BODY_BOLD;
    ctx.fillText(item.priceText, contentX + contentWidth - 18, rowTop);

    ctx.textAlign = "left";
    item.titleLines.forEach((line, lIdx) => {
      ctx.fillStyle = "#0C0A09";
      ctx.font = FONT_BODY_BOLD;
      ctx.fillText(line, contentX + 18, rowTop + lIdx * 24);
    });

    let specY = rowTop + item.titleLines.length * 24;
    item.wrappedSpecs.forEach((specLine) => {
      ctx.fillStyle = specLine.startsWith("Finish:") ? "#B45309" : "#44403C";
      ctx.font = FONT_SPEC;
      ctx.fillText(specLine, contentX + 18, specY);
      specY += 21;
    });

    itemY += item.height;
  });

  y += itemsSectionHeight + 18;

  // 5. Payment & Totals Summary
  fillAndStrokeRoundedRect(
    ctx,
    contentX,
    y,
    contentWidth,
    totalsRowsHeight,
    16,
    "#F7F2E8",
    "#E5DDD0",
    1.5
  );

  ctx.fillStyle = "#991B1B";
  ctx.font = FONT_SECTION_TITLE;
  ctx.fillText("Buod ng Bayad", contentX + 18, y + 30);

  let payY = y + 60;
  const drawSummaryRow = (
    label: string,
    lines: string[],
    font: string,
    color: string,
    lineHeight: number,
    spacing = 12
  ) => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#44403C";
    ctx.font = FONT_SPEC;
    ctx.fillText(label, contentX + 18, payY);

    ctx.textAlign = "right";
    ctx.fillStyle = color;
    ctx.font = font;
    lines.forEach((line, idx) => {
      ctx.fillText(line, contentX + contentWidth - 18, payY + idx * lineHeight);
    });
    payY += lines.length * lineHeight + spacing;
  };

  drawSummaryRow("Paraan ng Bayad:", paymentModeLines, FONT_BODY_BOLD, "#0C0A09", 24);
  drawSummaryRow("Status ng Bayad:", paymentStatusLines, FONT_BODY_BOLD, "#0C0A09", 24);

  if (referenceLines.length > 0) {
    drawSummaryRow(
      "Reference Number:",
      referenceLines,
      FONT_BODY_BOLD,
      "#0C0A09",
      24,
      10
    );
  }

  drawSummaryRow(
    "Subtotal ng mga Talim:",
    [summary.subtotalValue],
    FONT_BODY_BOLD,
    "#0C0A09",
    24
  );
  drawSummaryRow(
    "Shipping / LBC Fee:",
    lbcFeeLines,
    FONT_BODY,
    "#0C0A09",
    23
  );

  if (summary.depositValue) {
    drawSummaryRow(
      "Downpayment (QR):",
      [summary.depositValue],
      FONT_BODY_BOLD,
      "#991B1B",
      24
    );
  }

  drawSummaryRow(
    "Kabuuang Total:",
    [summary.totalValue],
    FONT_BODY_BOLD,
    "#0C0A09",
    24,
    18
  );

  // Balance highlight bar
  ctx.strokeStyle = "#E5DDD0";
  ctx.beginPath();
  ctx.moveTo(contentX + 18, payY - 8);
  ctx.lineTo(contentX + contentWidth - 18, payY - 8);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#0C0A09";
  ctx.font = FONT_BODY_BOLD;
  ctx.fillText("Natitirang Balanse:", contentX + 18, payY + 20);

  ctx.textAlign = "right";
  ctx.fillStyle = "#991B1B";
  ctx.font = FONT_TOTAL;
  ctx.fillText(summary.balanceValue, contentX + contentWidth - 18, payY + 22);
  ctx.textAlign = "left";

  y += totalsRowsHeight + 18;

  // 6. Scannable Tracking QR Section
  fillAndStrokeRoundedRect(
    ctx,
    contentX,
    y,
    contentWidth,
    qrBoxHeight,
    16,
    "#FFFFFF",
    "#E5DDD0",
    1.5
  );

  const qrSize = 172;
  drawQrMatrix(ctx, summary.trackingUrl, contentX + 16, y + 16, qrSize);

  const qrTextX = contentX + 16 + qrSize + 20;
  ctx.fillStyle = "#991B1B";
  ctx.font = FONT_SECTION_TITLE;
  ctx.fillText("I-scan para i-track ang Order", qrTextX, y + 44);

  ctx.fillStyle = "#0C0A09";
  ctx.font = FONT_SPEC;
  ctx.fillText(
    "Buksan ang camera o QR scanner at gamitin ang",
    qrTextX,
    y + 74
  );
  ctx.fillText(
    "Order Code + huling 4 na numero ng mobile.",
    qrTextX,
    y + 96
  );

  ctx.fillStyle = "#B45309";
  ctx.font = FONT_LABEL;
  ctx.fillText("TRACKING LINK:", qrTextX, y + 126);

  ctx.fillStyle = "#44403C";
  ctx.font = FONT_SPEC;
  trackingUrlLines.forEach((line, idx) => {
    ctx.fillText(line, qrTextX, y + 148 + idx * 20);
  });

  y += qrBoxHeight + 22;

  // 7. Mollaneda Tari Footer
  fillAndStrokeRoundedRect(ctx, cardX, y, cardWidth, footerHeight, 20, "#1C1917");
  ctx.fillStyle = "#1C1917";
  ctx.fillRect(cardX, y, cardWidth, 20);

  ctx.textAlign = "center";
  const centerX = RECEIPT_CANVAS_WIDTH / 2;

  ctx.fillStyle = "#FEF3C7";
  ctx.font = FONT_SECTION_TITLE;
  ctx.fillText(
    `${summary.storeName} • Pre-Cut Blade, Garol & Custom Tari`,
    centerX,
    y + 34
  );

  ctx.fillStyle = "#FFFFFF";
  ctx.font = FONT_BODY_BOLD;
  ctx.fillText(`Tawag / Text: ${summary.phonesDisplay}`, centerX, y + 64);

  ctx.fillStyle = "#F59E0B";
  ctx.font = FONT_SPEC;
  ctx.fillText(`Facebook: ${summary.facebookDisplay}`, centerX, y + 90);
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}

function buildReceiptFilename(orderCode: string): string {
  const safeCode =
    orderCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]+/g, "-") || "ORDER";
  return `mollaneda-tari-resibo-${safeCode}.png`;
}

export function dataUrlToPngFile(dataUrl: string, fileName: string): File {
  const commaIdx = dataUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName, { type: "image/png" });
}

export function canShareReceiptFile(): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }

  try {
    const probeFile = new File([new Uint8Array([137, 80, 78, 71])], "resibo.png", {
      type: "image/png",
    });
    return Boolean(navigator.canShare({ files: [probeFile] }));
  } catch {
    return false;
  }
}

/**
 * Triggers a PNG download via `<a download>`, falling back to the native Web
 * Share sheet (`navigator.share({ files })`) when `preferShare` is requested or
 * `<a download>` is unsupported.
 */
export async function downloadOrShareReceiptPng(options: {
  dataUrl: string;
  orderCode: string;
  preferShare?: boolean;
}): Promise<"downloaded" | "shared" | "preview_only"> {
  const fileName = buildReceiptFilename(options.orderCode);

  const tryShare = async (): Promise<boolean> => {
    if (
      typeof navigator === "undefined" ||
      typeof navigator.share !== "function" ||
      typeof navigator.canShare !== "function"
    ) {
      return false;
    }

    try {
      const file = dataUrlToPngFile(options.dataUrl, fileName);
      if (!navigator.canShare({ files: [file] })) {
        return false;
      }
      await navigator.share({
        files: [file],
        title: `Resibo - ${options.orderCode.trim().toUpperCase()}`,
        text: `Mollaneda Tari Order ${options.orderCode.trim().toUpperCase()}`,
      });
      return true;
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "name" in error &&
        (error as { name?: string }).name === "AbortError"
      ) {
        return true;
      }
      return false;
    }
  };

  if (options.preferShare) {
    const shared = await tryShare();
    if (shared) {
      return "shared";
    }
  }

  if (typeof document !== "undefined") {
    const anchor = document.createElement("a");
    if ("download" in anchor) {
      let objectUrl: string | null = null;
      try {
        const file = dataUrlToPngFile(options.dataUrl, fileName);
        if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
          objectUrl = URL.createObjectURL(file);
        }
      } catch {
        objectUrl = null;
      }

      anchor.href = objectUrl || options.dataUrl;
      anchor.download = fileName;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      if (objectUrl && typeof URL.revokeObjectURL === "function") {
        const urlToRevoke = objectUrl;
        window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 1000);
      }

      return "downloaded";
    }
  }

  const sharedFallback = await tryShare();
  return sharedFallback ? "shared" : "preview_only";
}
