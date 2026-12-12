// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  uploadOrderFileService,
  type UploadOrderFileDeps,
} from "@/lib/orders/upload-order-file";
import { POST as uploadOrderFilePost } from "@/app/api/uploads/order-file/route";
import { MAX_UPLOAD_BYTES } from "@/lib/domain/validation";

function buildMagicBytes(type: string, length: number): Uint8Array {
  const bytes = new Uint8Array(length).fill(1);
  if (type === "image/jpeg" && length >= 3) {
    bytes[0] = 0xff;
    bytes[1] = 0xd8;
    bytes[2] = 0xff;
  } else if (type === "image/png" && length >= 4) {
    bytes[0] = 0x89;
    bytes[1] = 0x50;
    bytes[2] = 0x4e;
    bytes[3] = 0x47;
  } else if (type === "image/webp" && length >= 12) {
    bytes[0] = 0x52;
    bytes[1] = 0x49;
    bytes[2] = 0x46;
    bytes[3] = 0x46;
    bytes[8] = 0x57;
    bytes[9] = 0x45;
    bytes[10] = 0x42;
    bytes[11] = 0x50;
  }
  return bytes;
}

function makeFakeFile(options: {
  name: string;
  type: string;
  size: number;
  byteLength?: number;
  rawBytes?: Uint8Array;
}) {
  const actualLength = options.byteLength ?? Math.min(options.size, 64);
  const bytes = options.rawBytes ?? buildMagicBytes(options.type, actualLength);
  return {
    name: options.name,
    type: options.type,
    size: options.size,
    arrayBuffer: async () => bytes.buffer,
  };
}

function makeDeps(
  captured: Array<{ bucket: string; path: string; contentType: string; size: number }> = []
): UploadOrderFileDeps {
  return {
    now: () => new Date("2026-12-13T10:00:00Z"),
    generateId: () => "11111111-2222-4333-8444-555555555555",
    uploadToStorage: async ({ bucket, path, body, contentType }) => {
      captured.push({
        bucket,
        path,
        contentType,
        size: body.byteLength,
      });
      return { error: null };
    },
  };
}

describe("uploadOrderFileService", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects non-image MIME types (application/pdf, text/html) with 400", async () => {
    for (const badType of ["application/pdf", "text/html", "image/svg+xml"]) {
      const result = await uploadOrderFileService(
        {
          kind: "receipt",
          file: makeFakeFile({
            name: "doc.pdf",
            type: badType,
            size: 1024,
          }),
        },
        makeDeps()
      );

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.status).toBe(400);
        expect(result.error).toMatch(/jpg|png|webp/i);
      }
    }
  });

  it("rejects files larger than 5 MB (5 * 1024 * 1024 bytes) with 400", async () => {
    const result = await uploadOrderFileService(
      {
        kind: "receipt",
        file: makeFakeFile({
          name: "huge.jpg",
          type: "image/jpeg",
          size: MAX_UPLOAD_BYTES + 1,
        }),
      },
      makeDeps()
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.error).toMatch(/5\s*MB/i);
    }
  });

  it("rejects invalid upload kind values to prevent arbitrary bucket paths", async () => {
    const result = await uploadOrderFileService(
      {
        kind: "../../public",
        file: makeFakeFile({
          name: "receipt.jpg",
          type: "image/jpeg",
          size: 512,
        }),
      },
      makeDeps()
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
    }
  });

  it("accepts valid image/jpeg and image/png under 5 MB, storing under receipts/ or references/ without path traversal", async () => {
    const captured: Array<{ bucket: string; path: string; contentType: string; size: number }> = [];

    const receiptResult = await uploadOrderFileService(
      {
        kind: "receipt",
        file: makeFakeFile({
          name: "../../etc/passwd.exe",
          type: "image/jpeg",
          size: 2048,
        }),
      },
      makeDeps(captured)
    );

    expect(receiptResult).toEqual({
      ok: true,
      status: 200,
      path: "receipts/2026-12/11111111-2222-4333-8444-555555555555.jpg",
    });

    const referenceResult = await uploadOrderFileService(
      {
        kind: "reference",
        file: makeFakeFile({
          name: "..\\..\\evil.html",
          type: "image/png",
          size: 4096,
        }),
      },
      makeDeps(captured)
    );

    expect(referenceResult).toEqual({
      ok: true,
      status: 200,
      path: "references/2026-12/11111111-2222-4333-8444-555555555555.png",
    });

    expect(captured).toHaveLength(2);
    expect(captured[0].bucket).toBe("order-uploads");
    expect(captured[0].path).not.toContain("..");
    expect(captured[0].path).toMatch(/^receipts\/\d{4}-\d{2}\/[a-z0-9-]+\.jpg$/i);
    expect(captured[1].path).toMatch(/^references\/\d{4}-\d{2}\/[a-z0-9-]+\.png$/i);
  });

  it("POST /api/uploads/order-file rejects disallowed MIME with 400", async () => {
    const formData = new FormData();
    formData.append("kind", "receipt");
    formData.append(
      "file",
      new File(["%PDF-1.4"], "receipt.pdf", { type: "application/pdf" })
    );

    const req = new Request("http://localhost:3000/api/uploads/order-file", {
      method: "POST",
      body: formData,
    });

    const res = await uploadOrderFilePost(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/jpg|png|webp/i);
  });

  it("returns 500 Tagalog error instead of throwing when storage adapter rejects", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await uploadOrderFileService(
      {
        kind: "receipt",
        file: makeFakeFile({
          name: "receipt.jpg",
          type: "image/jpeg",
          size: 1024,
        }),
      },
      {
        uploadToStorage: async () => {
          throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
        },
      }
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(500);
      expect(result.error).toMatch(/hindi na-upload/i);
    }
    expect(errorSpy).toHaveBeenCalled();
  });

  it("rejects spoofed MIME uploads with mismatched magic bytes and non-finite file sizes (400)", async () => {
    const spoofedJpg = await uploadOrderFileService(
      {
        kind: "receipt",
        file: makeFakeFile({
          name: "spoof.jpg",
          type: "image/jpeg",
          size: 256,
          rawBytes: new TextEncoder().encode("%PDF-1.4 fake jpeg"),
        }),
      },
      makeDeps()
    );
    expect(spoofedJpg.ok).toBe(false);
    if (!spoofedJpg.ok) {
      expect(spoofedJpg.status).toBe(400);
      expect(spoofedJpg.error).toMatch(/jpg|png|webp/i);
    }

    const spoofedWebp = await uploadOrderFileService(
      {
        kind: "reference",
        file: makeFakeFile({
          name: "spoof.webp",
          type: "image/webp",
          size: 256,
          rawBytes: new TextEncoder().encode("RIFF1234AVI "),
        }),
      },
      makeDeps()
    );
    expect(spoofedWebp.ok).toBe(false);
    if (!spoofedWebp.ok) {
      expect(spoofedWebp.status).toBe(400);
    }

    const validWebp = await uploadOrderFileService(
      {
        kind: "receipt",
        file: makeFakeFile({
          name: "valid.webp",
          type: "image/webp",
          size: 512,
        }),
      },
      makeDeps()
    );
    expect(validWebp.ok).toBe(true);

    for (const nonFiniteSize of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const badSizeRes = await uploadOrderFileService(
        {
          kind: "receipt",
          file: makeFakeFile({
            name: "bad-size.jpg",
            type: "image/jpeg",
            size: nonFiniteSize,
            byteLength: 32,
          }),
        },
        makeDeps()
      );
      expect(badSizeRes.ok).toBe(false);
      if (!badSizeRes.ok) {
        expect(badSizeRes.status).toBe(400);
      }
    }
  });
});
