import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  ArrowRight,
  Image as ImageIcon,
  RotateCcw,
  ScanLine,
  Sliders,
} from 'lucide-react';
import type { ClonedLayoutResult } from '../lib/screenshotLayoutCloner';
import { deepClone, studioUrl, updateStudioState } from '../lib/studioStore';

export default function ScreenshotUploadStudio() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<ClonedLayoutResult | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFileName(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload a PNG, JPG, or WEBP screenshot.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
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
          : 'Could not analyze that screenshot. Please try another PNG, JPG, or WEBP image.'
      );
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const applyAndNavigate = (route: 'customize' | 'preview') => {
    if (!result) return;
    updateStudioState((prev) => ({
      ...prev,
      baseDocument: deepClone(result.document),
      activeDocument: deepClone(result.document),
    }));
    window.location.href = studioUrl(route);
  };

  const rowCount = result?.document.rows.length ?? 0;
  const widgetCount = result
    ? result.document.rows.reduce((sum, row) => sum + row.slots.length, 0)
    : 0;

  return (
    <div
      id="screenshot-uploader"
      className="w-full max-w-3xl mx-auto rounded-3xl liquid-glass rp-panel-pad space-y-6 text-left"
    >
      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed rp-panel-pad text-center transition ${
          dragging
            ? 'border-[#6366F1] bg-[#6366F1]/10'
            : 'border-black/15 dark:border-white/15 bg-white/35 dark:bg-black/20'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          aria-label="Upload layout screenshot (PNG, JPG, or WEBP)"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <ScanLine className="w-7 h-7 mx-auto text-[#6366F1] dark:text-[#818CF8] mb-2.5" />
        <p className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
          {loading
            ? 'Analyzing layout rows and color palette...'
            : fileName && result
              ? `Analyzed: ${fileName}`
              : 'Drop a PNG, JPG, or WEBP profile screenshot here'}
        </p>
        <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-1 mb-4">
          Uses AI layout vision with automatic local color fallback. Screenshots are never stored.
        </p>

        <button
          type="button"
          disabled={loading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-55 transition cursor-pointer"
        >
          <ImageIcon className="w-4 h-4" />
          <span>{loading ? 'Analyzing Screenshot...' : result ? 'Choose Another Screenshot' : 'Choose Screenshot'}</span>
        </button>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 font-semibold underline cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Dismiss</span>
          </button>
        </div>
      )}

      {/* Cloned Layout Preview & Actions */}
      {result && (
        <div className="space-y-5 border-t border-black/10 dark:border-white/10 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                Detected Layout Summary
              </p>
              <p className="text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
                {rowCount} rows · {widgetCount} widgets · {result.document.surfaceMode} surface
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                result.source === 'ai'
                  ? 'bg-[#6366F1]/12 dark:bg-[#818CF8]/15 text-[#6366F1] dark:text-[#818CF8] border-[#6366F1]/35'
                  : 'bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492] border-[#059669]/35 dark:border-[#00D492]/35'
              }`}
            >
              {result.source === 'ai' ? 'AI Vision' : 'Local Fallback'}
            </span>
          </div>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded layout screenshot preview"
              className="w-full max-h-64 object-cover object-top rounded-2xl border border-black/10 dark:border-white/15"
            />
          )}

          {/* Detected Palette Swatches */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(
              [
                ['Canvas', result.detectedPalette.canvasBg],
                ['Card', result.detectedPalette.cardBg],
                ['Primary', result.detectedPalette.primary],
                ['Accent', result.detectedPalette.accent],
              ] as const
            ).map(([label, hex]) => (
              <div
                key={label}
                className="rounded-xl border border-black/10 dark:border-white/12 bg-white/35 dark:bg-black/20 p-2.5 flex items-center gap-2.5"
              >
                <span
                  className="w-7 h-7 rounded-lg border border-black/10 dark:border-white/15 shrink-0"
                  style={{ backgroundColor: hex }}
                />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                    {label}
                  </div>
                  <div className="text-[10px] font-mono text-[#656D76] dark:text-[#8B949E] truncate">
                    {hex}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            {result.summary}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => applyAndNavigate('customize')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Open in Customization Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyAndNavigate('preview')}
              className="liquid-glass-pill inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
            >
              <span>Preview Cloned README</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-medium text-[#656D76] dark:text-[#8B949E] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer ml-auto"
            >
              Upload Another Screenshot
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
