
import { PDFDocument, PDFImage, rgb, StandardFonts } from 'pdf-lib';
import { PxCoords, PlacedSignature } from '../types';

export const pxToPdf = (
  { x, yTop, w, h }: PxCoords,
  pagePdfH: number,
  scale: number
): { pdfX: number; pdfY: number; pdfW: number; pdfH: number } => {
  const pdfX = x / scale;
  const pdfW = w / scale;
  const pdfH = h / scale;
  const pdfY = pagePdfH - (yTop / scale) - pdfH;
  return { pdfX, pdfY, pdfW, pdfH };
};

export const pdfToPx = (
  { pdfX, pdfY, pdfW, pdfH }: { pdfX: number; pdfY: number; pdfW: number; pdfH: number },
  pagePdfH: number,
  scale: number
): PxCoords => {
  const x = pdfX * scale;
  const w = pdfW * scale;
  const h = pdfH * scale;
  const yTop = (pagePdfH - pdfY - pdfH) * scale;
  return { x, yTop, w, h };
};

export const generateSignedPdf = async (
  originalBuffer: ArrayBuffer,
  placements: PlacedSignature[]
): Promise<Uint8Array> => {
  // Create a fresh copy of the ArrayBuffer to avoid detachment issues
  // This method creates a completely independent copy
  const uint8Array = new Uint8Array(originalBuffer);
  const bufferCopy = new ArrayBuffer(uint8Array.length);
  new Uint8Array(bufferCopy).set(uint8Array);
  
  const pdfDoc = await PDFDocument.load(bufferCopy);
  const pages = pdfDoc.getPages();

  // Embed fonts once for reuse
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBoldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Cache embedded images to avoid redundant work for same signature asset
  const imageCache: Record<string, PDFImage> = {};

  // Helper function to get Vancouver date/time
  const getVancouverDateTime = (): string => {
    const now = new Date();
    const vancouverTime = new Date(now.toLocaleString("en-US", { timeZone: "America/Vancouver" }));
    return vancouverTime.toLocaleString("en-US", {
      timeZone: "America/Vancouver",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  };

  for (const placement of placements) {
    const page = pages[placement.pageIndex];
    if (!page) continue;

    let signatureImage = imageCache[placement.image];
    if (!signatureImage) {
      const base64Data = placement.image.split(',')[1] || placement.image;
      signatureImage = await pdfDoc.embedPng(base64Data);
      imageCache[placement.image] = signatureImage;
    }

    // Draw the signature image
    page.drawImage(signatureImage, {
      x: placement.pdfX,
      y: placement.pdfY,
      width: placement.pdfW,
      height: placement.pdfH,
    });

    // Draw doctor name and date/time below the signature (outside the signature bounds)
    // Position text below the signature image
    const textY = placement.pdfY - 8; // 8 points below the signature (outside the canvas)
    let currentTextY = textY;

    // Draw doctor name if provided
    if (placement.doctorName && placement.doctorName.trim()) {
      page.drawText(placement.doctorName.trim(), {
        x: placement.pdfX,
        y: currentTextY,
        size: 10,
        color: rgb(0, 0, 0),
        font: helveticaBoldFont,
      });
      currentTextY -= 12; // Move down for next line
    }

    // Draw date/time if enabled
    if (placement.includeDateTime !== false) {
      const dateTimeText = getVancouverDateTime();
      page.drawText(dateTimeText, {
        x: placement.pdfX,
        y: currentTextY,
        size: 8,
        color: rgb(0.4, 0.4, 0.4),
        font: helveticaFont,
      });
    }
  }

  return await pdfDoc.save();
};
