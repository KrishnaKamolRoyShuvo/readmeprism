import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { StudioTemplateDefinition } from '../../lib/layoutTypes';
import { compileLayoutDocument } from '../../lib/layoutCompiler';
import type { resolveStudioProfile } from '../../lib/studioStore';
import LayoutCanvasPreview from '../LayoutCanvasPreview';
import { BentoCategoryGlyph, BentoIconBadge } from './BentoCategoryGlyph';
import { formatBentoToken, type BentoCardVariant } from './bentoLayout';

export interface BentoTemplateCardProps {
  template: StudioTemplateDefinition;
  profile: ReturnType<typeof resolveStudioProfile>;
  variant: BentoCardVariant;
  spanClass?: string;
  isFavorite?: boolean;
  isCompared?: boolean;
  onToggleFavorite?: (template: StudioTemplateDefinition) => void;
  onToggleCompare?: (template: StudioTemplateDefinition) => void;
  onOpenPreview: (template: StudioTemplateDefinition) => void;
  onOpenCustomize: (template: StudioTemplateDefinition) => void;
}

function PreviewSkeleton({
  canvasBg,
  accentHex,
  surfaceMode,
}: {
  canvasBg: string;
  accentHex: string;
  surfaceMode: 'dark' | 'light';
}) {
  const barBg =
    surfaceMode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const subtleBg =
    surfaceMode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.05)';
  return (
    <div
      aria-hidden="true"
      className="w-full h-full rounded-xl p-3 flex flex-col gap-2.5 border border-black/5 dark:border-white/10"
      style={{ backgroundColor: canvasBg }}
    >
      <div
        className="w-2/5 h-2.5 rounded-full opacity-75"
        style={{ backgroundColor: accentHex }}
      />
      <div
        className="w-3/4 h-5 rounded-md"
        style={{ backgroundColor: barBg }}
      />
      <div
        className="w-1/2 h-2.5 rounded-full"
        style={{ backgroundColor: subtleBg }}
      />
      <div className="mt-1 grid grid-cols-2 gap-2 flex-1 min-h-[56px]">
        <div className="rounded-lg" style={{ backgroundColor: subtleBg }} />
        <div className="rounded-lg" style={{ backgroundColor: subtleBg }} />
      </div>
    </div>
  );
}

export const BentoTemplateCard = memo(function BentoTemplateCard({
  template,
  profile,
  variant,
  spanClass = '',
  isFavorite = false,
  isCompared = false,
  onToggleFavorite,
  onToggleCompare,
  onOpenPreview,
  onOpenCustomize,
}: BentoTemplateCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  // Strictly false during SSR so dist/templates/index.html stays ultra-light
  const [inView, setInView] = useState(false);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const previewDoc = useMemo(
    () => ({
      ...template.document,
      animation: {
        ...template.document.animation,
        enabled: isActive && template.document.animation.enabled,
      },
    }),
    [template.document, isActive]
  );

  const compiled = useMemo(
    () => (inView ? compileLayoutDocument(profile, previewDoc) : null),
    [inView, profile, previewDoc]
  );

  const accentHex = template.document.palette.primary;
  const chromeLabel =
    template.document.cardChrome && template.document.cardChrome !== 'default'
      ? formatBentoToken(template.document.cardChrome)
      : template.document.surfaceMode === 'dark'
        ? 'Midnight Surface'
        : 'Daylight Surface';
  const motionLabel =
    template.document.animation.borderEffect !== 'none'
      ? formatBentoToken(template.document.animation.borderEffect)
      : template.animationLevel === 'vivid'
        ? 'Animated SVG'
        : 'Clean Hairline';

  const cardShell = `rp-gallery-card-cv glow-card group relative flex flex-col rounded-2xl liquid-glass overflow-hidden cursor-pointer transition-all duration-200 hover:border-[#6366F1]/55 hover:shadow-[0_18px_46px_-16px_rgba(99,102,241,0.38)] ${spanClass}`;

  const hoverHandlers = {
    onMouseEnter: () => setIsActive(true),
    onMouseLeave: () => setIsActive(false),
    onFocus: () => setIsActive(true),
    onBlur: () => setIsActive(false),
  };

  const renderPreview = () =>
    compiled ? (
      <LayoutCanvasPreview bundle={compiled} doc={previewDoc} compact />
    ) : (
      <PreviewSkeleton
        canvasBg={template.document.palette.canvasBg}
        accentHex={accentHex}
        surfaceMode={template.document.surfaceMode}
      />
    );

  const favoriteButton = onToggleFavorite ? (
    <button
      type="button"
      aria-label={
        isFavorite
          ? `Remove ${template.name} from favorites`
          : `Save ${template.name} to favorites`
      }
      aria-pressed={Boolean(isFavorite)}
      onClick={(e) => {
        e.stopPropagation();
        onToggleFavorite(template);
      }}
      className={`absolute top-3 right-3 z-20 w-8 h-8 rounded-full flex items-center justify-center text-sm leading-none transition cursor-pointer liquid-glass-pill ${
        isFavorite
          ? 'text-amber-400 border-amber-400/50 bg-amber-500/15'
          : 'text-[#656D76] dark:text-[#8B949E] hover:text-amber-400 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
      }`}
    >
      {isFavorite ? '★' : '☆'}
    </button>
  ) : null;

  const floatingActions = (
    <div
      className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 rounded-xl liquid-glass-elevated p-1 shadow-lg opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 sm:focus-within:opacity-100 sm:focus-within:translate-y-0 transition-all duration-200"
      onClick={(e) => e.stopPropagation()}
    >
      {onToggleCompare && (
        <button
          type="button"
          aria-pressed={Boolean(isCompared)}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCompare(template);
          }}
          className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            isCompared
              ? 'bg-[#059669] text-white'
              : 'text-[#1F2328] dark:text-[#E6EDF3] hover:bg-[#059669]/12 dark:hover:bg-[#00D492]/12'
          }`}
        >
          {isCompared ? '✓ Comparing' : 'Compare'}
        </button>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenPreview(template);
        }}
        className="min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer whitespace-nowrap"
      >
        Preview
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenCustomize(template);
        }}
        className="min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:bg-[#6366F1]/10 transition cursor-pointer whitespace-nowrap"
      >
        Customize
      </button>
    </div>
  );

  /* --- Layout 1: Featured Split (md:col-span-2 horizontal 5/7 seamless split) --- */
  if (variant === 'featured-split') {
    return (
      <article
        ref={cardRef}
        role="button"
        tabIndex={0}
        {...hoverHandlers}
        onClick={() => onOpenPreview(template)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenPreview(template);
          }
        }}
        aria-label={`Preview ${template.name}`}
        className={`${cardShell} md:h-[340px]`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-12 h-full">
          {/* Left Metadata & 3 Checkmark Specs */}
          <div className="sm:col-span-5 flex flex-col justify-between p-5 sm:p-6 z-10 gap-4">
            <div className="space-y-3">
              <BentoIconBadge accentHex={accentHex}>
                <BentoCategoryGlyph category={template.category} />
              </BentoIconBadge>
              <div className="space-y-1.5">
                <h3 className="text-[16px] font-semibold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] leading-snug">
                  {template.name}
                </h3>
                <p className="text-[12px] leading-relaxed text-[#656D76] dark:text-[#8B949E] line-clamp-3">
                  {template.tagline}
                </p>
              </div>
            </div>

            <ul className="space-y-1.5 text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
              <li className="flex items-center gap-2">
                <span style={{ color: accentHex }}>✓</span>
                <span>{template.document.surfaceMode === 'dark' ? 'Dark Mode Canvas' : 'Light Mode Canvas'}</span>
              </li>
              <li className="flex items-center gap-2">
                <span style={{ color: accentHex }}>✓</span>
                <span>{chromeLabel}</span>
              </li>
              <li className="flex items-center gap-2">
                <span style={{ color: accentHex }}>✓</span>
                <span>{motionLabel}</span>
              </li>
            </ul>
          </div>

          {/* Right Seamless Mask-Blended Live SVG Stage */}
          <div className="sm:col-span-7 relative h-[220px] sm:h-full overflow-hidden flex items-center justify-center p-4">
            <div
              className="pointer-events-none absolute inset-0 opacity-75"
              style={{
                background: `radial-gradient(circle at 56% 48%, ${accentHex}24, transparent 70%)`,
              }}
            />
            <div className="relative w-full h-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent_100%)]">
              <div className="origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
                {renderPreview()}
              </div>
            </div>
          </div>
        </div>
        {floatingActions}
        {favoriteButton}
      </article>
    );
  }

  /* --- Layout 2: Compact Top Meta (md:col-span-1 centered header + seamless lower stage) --- */
  if (variant === 'compact-top-meta') {
    return (
      <article
        ref={cardRef}
        role="button"
        tabIndex={0}
        {...hoverHandlers}
        onClick={() => onOpenPreview(template)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenPreview(template);
          }
        }}
        aria-label={`Preview ${template.name}`}
        className={`${cardShell} md:h-[340px]`}
      >
        <div className="px-5 sm:px-6 pt-5 pb-3 text-center flex flex-col items-center gap-1.5 z-10">
          <BentoIconBadge accentHex={accentHex} size="sm">
            <BentoCategoryGlyph category={template.category} />
          </BentoIconBadge>
          <h3 className="text-[14.5px] font-semibold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] truncate w-full mt-0.5">
            {template.name}
          </h3>
          <p className="text-[11.5px] leading-snug text-[#656D76] dark:text-[#8B949E] line-clamp-2">
            {template.tagline}
          </p>
        </div>

        <div className="relative h-[205px] md:h-auto md:flex-1 overflow-hidden px-4 pt-1">
          <div
            className="pointer-events-none absolute inset-0 opacity-75"
            style={{
              background: `radial-gradient(circle at 50% 42%, ${accentHex}22, transparent 72%)`,
            }}
          />
          <div className="relative h-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_68%,transparent_100%)]">
            <div className="origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
              {renderPreview()}
            </div>
          </div>
        </div>
        {floatingActions}
        {favoriteButton}
      </article>
    );
  }

  /* --- Layout 3: Visual Top Tile (4-col bottom strip — unified top-meta + lower preview) --- */
  return (
    <article
      ref={cardRef}
      role="button"
      tabIndex={0}
      {...hoverHandlers}
      onClick={() => onOpenPreview(template)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenPreview(template);
        }
      }}
      aria-label={`Preview ${template.name}`}
      className={`${cardShell} md:h-[316px]`}
    >
      <div className="px-5 pt-4 pb-2.5 text-center flex flex-col items-center gap-1.5 z-10">
        <BentoIconBadge accentHex={accentHex} size="sm">
          <BentoCategoryGlyph category={template.category} />
        </BentoIconBadge>
        <h3 className="text-[14.5px] font-semibold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] truncate w-full mt-0.5">
          {template.name}
        </h3>
        <p className="text-[11.5px] leading-snug text-[#656D76] dark:text-[#8B949E] line-clamp-2">
          {template.tagline}
        </p>
      </div>

      <div className="relative h-[185px] md:h-auto md:flex-1 overflow-hidden px-4 pt-1">
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${accentHex}24, transparent 72%)`,
          }}
        />
        <div className="relative h-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_68%,transparent_100%)]">
          <div className="origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
            {renderPreview()}
          </div>
        </div>
      </div>
      {floatingActions}
      {favoriteButton}
    </article>
  );
});
