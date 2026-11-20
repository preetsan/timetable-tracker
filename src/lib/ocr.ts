import { createWorker } from "tesseract.js";
import { TRANSCRIBABLE_SCAN_TYPES } from "./validation";

export function canOcrMimeType(mimeType: string): boolean {
  return TRANSCRIBABLE_SCAN_TYPES.has(mimeType.toLowerCase());
}

/** Run Tesseract OCR on an image buffer. Returns plain text. */
export async function readScanText(
  bytes: Buffer,
  mimeType: string,
): Promise<{ text: string; confidence: number }> {
  if (!canOcrMimeType(mimeType)) {
    throw new Error(
      "Auto-read supports JPG, PNG, or WEBP. Convert PDF/HEIC to an image, or fill the slot fields manually.",
    );
  }

  const worker = await createWorker("eng");
  try {
    const result = await worker.recognize(bytes);
    return {
      text: result.data.text ?? "",
      confidence: result.data.confidence ?? 0,
    };
  } finally {
    await worker.terminate();
  }
}
