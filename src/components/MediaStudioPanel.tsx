import { useEffect, useMemo, useState, type ChangeEvent, type RefObject } from 'react';
import {
  WIDGET_CATALOG,
  type LayoutDocument,
  type MediaAspectPreset,
  type MediaAssetRef,
  type MediaCropConfig,
  type MediaFrameStyle,
} from '../lib/layoutTypes';
import type { StoredMediaRecord } from '../lib/mediaStore';
import { MediaCropPreview } from './media/MediaCropPreview';

export interface MediaStudioPanelProps {
  vaultRecords: StoredMediaRecord[];
  activeDoc: LayoutDocument;
  mediaUploading: boolean;
  mediaMsg: { type: 'ok' | 'err'; text: string } | null;
  mediaInputRef: RefObject<HTMLInputElement | null>;
  onUploadChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onUpdateMedia: (
    id: string,
    patch: Partial<Pick<MediaAssetRef, 'frameStyle' | 'altText' | 'purpose' | 'crop'>>
  ) => void;
  onAssignHeroMedia: (mediaId: string | undefined, position?: 'left' | 'right') => void;
  onSetHeroMediaPosition: (position: 'left' | 'right') => void;
  onInsertMediaRow: (rec: StoredMediaRecord) => void;
  onPairMediaWithRow: (
    rec: StoredMediaRecord,
    rowId: string,
    side: 'left' | 'right'
  ) => void;
  onDeleteVaultItem: (id: string) => void;
}

const ASPECT_OPTIONS: Array<{ id: MediaAspectPreset; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: '1:1', label: '1:1' },
  { id: '4:5', label: '4:5' },
  { id: '16:9', label: '16:9' },
  { id: '21:9', label: '21:9' },
];

const FRAME_OPTIONS: Array<{ id: MediaFrameStyle; label: string }> = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'glow-border', label: 'Glow Border' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'none', label: 'None' },
];

const DEFAULT_CROP: MediaCropConfig = {
  zoom: 1,
  panX: 50,
  panY: 50,
  aspect: 'auto',
};

export function MediaStudioPanel({
  vaultRecords,
  activeDoc,
  mediaUploading,
  mediaMsg,
  mediaInputRef,
  onUploadChange,
  onUpdateMedia,
  onAssignHeroMedia,
  onSetHeroMediaPosition,
  onInsertMediaRow,
  onPairMediaWithRow,
  onDeleteVaultItem,
}: MediaStudioPanelProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [targetRowId, setTargetRowId] = useState<string>('');

  // Auto-select hero media or newest uploaded record
  useEffect(() => {
    if (vaultRecords.length === 0) {
      setSelectedId('');
      return;
    }
    const stillExists = vaultRecords.some((r) => r.ref.id === selectedId);
    if (!stillExists) {
      const heroRec = activeDoc.heroMediaId
        ? vaultRecords.find((r) => r.ref.id === activeDoc.heroMediaId)
        : undefined;
      setSelectedId((heroRec ?? vaultRecords[0]).ref.id);
    }
  }, [vaultRecords, selectedId, activeDoc.heroMediaId]);

  const selectedRecord = useMemo(
    () => vaultRecords.find((r) => r.ref.id === selectedId) ?? vaultRecords[0] ?? null,
    [vaultRecords, selectedId]
  );

  const pairableRows = useMemo(() => {
    return activeDoc.rows
      .filter(
        (r) =>
          r.slots.length === 1 &&
          WIDGET_CATALOG[r.slots[0].type]?.canPairSideBySide
      )
      .map((r) => {
        const w = r.slots[0];
        const meta = WIDGET_CATALOG[w.type];
        return {
          rowId: r.id,
          label: w.title?.trim() || meta?.label || w.type,
        };
      });
  }, [activeDoc.rows]);

  useEffect(() => {
    if (pairableRows.length === 0) {
      setTargetRowId('');
      return;
    }
    if (!pairableRows.some((r) => r.rowId === targetRowId)) {
      setTargetRowId(pairableRows[0].rowId);
    }
  }, [pairableRows, targetRowId]);

  const activeCrop: MediaCropConfig = selectedRecord?.ref.crop ?? DEFAULT_CROP;
  const activeFrame: MediaFrameStyle = selectedRecord?.ref.frameStyle ?? 'rounded';
  const heroSide = activeDoc.heroMediaPosition ?? 'right';
  const isSelectedHero = Boolean(
    selectedRecord && activeDoc.heroMediaId === selectedRecord.ref.id
  );
  const isSelectedGif = Boolean(
    selectedRecord && selectedRecord.ref.mimeType === 'image/gif'
  );

  const updateCrop = (partial: Partial<MediaCropConfig>) => {
    if (!selectedRecord) return;
    onUpdateMedia(selectedRecord.ref.id, {
      crop: {
        ...activeCrop,
        ...partial,
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Private Local Media Vault Header & Upload */}
      <div className="rounded-xl p-3.5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-2.5">
        <div className="font-bold text-[#1F2328] dark:text-[#E6EDF3]">
          Private Local Media Vault
        </div>
        <p className="text-[11px] text-[#656D76] dark:text-[#8B949E]">
          Upload photos, banners, SVGs, or animated GIFs (under 5 MB for GIFs). Files stay 100%
          in your browser’s IndexedDB and bundle into <code>assets/</code> in your ZIP.
        </p>
        <input
          ref={mediaInputRef}
          type="file"
          aria-label="Upload image or GIF to local media vault"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          onChange={onUploadChange}
          className="hidden"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={mediaUploading}
            onClick={() => mediaInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 cursor-pointer"
          >
            {mediaUploading ? 'Optimizing...' : '+ Upload Image or GIF'}
          </button>
          {activeDoc.heroMediaId && (
            <button
              type="button"
              onClick={() => onAssignHeroMedia(undefined)}
              className="px-3 py-2 rounded-xl text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#57606A] dark:text-[#8B949E] hover:border-[#6366F1]/50 cursor-pointer"
            >
              Restore SVG Hero
            </button>
          )}
        </div>
        {mediaMsg && (
          <p
            className={`text-[11px] font-medium ${
              mediaMsg.type === 'ok'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {mediaMsg.text}
          </p>
        )}
      </div>

      {vaultRecords.length === 0 ? (
        <p className="text-center py-6 text-[11.5px] text-[#8B949E]">
          No images or GIFs uploaded yet. Upload one above to crop, frame, and place it.
        </p>
      ) : (
        <div className="space-y-4">
          {/* Vault Asset Picker List */}
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E]">
              Uploaded Assets ({vaultRecords.length})
            </div>
            <div className="space-y-1.5 max-h-[168px] overflow-y-auto pr-0.5">
              {vaultRecords.map((rec) => {
                const isSelected = selectedRecord?.ref.id === rec.ref.id;
                const isHero = activeDoc.heroMediaId === rec.ref.id;
                return (
                  <div
                    key={rec.ref.id}
                    onClick={() => setSelectedId(rec.ref.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(rec.ref.id);
                      }
                    }}
                    className={`rounded-xl p-2 border transition cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-[#6366F1]/10 border-[#6366F1] dark:bg-[#6366F1]/15'
                        : 'bg-[#F6F8FA] dark:bg-[#0D1117] border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/50'
                    }`}
                  >
                    <img
                      src={rec.dataUrl}
                      alt={rec.ref.altText || 'Uploaded media'}
                      className="w-11 h-9 object-cover rounded-lg border border-[#D0D7DE] dark:border-[#30363D] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11.5px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                        {rec.ref.altText || rec.ref.filename}
                      </div>
                      <div className="text-[10px] font-mono text-[#8B949E]">
                        {rec.ref.mimeType.replace('image/', '').toUpperCase()} ·{' '}
                        {Math.max(1, Math.round(rec.ref.sizeBytes / 1024))} KB
                        {isHero ? ' · Hero' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${rec.ref.filename}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteVaultItem(rec.ref.id);
                      }}
                      className="px-2 py-1 rounded-lg text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      Delete
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Asset Interactive Cropper & Placement */}
          {selectedRecord && (
            <div className="rounded-xl p-3.5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E]">
                  Crop, Frame &amp; Place
                </span>
                <button
                  type="button"
                  onClick={() => updateCrop(DEFAULT_CROP)}
                  className="text-[10.5px] font-semibold text-[#6366F1] dark:text-[#A5B4FC] hover:underline cursor-pointer"
                >
                  Reset Crop
                </button>
              </div>

              <MediaCropPreview
                dataUrl={selectedRecord.dataUrl}
                altText={selectedRecord.ref.altText || selectedRecord.ref.filename}
                crop={activeCrop}
                frameStyle={activeFrame}
                primaryColor={activeDoc.palette.primary}
                accentColor={activeDoc.palette.accent}
                isGif={isSelectedGif}
                onChangePan={(panX, panY) => updateCrop({ panX, panY })}
              />

              {/* Zoom & Pan Sliders */}
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10.5px] text-[#57606A] dark:text-[#8B949E]">
                    <span>Zoom</span>
                    <span className="font-mono">{activeCrop.zoom.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Media Zoom"
                    min={1}
                    max={2.5}
                    step={0.05}
                    value={activeCrop.zoom}
                    onChange={(e) => updateCrop({ zoom: Number(e.target.value) })}
                    className="w-full accent-[#6366F1] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10.5px] text-[#57606A] dark:text-[#8B949E]">
                      <span>Pan X</span>
                      <span className="font-mono">{activeCrop.panX}%</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Media Pan X"
                      min={0}
                      max={100}
                      step={1}
                      value={activeCrop.panX}
                      onChange={(e) => updateCrop({ panX: Number(e.target.value) })}
                      className="w-full accent-[#6366F1] cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10.5px] text-[#57606A] dark:text-[#8B949E]">
                      <span>Pan Y</span>
                      <span className="font-mono">{activeCrop.panY}%</span>
                    </div>
                    <input
                      type="range"
                      aria-label="Media Pan Y"
                      min={0}
                      max={100}
                      step={1}
                      value={activeCrop.panY}
                      onChange={(e) => updateCrop({ panY: Number(e.target.value) })}
                      className="w-full accent-[#6366F1] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Aspect Ratio Presets */}
              <div className="space-y-1.5">
                <span className="block text-[10.5px] font-semibold text-[#57606A] dark:text-[#8B949E]">
                  Aspect Ratio
                </span>
                <div className="grid grid-cols-5 gap-1">
                  {ASPECT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateCrop({ aspect: opt.id })}
                      className={`py-1 rounded-lg text-[10.5px] font-semibold border transition cursor-pointer ${
                        activeCrop.aspect === opt.id
                          ? 'bg-[#6366F1] border-[#6366F1] text-white'
                          : 'border-[#D0D7DE] dark:border-[#30363D] text-[#57606A] dark:text-[#8B949E] hover:border-[#6366F1]/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Frame Style Presets */}
              <div className="space-y-1.5">
                <span className="block text-[10.5px] font-semibold text-[#57606A] dark:text-[#8B949E]">
                  Frame Style
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {FRAME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateMedia(selectedRecord.ref.id, { frameStyle: opt.id })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border transition cursor-pointer ${
                        activeFrame === opt.id
                          ? 'bg-[#6366F1] border-[#6366F1] text-white'
                          : 'border-[#D0D7DE] dark:border-[#30363D] text-[#57606A] dark:text-[#8B949E] hover:border-[#6366F1]/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Caption / Alt Text */}
              <div className="space-y-1">
                <label
                  htmlFor="media-alt-input"
                  className="block text-[10.5px] font-semibold text-[#57606A] dark:text-[#8B949E]"
                >
                  Caption / Alt Text
                </label>
                <input
                  id="media-alt-input"
                  type="text"
                  value={selectedRecord.ref.altText ?? ''}
                  onChange={(e) =>
                    onUpdateMedia(selectedRecord.ref.id, { altText: e.target.value })
                  }
                  placeholder="Describe image or add Polaroid caption"
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                />
              </div>

              {/* Placement Controls */}
              <div className="pt-2 border-t border-[#D0D7DE] dark:border-[#30363D] space-y-2.5">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E]">
                  Hero Portrait / GIF Slot
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSelectedHero) onSetHeroMediaPosition('left');
                      else onAssignHeroMedia(selectedRecord.ref.id, 'left');
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      isSelectedHero && heroSide === 'left'
                        ? 'bg-[#6366F1] border-[#6366F1] text-white'
                        : 'border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60'
                    }`}
                  >
                    Hero Left
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isSelectedHero) onSetHeroMediaPosition('right');
                      else onAssignHeroMedia(selectedRecord.ref.id, 'right');
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      isSelectedHero && heroSide === 'right'
                        ? 'bg-[#6366F1] border-[#6366F1] text-white'
                        : 'border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60'
                    }`}
                  >
                    Hero Right
                  </button>
                </div>

                {/* Pair Beside Existing Section */}
                {pairableRows.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <label
                      htmlFor="pair-section-select"
                      className="block text-[10.5px] font-bold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E]"
                    >
                      Pair Beside Section
                    </label>
                    <select
                      id="pair-section-select"
                      value={targetRowId}
                      onChange={(e) => setTargetRowId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                    >
                      {pairableRows.map((r) => (
                        <option key={r.rowId} value={r.rowId}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={!targetRowId}
                        onClick={() => onPairMediaWithRow(selectedRecord, targetRowId, 'left')}
                        className="py-1.5 rounded-lg text-[10.5px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 disabled:opacity-40 cursor-pointer"
                      >
                        Pair Left (40/60)
                      </button>
                      <button
                        type="button"
                        disabled={!targetRowId}
                        onClick={() => onPairMediaWithRow(selectedRecord, targetRowId, 'right')}
                        className="py-1.5 rounded-lg text-[10.5px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 disabled:opacity-40 cursor-pointer"
                      >
                        Pair Right (60/40)
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onInsertMediaRow(selectedRecord)}
                  className="w-full py-2 rounded-xl text-[11.5px] font-semibold bg-[#1F2328] dark:bg-[#E6EDF3] text-white dark:text-[#0D1117] hover:opacity-90 transition cursor-pointer"
                >
                  + Insert Full-Width Media Row
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
