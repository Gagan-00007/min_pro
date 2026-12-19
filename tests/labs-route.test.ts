import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockWatsonxChat = vi.fn();
const mockPdfParse = vi.fn();
const mockPdfJsGetDocument = vi.fn();
const mockOcrRecognize = vi.fn();
const mockOcrTerminate = vi.fn();

vi.mock("@/lib/watsonx", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/watsonx")>();
  return {
    ...actual,
    watsonxChat: (...args: unknown[]) => mockWatsonxChat(...args),
  };
});

vi.mock("pdf-parse/lib/pdf-parse.js", () => ({
  default: (...args: unknown[]) => mockPdfParse(...args),
}));

vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  getDocument: (...args: unknown[]) => mockPdfJsGetDocument(...args),
}));

vi.mock("tesseract.js", () => ({
  createWorker: vi.fn(async () => ({
    recognize: (...args: unknown[]) => mockOcrRecognize(...args),
    terminate: () => mockOcrTerminate(),
  })),
}));

import { POST } from "@/app/api/labs/route";
import { resetRateLimits } from "@/lib/rateLimit";

function makeUploadRequest(file: File): NextRequest {
  const formData = new FormData();
  formData.append("file", file);
  return {
    headers: new Headers(),
    formData: async () => formData,
  } as unknown as NextRequest;
}

describe("POST /api/labs", () => {
  beforeEach(() => {
    resetRateLimits();
    mockWatsonxChat.mockReset();
    mockPdfParse.mockReset();
    mockPdfJsGetDocument.mockReset();
    mockOcrRecognize.mockReset();
    mockOcrTerminate.mockReset();
    delete process.env.WATSONX_VISION_MODEL;
  });

  it("rejects unsupported MIME types", async () => {
    const file = new File(["hello world"], "notes.txt", { type: "text/plain" });
    const res = await POST(makeUploadRequest(file));
    expect(res.status).toBe(400);
    expect(mockWatsonxChat).not.toHaveBeenCalled();
  });

  it("rejects oversized files (>4 MB)", async () => {
    const bigBytes = new Uint8Array(4 * 1024 * 1024 + 1);
    bigBytes[0] = 0x25;
    bigBytes[1] = 0x50;
    bigBytes[2] = 0x44;
    bigBytes[3] = 0x46;
    const file = new File([bigBytes], "huge.pdf", { type: "application/pdf" });
    const res = await POST(makeUploadRequest(file));
    expect(res.status).toBe(400);
    expect(mockWatsonxChat).not.toHaveBeenCalled();
  });

  it("rejects fake extension / mismatched magic bytes", async () => {
    const fakePdf = new File(["NOT_A_REAL_PDF_CONTENT"], "fake.pdf", {
      type: "application/pdf",
    });
    const res = await POST(makeUploadRequest(fakePdf));
    expect(res.status).toBe(400);
    expect(mockWatsonxChat).not.toHaveBeenCalled();
  });

  it("scrubs PII before calling watsonxChat on valid PDF", async () => {
    mockPdfParse.mockResolvedValueOnce({
      text: [
        "Patient Name: Mr. Aarav Sharma",
        "Phone: +91 98765 43210",
        "Email: aarav.sharma.demo@example.com",
        "TSH: 6.2 mIU/L",
        "Vitamin D3: 13 ng/mL",
        "Vitamin B12: 180 pg/mL",
      ].join("\n"),
    });

    mockWatsonxChat.mockResolvedValueOnce(
      JSON.stringify({
        tsh: { value: 6.2, unit: "mIU/L" },
        vitaminD3: { value: 13, unit: "ng/mL" },
        b12: { value: 180, unit: "pg/mL" },
        ferritin: null,
        hemoglobin: null,
      })
    );

    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
    const file = new File([pdfBytes], "report.pdf", {
      type: "application/pdf",
    });

    const res = await POST(makeUploadRequest(file));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockWatsonxChat).toHaveBeenCalledTimes(1);

    const sentPayload = JSON.stringify(mockWatsonxChat.mock.calls[0][0]);
    expect(sentPayload).toContain("[REDACTED]");
    expect(sentPayload).not.toContain("Aarav Sharma");
    expect(sentPayload).not.toContain("98765");
    expect(sentPayload).not.toContain("aarav.sharma.demo@example.com");

    expect(data.labs.tsh).toEqual({ value: 6.2, unit: "mIU/L" });
    expect(data.labs.vitaminD3).toEqual({ value: 13, unit: "ng/mL" });
  });

  it("falls back to pdfjs-dist when pdf-parse throws", async () => {
    mockPdfParse.mockRejectedValueOnce(new Error("pdf-parse crashed"));
    mockPdfJsGetDocument.mockReturnValueOnce({
      promise: Promise.resolve({
        numPages: 1,
        getPage: async () => ({
          getTextContent: async () => ({
            items: [
              { str: "Patient Name: Ms. Neha Verma" },
              { str: "Phone: +91 98111 22333" },
              { str: "TSH: 5.1 mIU/L" },
              { str: "Ferritin: 22 ng/mL" },
            ],
          }),
        }),
      }),
    });

    mockWatsonxChat.mockResolvedValueOnce(
      JSON.stringify({
        tsh: { value: 5.1, unit: "mIU/L" },
        vitaminD3: null,
        b12: null,
        ferritin: { value: 22, unit: "ng/mL" },
        hemoglobin: null,
      })
    );

    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
    const file = new File([pdfBytes], "fallback.pdf", {
      type: "application/pdf",
    });

    const res = await POST(makeUploadRequest(file));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockPdfJsGetDocument).toHaveBeenCalledTimes(1);
    expect(mockWatsonxChat).toHaveBeenCalledTimes(1);

    const sentPayload = JSON.stringify(mockWatsonxChat.mock.calls[0][0]);
    expect(sentPayload).toContain("[REDACTED]");
    expect(sentPayload).not.toContain("Neha Verma");
    expect(sentPayload).not.toContain("98111");
    expect(data.labs.tsh).toEqual({ value: 5.1, unit: "mIU/L" });
    expect(data.labs.ferritin).toEqual({ value: 22, unit: "ng/mL" });
  });

  it("uses local tesseract.js OCR for images and scrubs PII before calling watsonxChat", async () => {
    mockOcrRecognize.mockResolvedValueOnce({
      data: {
        text: [
          "Patient Name: Mr. Vikram Patel",
          "Mobile: 9876543210",
          "Vitamin D3: 15 ng/mL",
          "Hemoglobin: 11.2 g/dL",
        ].join("\n"),
      },
    });

    mockWatsonxChat.mockResolvedValueOnce(
      JSON.stringify({
        tsh: null,
        vitaminD3: { value: 15, unit: "ng/mL" },
        b12: null,
        ferritin: null,
        hemoglobin: { value: 11.2, unit: "g/dL" },
      })
    );

    // PNG magic bytes: 89 50 4E 47
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    const file = new File([pngBytes], "lab-photo.png", { type: "image/png" });

    const res = await POST(makeUploadRequest(file));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockOcrRecognize).toHaveBeenCalledTimes(1);
    expect(mockOcrTerminate).toHaveBeenCalledTimes(1);
    expect(mockWatsonxChat).toHaveBeenCalledTimes(1);

    const sentPayload = JSON.stringify(mockWatsonxChat.mock.calls[0][0]);
    expect(sentPayload).toContain("[REDACTED]");
    expect(sentPayload).not.toContain("Vikram Patel");
    expect(sentPayload).not.toContain("9876543210");
    expect(data.labs.vitaminD3).toEqual({ value: 15, unit: "ng/mL" });
    expect(data.labs.hemoglobin).toEqual({ value: 11.2, unit: "g/dL" });
  });

  it("returns manualEntryRequired and friendly message when nothing is found", async () => {
    mockOcrRecognize.mockResolvedValueOnce({
      data: { text: "blurry text" },
    });

    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const file = new File([jpgBytes], "blurry.jpg", { type: "image/jpeg" });

    const res = await POST(makeUploadRequest(file));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.manualEntryRequired).toBe(true);
    expect(data.message).toBe(
      "I couldn't read this automatically. Please type the values from your report."
    );
    expect(data.labs).toEqual({
      tsh: null,
      vitaminD3: null,
      b12: null,
      ferritin: null,
      hemoglobin: null,
    });
    expect(mockWatsonxChat).not.toHaveBeenCalled();
  });

  it("returns manualEntryRequired instead of 500 when OCR throws at runtime", async () => {
    mockOcrRecognize.mockRejectedValueOnce(new Error("WASM load failed"));

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    const file = new File([pngBytes], "broken-ocr.png", { type: "image/png" });

    const res = await POST(makeUploadRequest(file));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.manualEntryRequired).toBe(true);
    expect(data.message).toBe(
      "I couldn't read this automatically. Please type the values from your report."
    );
  });
});
