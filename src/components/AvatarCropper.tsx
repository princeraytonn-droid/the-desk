"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type PointerEvent } from "react";

const VIEW = 280; // on-screen crop circle size
const OUT = 512;  // saved image size

export default function AvatarCropper({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (blob: Blob) => void }) {
  const [src] = useState(() => URL.createObjectURL(file));
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => () => URL.revokeObjectURL(src), [src]);

  // base scale makes the image just cover the circle
  const base = nat ? Math.max(VIEW / nat.w, VIEW / nat.h) : 1;
  const scale = base * zoom;
  const dw = (nat?.w ?? 0) * scale, dh = (nat?.h ?? 0) * scale;
  const clamp = (x: number, y: number) => ({
    x: Math.min(0, Math.max(VIEW - dw, x)),
    y: Math.min(0, Math.max(VIEW - dh, y)),
  });

  const onLoad = () => {
    const i = imgRef.current!;
    const n = { w: i.naturalWidth, h: i.naturalHeight };
    setNat(n);
    const b = Math.max(VIEW / n.w, VIEW / n.h);
    setPos({ x: (VIEW - n.w * b) / 2, y: (VIEW - n.h * b) / 2 });
  };

  const changeZoom = (z: number) => {
    if (!nat) return;
    // keep the centre of the circle fixed while zooming
    const cx = (VIEW / 2 - pos.x) / scale, cy = (VIEW / 2 - pos.y) / scale;
    const s = base * z;
    setZoom(z);
    const nx = VIEW / 2 - cx * s, ny = VIEW / 2 - cy * s;
    setPos({ x: Math.min(0, Math.max(VIEW - nat.w * s, nx)), y: Math.min(0, Math.max(VIEW - nat.h * s, ny)) });
  };

  const down = (e: PointerEvent) => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; };
  const move = (e: PointerEvent) => { const d = drag.current; if (d) setPos(clamp(d.px + e.clientX - d.x, d.py + e.clientY - d.y)); };
  const up = () => { drag.current = null; };

  const save = () => {
    if (!nat) return;
    const c = document.createElement("canvas");
    c.width = c.height = OUT;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    const k = OUT / VIEW;
    ctx.drawImage(imgRef.current!, pos.x * k, pos.y * k, dw * k, dh * k);
    c.toBlob((b) => b && onDone(b), "image/jpeg", 0.9);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Adjust photo" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl border rule bg-ink p-6">
        <div className="eyebrow">Profile photo</div>
        <h2 className="headline mt-1 text-xl">Adjust your photo</h2>
        <p className="mt-1 text-xs text-muted">Drag to reposition. Use the slider to zoom.</p>
        <div
          className="relative mx-auto mt-5 cursor-grab touch-none overflow-hidden rounded-full bg-panel active:cursor-grabbing"
          style={{ width: VIEW, height: VIEW }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        >
          <img ref={imgRef} src={src} alt="" draggable={false} onLoad={onLoad}
            className="pointer-events-none absolute left-0 top-0 max-w-none select-none"
            style={{ width: dw || undefined, height: dh || undefined, transform: `translate(${pos.x}px, ${pos.y}px)`, visibility: nat ? "visible" : "hidden" }} />
        </div>
        <label className="mt-5 flex items-center gap-3 text-xs text-muted">
          <span>Zoom</span>
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} className="w-full accent-orange" aria-label="Zoom" />
        </label>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn" onClick={save} disabled={!nat}>Use photo</button>
        </div>
      </div>
    </div>
  );
}
