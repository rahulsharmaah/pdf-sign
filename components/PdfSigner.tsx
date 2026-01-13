
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { Rnd } from 'react-rnd';
import { PlacedSignature, PdfDimensions } from '../types';
import { pxToPdf, pdfToPx, generateSignedPdf } from '../services/pdfUtils';
import SignaturePad from './SignaturePad';

// Set worker source - using the exact version that react-pdf expects (3.11.174)
// Using unpkg CDN with the correct version
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js`;

interface PdfSignerProps {
  file: ArrayBuffer;
  onClose: () => void;
}

const PdfSigner: React.FC<PdfSignerProps> = ({ file, onClose }) => {
  const [numPages, setNumPages] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1.1); // Default zoom at 110%
  const [scrollToPage, setScrollToPage] = useState<number | null>(null);
  const [pageDimensions, setPageDimensions] = useState<Map<number, PdfDimensions>>(new Map());
  const [renderedWidth, setRenderedWidth] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  
  const [isCapturing, setIsCapturing] = useState(false);
  const [placedSignatures, setPlacedSignatures] = useState<PlacedSignature[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [draggedSignature, setDraggedSignature] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Store a safe copy of the file for export (won't be detached by react-pdf)
  const originalFileCopy = useMemo(() => {
    // Create a deep copy of the ArrayBuffer to prevent detachment issues
    return file.slice(0);
  }, [file]);

  // Use a memoized version of the file to prevent unnecessary re-renders of react-pdf
  const memoizedFile = useMemo(() => file, [file]);

  // Get scale for a specific page
  const getPageScale = useCallback((pageNum: number) => {
    const dims = pageDimensions.get(pageNum);
    if (!dims || !renderedWidth) return 1;
    return renderedWidth / dims.width;
  }, [pageDimensions, renderedWidth]);

  // Count signatures that are actually placed on pages
  const placedCount = useMemo(() => {
    return placedSignatures.filter(sig => sig.pageIndex >= 0).length;
  }, [placedSignatures]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setLoadError(null);
  };

  const onDocumentLoadError = (error: Error) => {
    console.error('PDF Load Error:', error);
    setLoadError(error.message || "Failed to load PDF.");
  };

  const onPageLoadSuccess = (page: any, pageNumber: number) => {
    const { width, height } = page.getViewport({ scale: 1 });
    setPageDimensions(prev => {
      const newMap = new Map(prev);
      newMap.set(pageNumber, { width, height });
      return newMap;
    });
  };

  // Update rendered width when zoom changes or on mount
  useEffect(() => {
    const updateWidth = () => {
      const container = document.getElementById('pdf-container');
      if (container) {
        const targetWidth = (container.clientWidth || 600) * 0.8 * zoom;
        setRenderedWidth(targetWidth);
      }
    };
    
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [zoom]);

  // Get Vancouver date/time string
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

  const handleAddSignature = (base64: string) => {
    setIsCapturing(false);
    
    // Create a new signature and add it to sidebar only (not placed on page yet)
    // Use pageIndex: -1 to indicate it's in the sidebar but not placed
    const newSignature: PlacedSignature = {
      id: `sig-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      image: base64,
      pageIndex: -1, // -1 means in sidebar, not placed on page
      pdfX: 0,
      pdfY: 0,
      pdfW: 100,
      pdfH: 50,
      doctorName: 'GREG HART', // Default doctor name
      includeDateTime: true // Include date/time by default
    };
    setPlacedSignatures(prev => [...prev, newSignature]);
  };

  const handleDuplicateSignature = (signatureId: string) => {
    const sig = placedSignatures.find(s => s.id === signatureId);
    if (!sig) return;
    
    // Create a duplicate with a new ID, keeping it in sidebar (pageIndex: -1)
    const duplicate: PlacedSignature = {
      id: `sig-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      image: sig.image,
      pageIndex: -1, // Keep in sidebar
      pdfX: 0,
      pdfY: 0,
      pdfW: sig.pdfW,
      pdfH: sig.pdfH,
      doctorName: sig.doctorName || 'GREG HART',
      includeDateTime: sig.includeDateTime !== false
    };
    setPlacedSignatures(prev => [...prev, duplicate]);
  };

  const updatePlacement = (id: string, updates: Partial<PlacedSignature>) => {
    setPlacedSignatures(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const deletePlacement = (id: string) => {
    setPlacedSignatures(prev => prev.filter(s => s.id !== id));
  };

  const handleDragStart = useCallback((e: React.DragEvent, signatureId: string) => {
    setDraggedSignature(signatureId);
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('text/plain', signatureId);
    
    // Create a drag image preview (optimized - only if needed)
    const sig = placedSignatures.find(s => s.id === signatureId);
    if (sig) {
      const img = new Image();
      img.src = sig.image;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 120;
        canvas.height = 60;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // White background
          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, 120, 60);
          // Border
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 2;
          ctx.strokeRect(1, 1, 118, 58);
          // Draw signature
          ctx.drawImage(img, 10, 5, 100, 50);
          e.dataTransfer.setDragImage(canvas, 60, 30);
        }
      };
    }
  }, [placedSignatures]);

  const handleDragEnd = useCallback(() => {
    setDraggedSignature(null);
    if (dragOverTimeoutRef.current) {
      clearTimeout(dragOverTimeoutRef.current);
    }
    setIsDraggingOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    isDraggingOverRef.current = false;
    setIsDraggingOver(false);
    
    if (dragOverTimeoutRef.current) {
      clearTimeout(dragOverTimeoutRef.current);
    }
    
    if (!draggedSignature || pageDimensions.size === 0) {
      setDraggedSignature(null);
      return;
    }

    const container = document.getElementById('pdf-container');
    if (!container) {
      setDraggedSignature(null);
      return;
    }

    // Find which page was dropped on by checking all page elements
    const allPages = container.querySelectorAll('.react-pdf__Page');
    let targetPage: Element | null = null;
    let targetPageIndex = -1;
    let pageRect: DOMRect | null = null;

    for (let i = 0; i < allPages.length; i++) {
      const page = allPages[i];
      const rect = page.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        targetPage = page;
        targetPageIndex = i;
        pageRect = rect;
        break;
      }
    }

    if (!targetPage || !pageRect || targetPageIndex === -1) {
      setDraggedSignature(null);
      return;
    }

    // Calculate drop position relative to the PDF page
    const dropX = e.clientX - pageRect.left;
    const dropY = e.clientY - pageRect.top;

    // Check if drop is within the PDF page bounds
    if (dropX < 0 || dropY < 0 || dropX > pageRect.width || dropY > pageRect.height) {
      setDraggedSignature(null);
      return;
    }

    // Find the signature being dragged
    const sig = placedSignatures.find(s => s.id === draggedSignature);
    if (!sig) {
      setDraggedSignature(null);
      return;
    }

    // Get dimensions for the target page
    const targetPageDims = pageDimensions.get(targetPageIndex + 1);
    if (!targetPageDims) {
      setDraggedSignature(null);
      return;
    }

    const pageScale = getPageScale(targetPageIndex + 1);

    // Convert screen coordinates to PDF coordinates
    const coords = pxToPdf(
      { 
        x: dropX - (sig.pdfW * pageScale / 2), 
        yTop: dropY - (sig.pdfH * pageScale / 2), 
        w: sig.pdfW * pageScale, 
        h: sig.pdfH * pageScale 
      },
      targetPageDims.height,
      pageScale
    );

    // Create a new signature placement at the drop location
    const newSignature: PlacedSignature = {
      id: `sig-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      image: sig.image,
      pageIndex: targetPageIndex,
      pdfX: coords.pdfX,
      pdfY: coords.pdfY,
      pdfW: sig.pdfW,
      pdfH: sig.pdfH,
      doctorName: sig.doctorName || 'GREG HART', // Use existing or default
      includeDateTime: sig.includeDateTime !== false
    };

    setPlacedSignatures(prev => [...prev, newSignature]);
    setDraggedSignature(null);
  }, [draggedSignature, pageDimensions, getPageScale, placedSignatures]);

  // Throttle drag over to reduce re-renders
  const dragOverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isDraggingOverRef = useRef(false);
  
  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    
    // Only update state if it changed to avoid unnecessary re-renders
    if (!isDraggingOverRef.current) {
      isDraggingOverRef.current = true;
      setIsDraggingOver(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    // Only set to false if we're leaving the container itself, not a child
    if (e.currentTarget === e.target) {
      if (dragOverTimeoutRef.current) {
        clearTimeout(dragOverTimeoutRef.current);
      }
      isDraggingOverRef.current = false;
      setIsDraggingOver(false);
    }
  }, []);

  const handleExport = async () => {
    // Filter to only include signatures that are actually placed on pages (pageIndex >= 0)
    const placedOnPages = placedSignatures.filter(sig => sig.pageIndex >= 0);
    
    if (placedOnPages.length === 0) {
      alert("No signatures placed on the PDF yet. Drag signatures from the sidebar to place them.");
      return;
    }
    
    setIsExporting(true);
    try {
      // Use the safe copy to avoid detached ArrayBuffer errors
      // The generateSignedPdf function will create its own copy internally
      // Only export signatures that are placed on pages
      const signedBytes = await generateSignedPdf(originalFileCopy, placedOnPages);
      // Create blob from Uint8Array - using type assertion to satisfy TypeScript
      const blob = new Blob([signedBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'signed_document.pdf';
      link.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error(err);
      alert(`Error generating PDF: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-white overflow-hidden">
      {/* Navbar */}
      <header className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700 shadow-lg z-10 shrink-0">
        <div className="flex items-center gap-4">
          <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-full transition-colors text-slate-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
          </button>
          <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-400">SignEase PDF</h2>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center bg-slate-700 rounded-xl p-1">
            <button onClick={() => setZoom(Math.max(0.3, zoom - 0.1))} className="px-3 py-1 hover:bg-slate-600 rounded-lg transition-colors">-</button>
            <span className="px-4 text-xs font-bold w-12 text-center">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(Math.min(3.0, zoom + 0.1))} className="px-3 py-1 hover:bg-slate-600 rounded-lg transition-colors">+</button>
          </div>

          <button 
            onClick={() => setIsCapturing(true)}
            className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all shadow-lg active:scale-95"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Add Signature
          </button>
          
          <button 
            onClick={handleExport}
            disabled={placedCount === 0 || isExporting}
            className={`flex items-center gap-2 px-8 py-2 rounded-xl font-bold transition-all shadow-lg ${placedCount === 0 || isExporting ? 'bg-slate-700 text-slate-500 opacity-50 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700 text-white active:scale-95'}`}
          >
            {isExporting ? (
               <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : 'Finish & Download'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-72 bg-slate-800 border-r border-slate-700 p-6 flex flex-col gap-8 shrink-0 overflow-y-auto no-scrollbar">
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[2px] mb-4">Document Info</label>
            <div className="bg-slate-900/50 p-3 rounded-2xl border border-slate-700">
              <div className="text-sm font-bold text-center mb-3">
                <span className="text-slate-400">Total Pages:</span> <span className="text-white">{numPages || '-'}</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[2px] mb-4">Page Navigation</label>
            <div className="bg-slate-900/50 p-3 rounded-2xl border border-slate-700 space-y-3">
              {/* First/Last page buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (numPages) {
                      const firstPageElement = document.querySelector(`[data-page-number="1"]`);
                      if (firstPageElement) {
                        firstPageElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }
                  }}
                  className="flex-1 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1"
                  disabled={!numPages}
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                  </svg>
                  First
                </button>
                <button
                  onClick={() => {
                    if (numPages) {
                      const lastPageElement = document.querySelector(`[data-page-number="${numPages}"]`);
                      if (lastPageElement) {
                        lastPageElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }
                  }}
                  className="flex-1 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1"
                  disabled={!numPages}
                >
                  Last
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              
              {/* Direct page navigation */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Go to:</span>
                <input
                  type="number"
                  min="1"
                  max={numPages || 1}
                  placeholder="Page #"
                  className="flex-1 bg-slate-800 text-white text-xs font-bold rounded px-2 py-1.5 border border-slate-600 focus:border-blue-500 focus:outline-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const pageNum = parseInt(e.currentTarget.value);
                      if (pageNum >= 1 && pageNum <= (numPages || 0)) {
                        const pageElement = document.querySelector(`[data-page-number="${pageNum}"]`);
                        if (pageElement) {
                          pageElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          e.currentTarget.value = '';
                        }
                      }
                    }
                  }}
                />
                <button
                  onClick={(e) => {
                    const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                    const pageNum = parseInt(input.value);
                    if (pageNum >= 1 && pageNum <= (numPages || 0)) {
                      const pageElement = document.querySelector(`[data-page-number="${pageNum}"]`);
                      if (pageElement) {
                        pageElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        input.value = '';
                      }
                    }
                  }}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded-lg text-xs font-bold transition-colors"
                  disabled={!numPages}
                >
                  Go
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1">
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[2px] mb-4">
              Signatures ({placedSignatures.length})
            </label>
            <div className="flex flex-col gap-3">
              {placedSignatures.length === 0 ? (
                <div className="text-center py-10 bg-slate-900/30 rounded-2xl border border-dashed border-slate-700">
                  <p className="text-xs text-slate-500 italic">No signatures yet</p>
                  <p className="text-[10px] text-slate-600 mt-2">Click "Add Signature" to create one</p>
                </div>
              ) : (
                placedSignatures.map((sig, idx) => {
                  const isPlaced = sig.pageIndex >= 0;
                  return (
                    <div 
                      key={sig.id} 
                      draggable
                      onDragStart={(e) => handleDragStart(e, sig.id)}
                      onDragEnd={handleDragEnd}
                      className={`bg-slate-700/50 p-3 rounded-2xl border transition-all cursor-move ${
                        draggedSignature === sig.id 
                          ? 'border-blue-500 bg-slate-600/50 opacity-50' 
                          : 'border-slate-600 hover:border-blue-400'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-bold text-slate-400">
                          {isPlaced ? `PLACED #${(idx + 1).toString().padStart(2, '0')}` : `SIGNATURE #${(idx + 1).toString().padStart(2, '0')}`}
                        </span>
                        <div className="flex items-center gap-1">
                          {!isPlaced && (
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDuplicateSignature(sig.id);
                              }} 
                              className="text-blue-400 hover:text-blue-300 p-1 z-10"
                              title="Duplicate signature"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </button>
                          )}
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              deletePlacement(sig.id);
                            }} 
                            className="text-red-400 hover:text-red-300 p-1 z-10"
                            title="Delete signature"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </div>
                      <div className="bg-white rounded-lg p-2 mb-3 shadow-inner pointer-events-none">
                        <img src={sig.image} alt="Sig" className="h-8 w-full object-contain" />
                      </div>
                      
                      {/* Doctor Name Input */}
                      <div className="mb-2">
                        <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Doctor Name</label>
                        <input
                          type="text"
                          value={sig.doctorName || ''}
                          onChange={(e) => {
                            e.stopPropagation();
                            updatePlacement(sig.id, { doctorName: e.target.value });
                          }}
                          onClick={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          placeholder="Enter doctor name"
                          className="w-full bg-slate-800 text-[10px] text-white rounded px-2 py-1.5 border border-slate-600 focus:border-blue-500 focus:outline-none z-10"
                        />
                      </div>

                      {/* Date/Time Toggle */}
                      <div className="mb-2 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={sig.includeDateTime !== false}
                          onChange={(e) => {
                            e.stopPropagation();
                            updatePlacement(sig.id, { includeDateTime: e.target.checked });
                          }}
                          onClick={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-600 focus:ring-blue-500 z-10"
                          id={`datetime-${sig.id}`}
                        />
                        <label htmlFor={`datetime-${sig.id}`} className="text-[9px] text-slate-400 cursor-pointer" onClick={(e) => e.stopPropagation()}>
                          Include Vancouver Date/Time
                        </label>
                      </div>

                      {isPlaced ? (
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Page:</span>
                          <select 
                            value={sig.pageIndex}
                            onChange={(e) => updatePlacement(sig.id, { pageIndex: parseInt(e.target.value) })}
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                            className="bg-slate-800 text-[10px] font-bold border-none rounded px-2 py-1 flex-1 outline-none text-white z-10"
                          >
                            {Array.from({ length: numPages || 0 }).map((_, i) => (
                              <option key={i} value={i}>Page {i + 1}</option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="mt-2 text-[9px] text-slate-500 text-center italic">
                          Drag to place on PDF
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Viewport */}
        <div 
          id="pdf-container" 
          className={`flex-1 overflow-y-auto bg-slate-900 p-12 no-scrollbar flex flex-col items-center relative ${
            isDraggingOver && draggedSignature ? 'bg-slate-800' : ''
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          {isDraggingOver && draggedSignature && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
              <div className="bg-blue-500/20 border-2 border-dashed border-blue-400 rounded-2xl p-8 backdrop-blur-sm">
                <p className="text-blue-400 font-bold text-lg">Drop signature here</p>
              </div>
            </div>
          )}
          <div className="flex flex-col items-center gap-8 pb-8" style={{ width: renderedWidth || 'auto' }}>
            {loadError ? (
              <div className="bg-slate-800 p-20 text-center rounded-2xl">
                <p className="text-red-400 mb-4">{loadError}</p>
                <button onClick={onClose} className="px-6 py-2 bg-slate-700 rounded-xl text-sm font-bold">Return Home</button>
              </div>
            ) : (
              <Document 
                file={memoizedFile} 
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={<div className="p-40 text-slate-500 font-bold animate-pulse text-center">Loading Document...</div>}
              >
                {numPages && Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => {
                  const pageDims = pageDimensions.get(pageNum);
                  const pageScale = getPageScale(pageNum);
                  
                  // Filter signatures for this page once
                  const pageSignatures = placedSignatures.filter(sig => sig.pageIndex >= 0 && sig.pageIndex === pageNum - 1);
                  
                  return (
                    <div 
                      key={pageNum} 
                      data-page-number={pageNum}
                      className="relative shadow-2xl shadow-black/80 bg-white mb-8" 
                      style={{ width: renderedWidth || 'auto' }}
                    >
                      <Page 
                        pageNumber={pageNum} 
                        width={renderedWidth}
                        onLoadSuccess={(page) => onPageLoadSuccess(page, pageNum)}
                        renderTextLayer={false}
                        renderAnnotationLayer={false}
                        loading={<div className="p-20 text-slate-400 text-center">Loading page {pageNum}...</div>}
                      />
                      
                      {/* Render signatures for this page - optimized for performance */}
                      {pageDims && pageSignatures.map((sig) => {
                          const sigCoords = pdfToPx(sig, pageDims.height, pageScale);
                          
                          return (
                            <React.Fragment key={sig.id}>
                              <Rnd
                                size={{ 
                                  width: sigCoords.w, 
                                  height: sigCoords.h
                                }}
                                position={{ 
                                  x: sigCoords.x, 
                                  y: sigCoords.yTop 
                                }}
                                onDragStop={(e, d) => {
                                  const coords = pxToPdf({ x: d.x, yTop: d.y, w: sig.pdfW * pageScale, h: sig.pdfH * pageScale }, pageDims.height, pageScale);
                                  updatePlacement(sig.id, { pdfX: coords.pdfX, pdfY: coords.pdfY });
                                }}
                                onResizeStop={(e, direction, ref, delta, position) => {
                                  const coords = pxToPdf({ x: position.x, yTop: position.y, w: ref.offsetWidth, h: ref.offsetHeight }, pageDims.height, pageScale);
                                  updatePlacement(sig.id, { pdfX: coords.pdfX, pdfY: coords.pdfY, pdfW: coords.pdfW, pdfH: coords.pdfH });
                                }}
                                bounds="parent"
                                lockAspectRatio={false}
                                className="group z-20"
                                enableResizing={true}
                                disableDragging={false}
                              >
                                <div className="w-full h-full border-2 border-blue-500 bg-blue-500/10 cursor-move relative ring-4 ring-transparent hover:ring-blue-500/20 rounded-sm">
                                  <img src={sig.image} alt="Signature" className="w-full h-full object-contain select-none pointer-events-none" loading="eager" decoding="async" />
                                  
                                  {/* Delete button - Cross mark */}
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deletePlacement(sig.id);
                                    }}
                                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-lg z-30 border-2 border-white"
                                    title="Delete signature"
                                  >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  </button>
                                  
                                  {/* Visual resize handles */}
                                  <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-blue-600 border border-white rounded-full opacity-0 group-hover:opacity-100 shadow-lg"></div>
                                  <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-blue-600 border border-white rounded-full opacity-0 group-hover:opacity-100 shadow-lg"></div>
                                  <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-blue-600 border border-white rounded-full opacity-0 group-hover:opacity-100 shadow-lg"></div>
                                  <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-blue-600 border border-white rounded-full opacity-0 group-hover:opacity-100 shadow-lg"></div>
                                </div>
                              </Rnd>
                              
                              {/* Doctor Name and Date/Time outside signature canvas - positioned below */}
                              {(sig.doctorName || sig.includeDateTime) && (
                                <div 
                                  className="absolute z-10 bg-transparent text-center pointer-events-none"
                                  style={{
                                    left: `${sigCoords.x}px`,
                                    top: `${sigCoords.yTop + sigCoords.h + 2}px`,
                                    width: `${sigCoords.w}px`
                                  }}
                                >
                                  {sig.doctorName && (
                                    <div className="text-[10px] font-semibold text-gray-800 leading-tight whitespace-nowrap">
                                      {sig.doctorName}
                                    </div>
                                  )}
                                  {sig.includeDateTime && (
                                    <div className="text-[8px] text-gray-800 leading-tight whitespace-nowrap">
                                      {getVancouverDateTime()}
                                    </div>
                                  )}
                                </div>
                              )}
                            </React.Fragment>
                          );
                      })}
                    </div>
                  );
                })}
              </Document>
            )}
          </div>
        </div>
      </main>

      {isCapturing && (
        <SignaturePad onSave={handleAddSignature} onCancel={() => setIsCapturing(false)} />
      )}
    </div>
  );
};

export default PdfSigner;
