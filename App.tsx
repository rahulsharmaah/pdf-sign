
import React, { useState } from 'react';
import PdfSigner from './components/PdfSigner';

const App: React.FC = () => {
  const [pdfFile, setPdfFile] = useState<ArrayBuffer | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result instanceof ArrayBuffer) {
          setPdfFile(event.target.result);
        }
      };
      reader.readAsArrayBuffer(file);
    }
  };

  if (pdfFile) {
    return <PdfSigner file={pdfFile} onClose={() => setPdfFile(null)} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-xl w-full">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center p-3 bg-blue-600 rounded-2xl shadow-xl mb-6">
            <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h1 className="text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">SignEase PDF</h1>
          <p className="text-slate-500 text-lg">The professional way to sign and secure your documents.</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-10 transition-all hover:shadow-2xl">
          <label className="flex flex-col items-center justify-center w-full h-64 border-2 border-dashed border-slate-300 rounded-2xl cursor-pointer bg-slate-50 hover:bg-slate-100 hover:border-blue-400 transition-all group">
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <p className="mb-2 text-sm text-slate-700 font-semibold">Click to upload or drag and drop</p>
              <p className="text-xs text-slate-500">PDF documents only</p>
            </div>
            <input 
              type="file" 
              className="hidden" 
              accept=".pdf" 
              onChange={handleFileChange} 
            />
          </label>

          <div className="mt-8 grid grid-cols-3 gap-4">
            <div className="text-center p-3">
              <div className="text-blue-600 font-bold text-xl mb-1">100%</div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Client Side</div>
            </div>
            <div className="text-center p-3 border-x border-slate-100">
              <div className="text-blue-600 font-bold text-xl mb-1">HQ</div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Vector Quality</div>
            </div>
             <div className="text-center p-3">
              <div className="text-blue-600 font-bold text-xl mb-1">Sec</div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">No Cloud</div>
            </div>
          </div>
        </div>

        <footer className="mt-12 text-center text-slate-400 text-sm">
          Protected by local browser encryption. No files leave your device.
        </footer>
      </div>
    </div>
  );
};

export default App;
