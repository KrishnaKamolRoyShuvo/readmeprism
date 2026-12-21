import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { LayoutDocument } from '../lib/layoutTypes';
import type { ClonedLayoutResult } from '../lib/screenshotLayoutCloner';

export interface ScreenshotClonerCardProps {
  onApplyLayout: (doc: LayoutDocument) => void;
}

export function ScreenshotClonerCard({ onApplyLayout }: ScreenshotClonerCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ClonedLayoutResult | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleClear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please choose a PNG, JPG, or WEBP screenshot.');
      e.target.value = '';
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const { cloneLayoutFromScreenshot } = await import('../lib/geminiClient');
      const cloned = await cloneLayoutFromScreenshot(file);
      setResult(cloned);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not analyze that screenshot. Please try another PNG or JPG.'
      );
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleApply = () => {
    if (!result) return;
    onApplyLayout(result.document);
    handleClear();
  };

  return (
    <div className="rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
          Clone From Screenshot
        </span>
        {result && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
              result.source === 'ai'
                ? 'bg-[#6366F1]/12 dark:bg-[#818CF8]/15 text-[#6366F1] dark:text-[#818CF8] border-[#6366F1]/35'
                : 'bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492] border-[#059669]/35 dark:border-[#00D492]/35'
            }`}
          >
            {result.source === 'ai' ? 'AI Vision' : 'Local Fallback'}
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Upload profile screenshot to clone layout"
        onChange={handleFileChange}
        className="hidden"
      />

      {!result && (
        <div className="space-y-1.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
            className="w-full py-2 px-3 rounded-lg text-[11.5px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] bg-white dark:bg-[#161B22] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 disabled:opacity-55 transition cursor-pointer"
          >
            {loading ? 'Analyzing layout & palette...' : 'Clone Layout from Screenshot'}
          </button>
          <p className="text-[10.5px] text-[#656D76] dark:text-[#8B949E] leading-snug">
            Upload a PNG/JPG/WEBP profile screenshot. Uses AI Vision with automatic local color fallback.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-2.5">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded layout screenshot preview"
              className="w-full h-24 object-cover object-top rounded-lg border border-[#D0D7DE] dark:border-[#30363D]"
            />
          )}

          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['Canvas', result.detectedPalette.canvasBg],
                ['Card', result.detectedPalette.cardBg],
                ['Primary', result.detectedPalette.primary],
                ['Accent', result.detectedPalette.accent],
              ] as const
            ).map(([label, hex]) => (
              <div key={label} className="space-y-0.5 text-center">
                <div
                  className="h-5 rounded border border-black/10 dark:border-white/15"
                  style={{ backgroundColor: hex }}
                  title={`${label}: ${hex}`}
                />
                <div className="text-[9.5px] font-mono text-[#656D76] dark:text-[#8B949E] truncate">
                  {label}
                </div>
              </div>
            ))}
          </div>

          <p className="text-[10.5px] text-[#656D76] dark:text-[#8B949E] leading-snug">
            {result.summary}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApply}
              className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white cursor-pointer"
            >
              Apply Cloned Layout
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E] hover:border-rose-500/40 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
