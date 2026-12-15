import { useRef, useState, type PointerEvent } from 'react';
import type { MediaCropConfig, MediaFrameStyle } from '../../lib/layoutTypes';

export interface MediaCropPreviewProps {
  dataUrl: string;
  altText: string;
  crop: MediaCropConfig;
  frameStyle: MediaFrameStyle;
  primaryColor: string;
  accentColor: string;
  isGif: boolean;
  onChangePan: (panX: number, panY: number) => void;
}

const ASPECT_CLASSES: Record<MediaCropConfig['aspect'], string> = {
  auto: 'h-[146px] w-full',
  '1:1': 'aspect-square w-[146px]',
  '4:5': 'aspect-[4/5] w-[124px]',
  '16:9': 'aspect-video w-full',
  '21:9': 'aspect-[21/9] w-full',
};

export function MediaCropPreview({
  dataUrl,
  altText,
  crop,
  frameStyle,
  primaryColor,
  accentColor,
  isGif,
  onChangePan,
}: MediaCropPreviewProps) {
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    width: number;
    height: number;
  } | null>(null);

  const clampPct = (val: number) => Math.max(0, Math.min(100, Math.round(val)));

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: crop.panX,
      panY: crop.panY,
      width: Math.max(40, rect.width),
      height: Math.max(40, rect.height),
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dxPct = ((e.clientX - start.x) / start.width) * 100;
    const dyPct = ((e.clientY - start.y) / start.height) * 100;
    // Dragging right/down shifts focal point left/up for natural canvas feel
    onChangePan(clampPct(start.panX - dxPct), clampPct(start.panY - dyPct));
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
    }
    dragStartRef.current = null;
    setDragging(false);
  };

  const zoom = Math.max(1, Math.min(2.5, crop.zoom || 1));
  const aspectClass = ASPECT_CLASSES[crop.aspect] ?? ASPECT_CLASSES.auto;

  const frameClass =
    frameStyle === 'circle'
      ? 'rounded-full'
      : frameStyle === 'rounded'
        ? 'rounded-xl'
        : frameStyle === 'polaroid'
          ? 'rounded-md bg-white p-2 pb-5 shadow-md'
          : frameStyle === 'glow-border'
            ? 'rounded-xl'
            : 'rounded-none';

  const frameInlineStyle =
    frameStyle === 'glow-border'
      ? {
          boxShadow: `0 0 0 2px ${primaryColor}, 0 0 18px ${accentColor}66`,
        }
      : undefined;

  return (
    <div className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#EEF1F5] dark:bg-[#090C12] p-3 flex flex-col items-center gap-2">
      <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#656D76] dark:text-[#8B949E]">
        <span>Drag image to pan focal point</span>
        <span>
          {zoom.toFixed(2)}× · {crop.panX}%/{crop.panY}%
        </span>
      </div>

      <div className="w-full flex items-center justify-center min-h-[154px]">
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={frameInlineStyle}
          className={`relative overflow-hidden select-none touch-none ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          } ${frameStyle === 'circle' ? 'aspect-square w-[144px]' : aspectClass} ${frameClass}`}
        >
          <div
            className={`relative w-full h-full overflow-hidden ${
              frameStyle === 'circle'
                ? 'rounded-full'
                : frameStyle === 'polaroid'
                  ? 'rounded-sm'
                  : ''
            }`}
          >
            <img
              src={dataUrl}
              alt={altText}
              draggable={false}
              className="w-full h-full object-cover pointer-events-none transition-transform duration-75"
              style={{
                objectPosition: `${crop.panX}% ${crop.panY}%`,
                transform: `scale(${zoom})`,
                transformOrigin: `${crop.panX}% ${crop.panY}%`,
              }}
            />

            {/* Subtle alignment grid shown while dragging */}
            {dragging && (
              <div className="pointer-events-none absolute inset-0 border border-white/40">
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
              </div>
            )}
          </div>

          {frameStyle === 'polaroid' && (
            <span className="pointer-events-none absolute inset-x-2 bottom-1 text-center text-[9.5px] font-medium text-neutral-600 truncate">
              {altText || 'Snapshot'}
            </span>
          )}
        </div>
      </div>

      {isGif && frameStyle === 'none' && zoom === 1 && (
        <p className="text-[10px] text-emerald-700 dark:text-emerald-400 text-center">
          Unframed 1.0× GIF uses native full-width Camo passthrough in README exports.
        </p>
      )}
    </div>
  );
}
