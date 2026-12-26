import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  STUDIO_TEMPLATES,
  TEMPLATE_CATEGORY_META,
} from '../lib/studioTemplates';
import type { StudioTemplateCategory } from '../lib/layoutTypes';
import { BentoCategoryGlyph } from './bento/BentoCategoryGlyph';

export interface TemplatePickerModalProps {
  open: boolean;
  activeTemplateId: string;
  favoriteIds: string[];
  onToggleFavorite: (templateId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onClose: () => void;
}

export function TemplatePickerModal({
  open,
  activeTemplateId,
  favoriteIds,
  onToggleFavorite,
  onSelectTemplate,
  onClose,
}: TemplatePickerModalProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<StudioTemplateCategory | 'all' | 'favorites'>('all');
  const [surface, setSurface] = useState<'all' | 'dark' | 'light'>('all');

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STUDIO_TEMPLATES.filter((tpl) => {
      if (category === 'favorites' && !favSet.has(tpl.id)) return false;
      if (category !== 'all' && category !== 'favorites' && tpl.category !== category) return false;
      if (surface !== 'all' && tpl.document.surfaceMode !== surface) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.tagline.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      );
    });
  }, [search, category, surface, favSet]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Choose base template"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1080px] max-h-[88vh] flex flex-col rounded-3xl liquid-glass-elevated border border-white/15 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1F2328] dark:text-[#E6EDF3]">
                Choose Base Template
              </h2>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
                Switch layout &amp; theme while keeping your GitHub profile and CV data.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close template picker"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-base font-bold text-[#656D76] dark:text-[#8B949E] hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
            >
              ×
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="search"
              aria-label="Search base templates"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search styles, roles, or keywords..."
              className="flex-1 px-3.5 py-2 rounded-xl text-xs liquid-glass-input text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
            />
            <div className="inline-flex rounded-xl border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden shrink-0">
              {(['all', 'dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSurface(mode)}
                  className={`px-3 py-1.5 text-[11px] font-semibold capitalize cursor-pointer transition ${
                    surface === mode
                      ? 'bg-[#6366F1] text-white'
                      : 'text-[#656D76] dark:text-[#8B949E] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                category === 'all'
                  ? 'bg-[#6366F1] text-white'
                  : 'border border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E] hover:border-[#6366F1]/50'
              }`}
            >
              All ({STUDIO_TEMPLATES.length})
            </button>
            <button
              type="button"
              onClick={() => setCategory('favorites')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                category === 'favorites'
                  ? 'bg-amber-500 text-white'
                  : 'border border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E] hover:border-amber-400/60'
              }`}
            >
              ★ Favorites ({favSet.size})
            </button>
            {TEMPLATE_CATEGORY_META.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                  category === cat.id
                    ? 'bg-[#6366F1] text-white'
                    : 'border border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E] hover:border-[#6366F1]/50'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          {matches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D0D7DE] dark:border-[#30363D] py-12 text-center text-xs text-[#656D76] dark:text-[#8B949E]">
              {category === 'favorites'
                ? 'No favorited templates yet. Click ★ on any card to save it here.'
                : 'No templates match your search.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {matches.map((tpl) => {
                const isActive = tpl.id === activeTemplateId;
                const isFav = favSet.has(tpl.id);
                const pal = tpl.document.palette;
                return (
                  <div
                    key={tpl.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onSelectTemplate(tpl.id);
                      onClose();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectTemplate(tpl.id);
                        onClose();
                      }
                    }}
                    className={`group relative flex flex-col gap-2.5 rounded-2xl p-3.5 border transition cursor-pointer ${
                      isActive
                        ? 'border-[#6366F1] bg-[#6366F1]/10 ring-1 ring-[#6366F1]/40'
                        : 'border-black/10 dark:border-white/10 liquid-glass hover:border-[#6366F1]/60'
                    }`}
                  >
                    {/* Visual Wireframe & Palette Swatch */}
                    <div
                      className="rounded-xl p-2.5 space-y-1.5 border"
                      style={{
                        backgroundColor: pal.canvasBg,
                        borderColor: pal.border,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: pal.primary }}
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: pal.accent }}
                          />
                        </div>
                        <span
                          className="text-[9.5px] font-mono font-semibold uppercase"
                          style={{ color: pal.muted }}
                        >
                          {tpl.document.rows.length} rows
                        </span>
                      </div>
                      <div className="space-y-1">
                        {tpl.document.rows.slice(0, 4).map((row) => (
                          <div
                            key={row.id}
                            className={`grid gap-1 ${
                              row.slots.length === 2
                                ? row.layout === '60-40'
                                  ? 'grid-cols-[3fr_2fr]'
                                  : row.layout === '40-60'
                                    ? 'grid-cols-[2fr_3fr]'
                                    : 'grid-cols-2'
                                : 'grid-cols-1'
                            }`}
                          >
                            {row.slots.map((slot) => (
                              <div
                                key={slot.id}
                                className="h-2.5 rounded-sm"
                                style={{
                                  backgroundColor: pal.cardBg,
                                  border: `1px solid ${pal.border}`,
                                }}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${pal.primary}20`, color: pal.primary }}
                        >
                          <BentoCategoryGlyph category={tpl.category} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-xs font-bold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                              {tpl.name}
                            </h3>
                            {isActive && (
                              <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-[#6366F1] text-white shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] capitalize text-[#656D76] dark:text-[#8B949E]">
                            {tpl.document.surfaceMode} · {tpl.density}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={isFav ? `Remove ${tpl.name} from favorites` : `Save ${tpl.name} to favorites`}
                        aria-pressed={isFav}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(tpl.id);
                        }}
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0 cursor-pointer transition ${
                          isFav
                            ? 'text-amber-400 bg-amber-500/15'
                            : 'text-[#656D76] dark:text-[#8B949E] hover:text-amber-400 hover:bg-black/5 dark:hover:bg-white/10'
                        }`}
                      >
                        {isFav ? '★' : '☆'}
                      </button>
                    </div>

                    <p className="text-[11px] leading-snug text-[#656D76] dark:text-[#8B949E] line-clamp-2">
                      {tpl.tagline}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
