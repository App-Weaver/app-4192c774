"use client";

import type { SimilarityMetrics, VerificationVerdict } from "@/lib/types";

export interface AlignmentTransform {
  offsetX: number; // percentage (-20 to 20)
  offsetY: number; // percentage (-20 to 20)
  scale: number; // 0.8 to 1.25
  rotation: number; // degrees (-10 to 10)
}

export const DEFAULT_ALIGNMENT: AlignmentTransform = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
};

const COMPARE_W = 200;
const COMPARE_H = 320;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for comparison"));
    img.src = src;
  });
}

function drawNormalized(
  img: HTMLImageElement,
  width: number,
  height: number,
  transform?: AlignmentTransform
): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);

  if (transform) {
    ctx.translate(
      (transform.offsetX / 100) * width,
      (transform.offsetY / 100) * height
    );
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.scale(transform.scale, transform.scale);
  }

  // Fit-contain while filling slab frame cleanly
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetAspect = width / height;
  let drawW = width;
  let drawH = height;

  if (imgAspect > targetAspect) {
    drawH = height;
    drawW = height * imgAspect;
  } else {
    drawW = width;
    drawH = width / imgAspect;
  }

  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  return ctx.getImageData(0, 0, width, height);
}

function toGrayscale(data: Uint8ClampedArray): Float32Array {
  const len = data.length / 4;
  const gray = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const o = i * 4;
    gray[i] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
  }
  return gray;
}

function computeZoneSsim(
  grayA: Float32Array,
  grayB: Float32Array,
  width: number,
  startY: number,
  endY: number
): number {
  const blockSize = 8;
  const c1 = (0.01 * 255) ** 2;
  const c2 = (0.03 * 255) ** 2;
  let totalSsim = 0;
  let blockCount = 0;

  for (let by = startY; by + blockSize <= endY; by += blockSize) {
    for (let bx = 0; bx + blockSize <= width; bx += blockSize) {
      let sumA = 0;
      let sumB = 0;
      const n = blockSize * blockSize;

      for (let y = 0; y < blockSize; y++) {
        const row = (by + y) * width + bx;
        for (let x = 0; x < blockSize; x++) {
          sumA += grayA[row + x];
          sumB += grayB[row + x];
        }
      }

      const meanA = sumA / n;
      const meanB = sumB / n;

      let varA = 0;
      let varB = 0;
      let covAB = 0;

      for (let y = 0; y < blockSize; y++) {
        const row = (by + y) * width + bx;
        for (let x = 0; x < blockSize; x++) {
          const da = grayA[row + x] - meanA;
          const db = grayB[row + x] - meanB;
          varA += da * da;
          varB += db * db;
          covAB += da * db;
        }
      }

      varA /= n;
      varB /= n;
      covAB /= n;

      const ssim =
        ((2 * meanA * meanB + c1) * (2 * covAB + c2)) /
        ((meanA * meanA + meanB * meanB + c1) * (varA + varB + c2));

      totalSsim += Math.max(0, Math.min(1, ssim));
      blockCount++;
    }
  }

  return blockCount > 0 ? (totalSsim / blockCount) * 100 : 0;
}

function computeSobelEdges(
  gray: Float32Array,
  width: number,
  height: number
): Float32Array {
  const edges = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const gx =
        -gray[idx - width - 1] +
        gray[idx - width + 1] -
        2 * gray[idx - 1] +
        2 * gray[idx + 1] -
        gray[idx + width - 1] +
        gray[idx + width + 1];
      const gy =
        -gray[idx - width - 1] -
        2 * gray[idx - width] -
        gray[idx - width + 1] +
        gray[idx + width - 1] +
        2 * gray[idx + width] +
        gray[idx + width + 1];
      edges[idx] = Math.sqrt(gx * gx + gy * gy);
    }
  }
  return edges;
}

function computeEdgeCorrelation(
  edgesA: Float32Array,
  edgesB: Float32Array,
  width: number,
  startY: number,
  endY: number
): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let y = Math.max(1, startY); y < endY - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const a = edgesA[row + x];
      const b = edgesB[row + x];
      dot += a * b;
      normA += a * a;
      normB += b * b;
    }
  }

  if (normA === 0 || normB === 0) return 0;
  return (dot / (Math.sqrt(normA) * Math.sqrt(normB))) * 100;
}

function computeColorHistogramSimilarity(
  dataA: Uint8ClampedArray,
  dataB: Uint8ClampedArray
): number {
  const bins = 16;
  const histA = new Float32Array(bins * 3);
  const histB = new Float32Array(bins * 3);
  const len = dataA.length / 4;

  for (let i = 0; i < len; i++) {
    const o = i * 4;
    histA[Math.min(bins - 1, dataA[o] >> 4)] += 1;
    histA[bins + Math.min(bins - 1, dataA[o + 1] >> 4)] += 1;
    histA[bins * 2 + Math.min(bins - 1, dataA[o + 2] >> 4)] += 1;

    histB[Math.min(bins - 1, dataB[o] >> 4)] += 1;
    histB[bins + Math.min(bins - 1, dataB[o + 1] >> 4)] += 1;
    histB[bins * 2 + Math.min(bins - 1, dataB[o + 2] >> 4)] += 1;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < histA.length; i++) {
    dot += histA[i] * histB[i];
    normA += histA[i] * histA[i];
    normB += histB[i] * histB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return (dot / (Math.sqrt(normA) * Math.sqrt(normB))) * 100;
}

function round1(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n * 10) / 10));
}

function verdictFromScore(overall: number): VerificationVerdict {
  if (overall >= 78) return "high_match";
  if (overall >= 55) return "review_carefully";
  return "low_match";
}

export async function computeSlabSimilarity(
  userImageSrc: string,
  officialImageSrc: string,
  alignment: AlignmentTransform = DEFAULT_ALIGNMENT
): Promise<SimilarityMetrics> {
  const [userImg, officialImg] = await Promise.all([
    loadImage(userImageSrc),
    loadImage(officialImageSrc),
  ]);

  const userData = drawNormalized(userImg, COMPARE_W, COMPARE_H, alignment);
  const officialData = drawNormalized(officialImg, COMPARE_W, COMPARE_H);

  const grayUser = toGrayscale(userData.data);
  const grayOfficial = toGrayscale(officialData.data);

  const edgesUser = computeSobelEdges(grayUser, COMPARE_W, COMPARE_H);
  const edgesOfficial = computeSobelEdges(grayOfficial, COMPARE_W, COMPARE_H);

  const labelBoundaryY = Math.round(COMPARE_H * 0.24);

  const structure = computeZoneSsim(grayUser, grayOfficial, COMPARE_W, 0, COMPARE_H);
  const edges = computeEdgeCorrelation(edgesUser, edgesOfficial, COMPARE_W, 0, COMPARE_H);
  const color = computeColorHistogramSimilarity(userData.data, officialData.data);

  const labelSsim = computeZoneSsim(grayUser, grayOfficial, COMPARE_W, 0, labelBoundaryY);
  const labelEdge = computeEdgeCorrelation(
    edgesUser,
    edgesOfficial,
    COMPARE_W,
    0,
    labelBoundaryY
  );
  const labelZone = 0.55 * labelSsim + 0.45 * labelEdge;

  const cardSsim = computeZoneSsim(
    grayUser,
    grayOfficial,
    COMPARE_W,
    labelBoundaryY,
    COMPARE_H
  );
  const cardEdge = computeEdgeCorrelation(
    edgesUser,
    edgesOfficial,
    COMPARE_W,
    labelBoundaryY,
    COMPARE_H
  );
  const cardZone = 0.6 * cardSsim + 0.4 * cardEdge;

  const overall = round1(0.42 * structure + 0.33 * edges + 0.25 * color);

  return {
    overall,
    structure: round1(structure),
    edges: round1(edges),
    color: round1(color),
    labelZone: round1(labelZone),
    cardZone: round1(cardZone),
    verdict: verdictFromScore(overall),
  };
}

export async function autoAlignSlab(
  userImageSrc: string,
  officialImageSrc: string
): Promise<AlignmentTransform> {
  const [userImg, officialImg] = await Promise.all([
    loadImage(userImageSrc),
    loadImage(officialImageSrc),
  ]);

  const w = 100;
  const h = 160;
  const officialData = drawNormalized(officialImg, w, h);
  const officialEdges = computeSobelEdges(toGrayscale(officialData.data), w, h);

  let bestScore = -1;
  let best: AlignmentTransform = { ...DEFAULT_ALIGNMENT };

  for (let ox = -8; ox <= 8; ox += 4) {
    for (let oy = -8; oy <= 8; oy += 4) {
      for (const sc of [0.95, 1.0, 1.05]) {
        const candidate: AlignmentTransform = {
          offsetX: ox,
          offsetY: oy,
          scale: sc,
          rotation: 0,
        };
        const userData = drawNormalized(userImg, w, h, candidate);
        const userEdges = computeSobelEdges(toGrayscale(userData.data), w, h);
        const score = computeEdgeCorrelation(userEdges, officialEdges, w, 0, h);
        if (score > bestScore) {
          bestScore = score;
          best = candidate;
        }
      }
    }
  }

  // Fine pass around best
  const coarse = { ...best };
  for (let ox = coarse.offsetX - 2; ox <= coarse.offsetX + 2; ox += 1) {
    for (let oy = coarse.offsetY - 2; oy <= coarse.offsetY + 2; oy += 1) {
      const candidate: AlignmentTransform = {
        ...coarse,
        offsetX: ox,
        offsetY: oy,
      };
      const userData = drawNormalized(userImg, w, h, candidate);
      const userEdges = computeSobelEdges(toGrayscale(userData.data), w, h);
      const score = computeEdgeCorrelation(userEdges, officialEdges, w, 0, h);
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
  }

  return best;
}
