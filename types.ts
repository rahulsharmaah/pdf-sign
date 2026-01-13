
export interface SignaturePlacement {
  pdfX: number;      // Points (PDF units, bottom-left origin)
  pdfY: number;      // Points
  pdfW: number;      // Points
  pdfH: number;      // Points
}

export interface PlacedSignature extends SignaturePlacement {
  id: string;
  pageIndex: number; // 0-based
  image: string;     // base64
  doctorName?: string; // Doctor name to display below signature
  includeDateTime?: boolean; // Whether to include date/time
}

export interface PdfDimensions {
  width: number;     // Points
  height: number;    // Points
}

export interface PxCoords {
  x: number;
  yTop: number;
  w: number;
  h: number;
}
