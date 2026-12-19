import path from "path";
import { NextRequest, NextResponse } from "next/server";
import {
  ExtractedLabs,
  LAB_BIOMARKER_KEYS,
  createEmptyExtractedLabs,
  extractLabsFromImage,
  extractLabsFromText,
} from "@/lib/labs";
import {
  LABS_RATE_LIMIT,
  RATE_LIMIT_WINDOW_MS,
  checkRateLimit,
  getClientIp,
} from "@/lib/rateLimit";
import { scrubText } from "@/lib/scrub";
import { WatsonxApiError } from "@/lib/watsonx";

export const maxDuration = 60;

const MAX_LAB_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const MANUAL_ENTRY_MESSAGE =
  "I couldn't read this automatically. Please type the values from your report.";

type DetectedFileKind = "pdf" | "png" | "jpeg" | null;

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
]);

function detectFileKindByMagicBytes(bytes: Uint8Array): DetectedFileKind {
  if (bytes.length < 4) return null;

  // %PDF
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "pdf";
  }

  // PNG: 89 50 4E 47
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }

  return null;
}

function hasAnyExtractedLab(labs: ExtractedLabs): boolean {
  return LAB_BIOMARKER_KEYS.some((k) => labs[k] !== null);
}

async function extractPdfTextWithPdfParse(buffer: Buffer): Promise<string> {
  // @ts-expect-error pdf-parse/lib/pdf-parse.js has no bundled .d.ts
  const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
  const pdfParse = pdfParseModule.default ?? pdfParseModule;
  const parsed = await pdfParse(buffer);
  return typeof parsed?.text === "string" ? parsed.text : "";
}

async function extractPdfTextWithPdfJs(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    verbosity: 0,
  });
  const doc = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
      .filter(Boolean);
    pageTexts.push(strings.join(" "));
  }

  return pageTexts.join("\n");
}

async function runLocalOcr(buffer: Buffer): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const langPath = path.join(process.cwd(), "tessdata");
  const corePath = path.join(
    process.cwd(),
    "node_modules",
    "tesseract.js-core"
  );
  const worker = await createWorker("eng", undefined, {
    langPath,
    corePath,
    cachePath: "/tmp",
  });
  try {
    const result = await worker.recognize(buffer);
    return typeof result?.data?.text === "string" ? result.data.text : "";
  } finally {
    await worker.terminate();
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(
      `labs:${ip}`,
      LABS_RATE_LIMIT,
      RATE_LIMIT_WINDOW_MS
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Too many lab report uploads in a short time. Please wait a few minutes before trying again.",
        },
        { status: 429 }
      );
    }

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { error: "Expected multipart/form-data upload." },
        { status: 400 }
      );
    }

    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No lab report file provided." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The uploaded file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_LAB_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 4 MB maximum size limit." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      return NextResponse.json(
        { error: "Unsupported file type. Please upload a PDF, PNG, or JPG." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const magicKind = detectFileKindByMagicBytes(bytes);

    if (!magicKind) {
      return NextResponse.json(
        {
          error:
            "File signature does not match a valid PDF, PNG, or JPEG document.",
        },
        { status: 400 }
      );
    }

    const mimeIsPdf = file.type.toLowerCase() === "application/pdf";
    if ((mimeIsPdf && magicKind !== "pdf") || (!mimeIsPdf && magicKind === "pdf")) {
      return NextResponse.json(
        {
          error:
            "File content does not match its declared MIME type. Please upload a valid PDF, PNG, or JPG.",
        },
        { status: 400 }
      );
    }

    if (magicKind === "pdf") {
      const buffer = Buffer.from(bytes);
      let extractedText = "";

      try {
        extractedText = (await extractPdfTextWithPdfParse(buffer)).trim();
        console.info(
          `[labs] pdf-parse status=ok length=${extractedText.length}`
        );
      } catch {
        console.info("[labs] pdf-parse status=error length=0");
        extractedText = "";
      }

      if (extractedText.length < 50) {
        try {
          extractedText = (await extractPdfTextWithPdfJs(bytes)).trim();
          console.info(
            `[labs] pdfjs-dist status=ok length=${extractedText.length}`
          );
        } catch {
          console.info("[labs] pdfjs-dist status=error length=0");
        }
      }

      if (extractedText.length >= 50) {
        const scrubbed = scrubText(extractedText);
        const { labs, extractionFailed } = await extractLabsFromText(scrubbed);
        const needsManual = extractionFailed || !hasAnyExtractedLab(labs);
        return NextResponse.json({
          labs,
          manualEntryRequired: needsManual,
          message: needsManual ? MANUAL_ENTRY_MESSAGE : undefined,
        });
      }

      // Scanned PDF with no selectable text
      return NextResponse.json({
        labs: createEmptyExtractedLabs(),
        manualEntryRequired: true,
        message: MANUAL_ENTRY_MESSAGE,
      });
    }

    // Image upload (PNG / JPEG): use WATSONX_VISION_MODEL if set, else local tesseract.js OCR
    const visionModel = process.env.WATSONX_VISION_MODEL?.trim();
    if (visionModel) {
      try {
        const mime = magicKind === "png" ? "image/png" : "image/jpeg";
        const base64 = Buffer.from(bytes).toString("base64");
        const dataUrl = `data:${mime};base64,${base64}`;
        const { labs, extractionFailed } = await extractLabsFromImage(
          dataUrl,
          visionModel
        );
        const needsManual = extractionFailed || !hasAnyExtractedLab(labs);
        return NextResponse.json({
          labs,
          manualEntryRequired: needsManual,
          message: needsManual ? MANUAL_ENTRY_MESSAGE : undefined,
        });
      } catch {
        console.info("[labs] vision-model status=error");
        return NextResponse.json({
          labs: createEmptyExtractedLabs(),
          manualEntryRequired: true,
          message: MANUAL_ENTRY_MESSAGE,
        });
      }
    }

    // Default image path: local in-memory OCR via tesseract.js -> scrubText -> extractLabsFromText
    let ocrText = "";
    try {
      ocrText = (await runLocalOcr(Buffer.from(bytes))).trim();
      console.info(`[labs] ocr status=ok length=${ocrText.length}`);
    } catch {
      console.info("[labs] ocr status=error length=0");
      return NextResponse.json({
        labs: createEmptyExtractedLabs(),
        manualEntryRequired: true,
        message: MANUAL_ENTRY_MESSAGE,
      });
    }

    if (ocrText.length < 15) {
      return NextResponse.json({
        labs: createEmptyExtractedLabs(),
        manualEntryRequired: true,
        message: MANUAL_ENTRY_MESSAGE,
      });
    }

    const scrubbed = scrubText(ocrText);
    const { labs, extractionFailed } = await extractLabsFromText(scrubbed);
    const needsManual = extractionFailed || !hasAnyExtractedLab(labs);

    return NextResponse.json({
      labs,
      manualEntryRequired: needsManual,
      message: needsManual ? MANUAL_ENTRY_MESSAGE : undefined,
    });
  } catch (err) {
    if (err instanceof WatsonxApiError) {
      return NextResponse.json(
        { error: err.userMessage },
        { status: err.status >= 400 && err.status < 600 ? err.status : 502 }
      );
    }
    return NextResponse.json(
      { error: "Unable to process the lab report right now." },
      { status: 500 }
    );
  }
}
