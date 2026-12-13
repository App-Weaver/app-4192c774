"use client";

export interface BarcodeScanResult {
  certNumber: string | null;
  rawValue: string | null;
  format: string | null;
  method: "native" | "zxing" | "none";
}

export function extractCertNumberFromRaw(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // PSA QR code URL format: https://www.psacard.com/cert/12345678
  const urlMatch = trimmed.match(/psacard\.com\/cert\/(\d{5,12})/i);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  // Pure numeric barcode or cert with leading/trailing spaces
  const digitsOnly = trimmed.replace(/\D/g, "");
  if (digitsOnly.length >= 5 && digitsOnly.length <= 12) {
    return digitsOnly;
  }

  // Fallback: look for an 8-10 digit run inside a longer string
  const runMatch = trimmed.match(/\b(\d{7,10})\b/);
  if (runMatch?.[1]) {
    return runMatch[1];
  }

  return null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image for barcode scan"));
    img.src = src;
  });
}

function createLabelCropCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const cropHeight = Math.max(120, Math.floor(img.naturalHeight * 0.34));
  const targetWidth = Math.min(1400, img.naturalWidth);
  const scale = targetWidth / img.naturalWidth;
  canvas.width = targetWidth;
  canvas.height = Math.round(cropHeight * scale);

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.filter = "contrast(1.35) grayscale(1)";
    ctx.drawImage(
      img,
      0,
      0,
      img.naturalWidth,
      cropHeight,
      0,
      0,
      canvas.width,
      canvas.height
    );
  }
  return canvas;
}

interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string; format: string }>>;
}

type NativeBarcodeDetectorCtor = new (options?: {
  formats?: string[];
}) => NativeBarcodeDetector;

async function tryNativeBarcodeDetector(
  source: ImageBitmapSource
): Promise<{ rawValue: string; format: string } | null> {
  if (typeof window === "undefined") return null;
  const ctor = (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor })
    .BarcodeDetector;
  if (!ctor) return null;

  try {
    const detector = new ctor({
      formats: ["code_128", "code_39", "itf", "qr_code", "codabar", "ean_13"],
    });
    const results = await detector.detect(source);
    for (const item of results) {
      if (item.rawValue && extractCertNumberFromRaw(item.rawValue)) {
        return { rawValue: item.rawValue, format: item.format || "barcode" };
      }
    }
    if (results[0]?.rawValue) {
      return { rawValue: results[0].rawValue, format: results[0].format || "barcode" };
    }
  } catch {
    // Fall through to ZXing
  }
  return null;
}

async function tryZxingScan(
  canvas: HTMLCanvasElement
): Promise<{ rawValue: string; format: string } | null> {
  try {
    const { BrowserMultiFormatReader } = await import("@zxing/browser");
    const reader = new BrowserMultiFormatReader();
    const result = reader.decodeFromCanvas(canvas);
    const text = result.getText();
    if (text) {
      return {
        rawValue: text,
        format: String(result.getBarcodeFormat()),
      };
    }
  } catch {
    // No barcode found in this canvas
  }
  return null;
}

export async function scanSlabBarcode(imageSrc: string): Promise<BarcodeScanResult> {
  try {
    const img = await loadImage(imageSrc);

    // 1. Try native BarcodeDetector on full image
    const nativeFull = await tryNativeBarcodeDetector(img);
    if (nativeFull) {
      const cert = extractCertNumberFromRaw(nativeFull.rawValue);
      if (cert) {
        return {
          certNumber: cert,
          rawValue: nativeFull.rawValue,
          format: nativeFull.format,
          method: "native",
        };
      }
    }

    // 2. Try high-contrast cropped top label strip (where PSA barcode & QR live)
    const labelCanvas = createLabelCropCanvas(img);
    const nativeLabel = await tryNativeBarcodeDetector(labelCanvas);
    if (nativeLabel) {
      const cert = extractCertNumberFromRaw(nativeLabel.rawValue);
      if (cert) {
        return {
          certNumber: cert,
          rawValue: nativeLabel.rawValue,
          format: nativeLabel.format,
          method: "native",
        };
      }
    }

    // 3. Fallback to ZXing on label strip first, then full image
    const zxingLabel = await tryZxingScan(labelCanvas);
    if (zxingLabel) {
      const cert = extractCertNumberFromRaw(zxingLabel.rawValue);
      if (cert) {
        return {
          certNumber: cert,
          rawValue: zxingLabel.rawValue,
          format: zxingLabel.format,
          method: "zxing",
        };
      }
    }

    const fullCanvas = document.createElement("canvas");
    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    fullCanvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    fullCanvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = fullCanvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, fullCanvas.width, fullCanvas.height);
      const zxingFull = await tryZxingScan(fullCanvas);
      if (zxingFull) {
        const cert = extractCertNumberFromRaw(zxingFull.rawValue);
        if (cert) {
          return {
            certNumber: cert,
            rawValue: zxingFull.rawValue,
            format: zxingFull.format,
            method: "zxing",
          };
        }
      }
    }
  } catch {
    // Graceful failure
  }

  return {
    certNumber: null,
    rawValue: null,
    format: null,
    method: "none",
  };
}
