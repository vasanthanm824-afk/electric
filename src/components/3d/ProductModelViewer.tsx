'use client';

import { useEffect, useState } from 'react';
import { Box, Eye, Maximize2, RotateCcw, Smartphone } from 'lucide-react';

interface ProductModelViewerProps {
  glbUrl: string | null;
  usdzUrl: string | null;
  arEnabled: boolean;
  placement?: 'floor' | 'wall' | 'ceiling';
  productName: string;
}

export function ProductModelViewer({
  glbUrl,
  usdzUrl,
  arEnabled,
  placement = 'floor',
  productName,
}: ProductModelViewerProps) {
  const [viewerReady, setViewerReady] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  useEffect(() => {
    if (!viewerReady || scriptLoaded) return;
    if (typeof window === 'undefined') return;
    if (customElements.get('model-viewer')) {
      setScriptLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.type = 'module';
    script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js';
    script.onload = () => setScriptLoaded(true);
    document.head.appendChild(script);
  }, [viewerReady, scriptLoaded]);

  if (!glbUrl && !usdzUrl) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-volt-orange" />
          <span className="font-display text-sm font-bold text-volt-navy">
            Interactive 3D &amp; AR Preview
          </span>
        </div>
        {!viewerReady && (
          <button
            type="button"
            onClick={() => setViewerReady(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-volt-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-volt-surface transition"
          >
            <Eye className="h-3.5 w-3.5" />
            Load 3D Viewer
          </button>
        )}
      </div>

      {!viewerReady ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 px-4 text-center">
          <Box className="h-8 w-8 text-volt-navy/60 mb-2" />
          <p className="text-xs font-medium text-slate-700">
            3D assets load on demand to keep page speed fast.
          </p>
          <button
            type="button"
            onClick={() => setViewerReady(true)}
            className="mt-3 rounded-lg bg-volt-orange px-4 py-2 text-xs font-semibold text-white hover:bg-volt-orange-hover transition"
          >
            Open 3D / AR View
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative h-72 w-full overflow-hidden rounded-xl bg-slate-100 border border-slate-200">
            {scriptLoaded ? (
              // @ts-expect-error model-viewer custom element
              <model-viewer
                src={glbUrl ?? undefined}
                ios-src={usdzUrl ?? undefined}
                alt={`3D model of ${productName}`}
                ar={arEnabled ? true : undefined}
                ar-modes="webxr scene-viewer quick-look"
                ar-placement={placement === 'wall' ? 'wall' : 'floor'}
                camera-controls
                auto-rotate
                shadow-intensity="1"
                style={{ width: '100%', height: '100%' }}
              >
                {arEnabled && (
                  <button
                    slot="ar-button"
                    type="button"
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-volt-orange px-3.5 py-2 text-xs font-bold text-white shadow-lg"
                  >
                    <Smartphone className="h-4 w-4" />
                    View in My Room (AR)
                  </button>
                )}
              {/* @ts-expect-error close custom element */}
              </model-viewer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                Loading interactive 3D engine...
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <RotateCcw className="h-3.5 w-3.5" /> Drag to rotate • Scroll/pinch to zoom
            </span>
            <span className="inline-flex items-center gap-1">
              <Maximize2 className="h-3.5 w-3.5" /> AR preview is visual only (not an installation measurement)
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
