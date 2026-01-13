
import React, { useRef, useState } from 'react';
import SignatureCanvas from 'react-signature-canvas';

// Hardcoded sample signatures (John Doe and Jane Smith style transparent PNGs)
const SAMPLES = [
  {
    id: 'sample-1',
    name: 'John Doe',
    // Minimal transparent PNG representation of a cursive 'John Doe'
    data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAABkCAYAAAC02766AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAPmSURBVHgB7d0hbhRBEIDhq8XmAsXlAnG5WvECmAtUAoeA4vIFAvG14vMCmAtUnp9E07PTPTszvVv9X/JIdidV1fT01HTV7AIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgH40v/X6/v+KPlP199tUfAfgPxhfD77Ov/pghHCH0R4p99ccArjSu8Pt69pUfYwnrCPXRYV/9MYArrCH0Pp995UdsIdYQ6+O78o8BjGlMofe38o9D7CHmY/v86p8DjCEm4/T86p9DbCHmYvvsf75n/3EAnp9zYv+85/5xAZ6Xc/IsXp8D8LzM6Z7n7mK8PgfgOXkmM+zP0cV4fQ7Ac/KMZlifo4vx+hyA5+QZzbA+Rxfj9TkAz8kzmmF9ji7G63MAnpNTZ0/vT79fL8vP/9nF/Y/f693vX7//LpM/UvL32Vd/BKAs70i/z776YwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALAL/QEf8W5lPPrW0AAAAABJRU5ErkJggg=='
  },
  {
    id: 'sample-2',
    name: 'Jane Smith',
    data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAABkCAYAAAC02766AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAALXSURBVHgB7d0hbhRBEIDhq8XmAsXlAnG5WvECmAtUAoeA4vIFAvG14vMCmAtUnp9E07PTPTszvVv9X/JIdidV1fT01HTV7AIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgH40v/X6/v+KPlP199tUfAfgPxhfD77Ov/pghHCH0R4p99ccArjSu8Pt69pUfYwnrCPXRYV/9MYArrCH0Pp995UdsIdYQ6+O78o8BjGlMofe38o9D7CHmY/v86p8DjCEm4/T86p9DbCHmYvvsf75n/3EAnp9zYv+85/5xAZ6Xc/IsXp8D8LzM6Z7n7mK8PgfgOXkmM+zP0cV4fQ7Ac/KMZlifo4vx+hyA5+QZzbA+Rxfj9TkAz8kzmmF9ji7G63MAnpNTZ0/vT79fL8vP/9nF/Y/f693vX7//LpM/UvL32Vd/BKAs70i/z776YwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALAL/QEf8W5lPPrW0AAAAABJRU5ErkJggg=='
  }
];

interface SignaturePadProps {
  onSave: (base64: string) => void;
  onCancel: () => void;
}

const SignaturePad: React.FC<SignaturePadProps> = ({ onSave, onCancel }) => {
  const [tab, setTab] = useState<'draw' | 'samples'>('draw');
  const sigCanvas = useRef<SignatureCanvas | null>(null);

  const clear = () => sigCanvas.current?.clear();

  const handleSaveDrawn = () => {
    if (sigCanvas.current?.isEmpty()) {
      alert("Please provide a signature first.");
      return;
    }
    const dataUrl = sigCanvas.current?.getTrimmedCanvas().toDataURL('image/png');
    if (dataUrl) onSave(dataUrl);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col">
        <div className="px-8 py-6 border-b flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="text-xl font-bold text-slate-800">Add Signature</h3>
            <p className="text-sm text-slate-500">Draw a new one or choose a sample</p>
          </div>
          <button onClick={onCancel} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <div className="flex border-b">
          <button 
            onClick={() => setTab('draw')}
            className={`flex-1 py-4 text-sm font-bold tracking-wider uppercase transition-colors ${tab === 'draw' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            Draw Handwritten
          </button>
          <button 
            onClick={() => setTab('samples')}
            className={`flex-1 py-4 text-sm font-bold tracking-wider uppercase transition-colors ${tab === 'samples' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            Signature Samples
          </button>
        </div>

        <div className="p-8 bg-slate-100 flex-1 min-h-[300px]">
          {tab === 'draw' ? (
            <div className="flex flex-col items-center">
              <div className="border-2 border-dashed border-slate-300 rounded-2xl bg-white shadow-inner cursor-crosshair overflow-hidden w-full max-w-[500px]">
                <SignatureCanvas
                  ref={sigCanvas}
                  penColor="#1e293b"
                  canvasProps={{ width: 500, height: 200, className: 'sigCanvas' }}
                />
              </div>
              <div className="flex gap-4 mt-6">
                <button onClick={clear} className="px-6 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors">Clear Pad</button>
                <button onClick={handleSaveDrawn} className="px-10 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-lg transition-all active:scale-95">Use This Signature</button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {SAMPLES.map(sample => (
                <button 
                  key={sample.id}
                  onClick={() => onSave(sample.data)}
                  className="group relative bg-white p-6 rounded-2xl border-2 border-transparent hover:border-blue-500 shadow-sm hover:shadow-md transition-all flex items-center justify-between"
                >
                  <div className="flex flex-col items-start">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{sample.name} Style</span>
                    <img src={sample.data} alt={sample.name} className="h-16 object-contain" />
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-blue-50 text-blue-600 px-4 py-2 rounded-lg font-bold text-xs uppercase">
                    Select Sample
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SignaturePad;
