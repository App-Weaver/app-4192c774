"use client";

import type { PsaCertData } from "@/lib/types";

export interface SampleSlabPair {
  id: "legit-charizard" | "fake-umbreon";
  title: string;
  subtitle: string;
  cert: PsaCertData;
  userPhotoDataUrl: string;
  officialPhotoDataUrl: string;
}

function drawSampleSlab(options: {
  certNumber: string;
  yearSet: string;
  cardName: string;
  cardNum: string;
  gradeLabel: string;
  gradeNum: string;
  accentColor: string;
  bgTop: string;
  bgBottom: string;
  borderRed: string;
  isCounterfeit?: boolean;
  isHandheldPhoto?: boolean;
}): string {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 768;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Outer backdrop
  ctx.fillStyle = options.isHandheldPhoto ? "#e2e8f0" : "#f8fafc";
  ctx.fillRect(0, 0, 480, 768);

  ctx.save();
  if (options.isHandheldPhoto) {
    ctx.translate(240, 384);
    ctx.rotate(options.isCounterfeit ? 0.018 : 0.008);
    ctx.scale(0.985, 0.985);
    ctx.translate(-240, -384);
  }

  // Acrylic PSA case body
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(24, 18, 432, 732, 22);
  ctx.fill();
  ctx.stroke();

  // Inner frosted rim
  ctx.strokeStyle = options.isCounterfeit ? "#e2e8f0" : "#94a3b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(36, 30, 408, 708, 16);
  ctx.stroke();

  // PSA Flip Label Box
  const labelX = 52;
  const labelY = 46;
  const labelW = 376;
  const labelH = 128;

  ctx.fillStyle = options.borderRed;
  ctx.beginPath();
  ctx.roundRect(labelX, labelY, labelW, labelH, 8);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(labelX + 8, labelY + 8, labelW - 16, labelH - 16, 4);
  ctx.fill();

  // PSA Lighthouse center emblem
  ctx.fillStyle = options.isCounterfeit ? "#f87171" : options.borderRed;
  ctx.fillRect(labelX + labelW / 2 - 26, labelY + 8, 52, 22);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "center";
  ctx.fillText("PSA", labelX + labelW / 2, labelY + 23);

  // Label Typography
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "left";
  ctx.font = options.isCounterfeit ? "bold 15px sans-serif" : "600 14px monospace";
  ctx.fillText(options.yearSet, labelX + 18, labelY + 34);
  ctx.fillText(options.cardName, labelX + 18, labelY + 54);
  ctx.fillText(options.cardNum, labelX + 18, labelY + 74);

  // Grade on right
  ctx.textAlign = "right";
  ctx.font = options.isCounterfeit ? "bold 14px sans-serif" : "700 13px monospace";
  ctx.fillText(options.gradeLabel, labelX + labelW - 18, labelY + 46);
  ctx.font = options.isCounterfeit ? "bold 30px sans-serif" : "700 32px monospace";
  ctx.fillText(options.gradeNum, labelX + labelW - 18, labelY + 78);

  // Cert Number & Barcode bars
  ctx.textAlign = "right";
  ctx.font = "600 13px monospace";
  ctx.fillText(options.certNumber, labelX + labelW - 18, labelY + 106);

  // Barcode lines
  ctx.fillStyle = "#0f172a";
  let bx = labelX + 18;
  for (let i = 0; i < 34; i++) {
    const w = ((i * 7 + Number(options.certNumber[i % options.certNumber.length])) % 3) + 1;
    ctx.fillRect(bx, labelY + 88, w, 22);
    bx += w + 2.6;
  }

  // Card well
  const cardX = options.isCounterfeit ? 66 : 60;
  const cardY = options.isCounterfeit ? 198 : 192;
  const cardW = 360;
  const cardH = 504;

  // Classic Pokemon Yellow / Silver Border
  ctx.fillStyle = options.accentColor;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 14);
  ctx.fill();

  // Inner card surface
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  grad.addColorStop(0, options.bgTop);
  grad.addColorStop(1, options.bgBottom);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(cardX + 16, cardY + 16, cardW - 32, cardH - 32, 8);
  ctx.fill();

  // Card Header
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(options.cardName.split(" ")[0], cardX + 30, cardY + 50);
  ctx.textAlign = "right";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(options.isCounterfeit ? "310 HP" : "120 HP", cardX + cardW - 30, cardY + 50);

  // Holo Artwork Window
  const artGrad = ctx.createRadialGradient(
    cardX + cardW / 2,
    cardY + 165,
    18,
    cardX + cardW / 2,
    cardY + 165,
    140
  );
  artGrad.addColorStop(0, "#fef08a");
  artGrad.addColorStop(0.55, options.bgTop);
  artGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = artGrad;
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cardX + 30, cardY + 66, cardW - 60, 196, 8);
  ctx.fill();
  ctx.stroke();

  // Stylized geometric Pokemon silhouette / holo star pattern
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.beginPath();
  ctx.arc(cardX + cardW / 2, cardY + 164, options.isCounterfeit ? 44 : 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = options.bgBottom;
  ctx.beginPath();
  ctx.arc(cardX + cardW / 2, cardY + 164, 24, 0, Math.PI * 2);
  ctx.fill();

  // Holo stars
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  const stars = [
    [90, 105],
    [270, 118],
    [115, 220],
    [255, 210],
    [185, 92],
  ];
  for (const [sx, sy] of stars) {
    ctx.beginPath();
    ctx.arc(cardX + sx, cardY + sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Attack text lines
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(cardX + 34, cardY + 292, cardW - 68, 14);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillRect(cardX + 34, cardY + 320, cardW - 110, 10);
  ctx.fillRect(cardX + 34, cardY + 342, cardW - 88, 10);

  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(cardX + 34, cardY + 388, cardW - 68, 14);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillRect(cardX + 34, cardY + 416, cardW - 130, 10);

  // Subtle camera lighting glare on handheld photo
  if (options.isHandheldPhoto) {
    const glare = ctx.createLinearGradient(0, 0, 480, 768);
    glare.addColorStop(0, "rgba(255,255,255,0.12)");
    glare.addColorStop(0.5, "rgba(255,255,255,0.0)");
    glare.addColorStop(1, "rgba(15,23,42,0.08)");
    ctx.fillStyle = glare;
    ctx.fillRect(24, 18, 432, 732);
  }

  ctx.restore();
  return canvas.toDataURL("image/png");
}

export function buildSampleSlabs(): SampleSlabPair[] {
  const legitOfficial = drawSampleSlab({
    certNumber: "84920145",
    yearSet: "1999 POKEMON GAME",
    cardName: "CHARIZARD-HOLO",
    cardNum: "#4",
    gradeLabel: "MINT",
    gradeNum: "9",
    accentColor: "#facc15",
    bgTop: "#ea580c",
    bgBottom: "#991b1b",
    borderRed: "#c81e2b",
    isCounterfeit: false,
    isHandheldPhoto: false,
  });

  const legitUser = drawSampleSlab({
    certNumber: "84920145",
    yearSet: "1999 POKEMON GAME",
    cardName: "CHARIZARD-HOLO",
    cardNum: "#4",
    gradeLabel: "MINT",
    gradeNum: "9",
    accentColor: "#facc15",
    bgTop: "#ea580c",
    bgBottom: "#991b1b",
    borderRed: "#c81e2b",
    isCounterfeit: false,
    isHandheldPhoto: true,
  });

  const fakeOfficial = drawSampleSlab({
    certNumber: "73619022",
    yearSet: "2021 POKEMON SWSH",
    cardName: "FA/UMBREON VMAX",
    cardNum: "EVOLVING SKIES #215",
    gradeLabel: "GEM MT",
    gradeNum: "10",
    accentColor: "#94a3b8",
    bgTop: "#1e3a8a",
    bgBottom: "#0f172a",
    borderRed: "#c81e2b",
    isCounterfeit: false,
    isHandheldPhoto: false,
  });

  const fakeUser = drawSampleSlab({
    certNumber: "73619022",
    yearSet: "2021 POKEMON SWSH",
    cardName: "FA/UMBREON VMAX",
    cardNum: "EVOLVING SKIES #215",
    gradeLabel: "GEM MT",
    gradeNum: "10",
    accentColor: "#cbd5e1",
    bgTop: "#2563eb",
    bgBottom: "#1e1b4b",
    borderRed: "#f43f5e",
    isCounterfeit: true,
    isHandheldPhoto: true,
  });

  return [
    {
      id: "legit-charizard",
      title: "Sample: Authentic Charizard Holo (PSA 9)",
      subtitle: "High visual similarity match across flip label & card",
      cert: {
        certNumber: "84920145",
        subject: "CHARIZARD-HOLO",
        brand: "POKEMON GAME",
        year: "1999",
        category: "TCG Cards",
        cardNumber: "4",
        grade: "MINT 9",
        labelType: "Lighthouse",
        totalPopulation: 5412,
        populationHigher: 124,
        frontImageUrl: legitOfficial,
        backImageUrl: null,
        psaCertUrl: "https://www.psacard.com/cert/84920145",
        source: "sample",
      },
      userPhotoDataUrl: legitUser,
      officialPhotoDataUrl: legitOfficial,
    },
    {
      id: "fake-umbreon",
      title: "Sample: Suspect Umbreon VMAX (PSA 10)",
      subtitle: "Subtle wrong flip font, off-hue red border & shifted centering",
      cert: {
        certNumber: "73619022",
        subject: "FA/UMBREON VMAX",
        brand: "POKEMON SWSH EVOLVING SKIES",
        year: "2021",
        category: "TCG Cards",
        cardNumber: "215",
        grade: "GEM MT 10",
        labelType: "Lighthouse",
        totalPopulation: 11840,
        populationHigher: 0,
        frontImageUrl: fakeOfficial,
        backImageUrl: null,
        psaCertUrl: "https://www.psacard.com/cert/73619022",
        source: "sample",
      },
      userPhotoDataUrl: fakeUser,
      officialPhotoDataUrl: fakeOfficial,
    },
  ];
}
