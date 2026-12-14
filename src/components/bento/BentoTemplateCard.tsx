import { memo, useMemo } from 'react';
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
  onOpenPreview: (template: StudioTemplateDefinition) => void;
  onOpenCustomize: (template: StudioTemplateDefinition) => void;
}

export const BentoTemplateCard = memo(function BentoTemplateCard({
  template,
  profile,
  variant,
  spanClass = '',
  onOpenPreview,
  onOpenCustomize,
}: BentoTemplateCardProps) {
  const compiled = useMemo(
    () => compileLayoutDocument(profile, template.document),
    [profile, template.document]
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

  const cardShell = `glow-card group relative flex flex-col rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/75 backdrop-blur-md overflow-hidden cursor-pointer transition-all duration-200 hover:border-[#6366F1]/60 hover:bg-white/90 dark:hover:bg-[#161B22]/90 hover:shadow-[0_14px_38px_-18px_rgba(99,102,241,0.45)] ${spanClass}`;

  const floatingActions = (
    <div
      className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/85 dark:bg-[#0D1117]/88 backdrop-blur-md p-1 shadow-lg opacity-100 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 sm:focus-within:opacity-100 sm:focus-within:translate-y-0 transition-all duration-200"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenPreview(template);
        }}
        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer whitespace-nowrap"
      >
        Preview
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenCustomize(template);
        }}
        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:bg-[#6366F1]/10 transition cursor-pointer whitespace-nowrap"
      >
        Customize
      </button>
    </div>
  );

  /* --- Layout 1: Featured Split (md:col-span-2 horizontal 5/7 seamless split) --- */
  if (variant === 'featured-split') {
    return (
      <article
        role="button"
        tabIndex={0}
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
          <div className="sm:col-span-5 flex flex-col justify-between p-6 z-10 gap-4">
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

            <ul className="space-y-1.5 text-[11.5px] text-[#57606A] dark:text-[#8B949E]">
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
          <div className="sm:col-span-7 relative h-[220px] sm:h-full overflow-hidden flex items-center justify-center p-3.5">
            <div
              className="pointer-events-none absolute inset-0 opacity-75"
              style={{
                background: `radial-gradient(circle at 56% 48%, ${accentHex}24, transparent 70%)`,
              }}
            />
            <div className="relative w-full h-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_62%,transparent_100%)]">
              <div className="origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
                <LayoutCanvasPreview
                  bundle={compiled}
                  doc={template.document}
                  compact
                />
              </div>
            </div>
          </div>
        </div>
        {floatingActions}
      </article>
    );
  }

  /* --- Layout 2: Compact Top Meta (md:col-span-1 centered header + seamless lower stage) --- */
  if (variant === 'compact-top-meta') {
    return (
      <article
        role="button"
        tabIndex={0}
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
        <div className="px-5 pt-5 pb-2.5 text-center flex flex-col items-center gap-1.5 z-10">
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

        <div className="relative h-[205px] md:h-auto md:flex-1 overflow-hidden px-3 pt-1">
          <div
            className="pointer-events-none absolute inset-0 opacity-75"
            style={{
              background: `radial-gradient(circle at 50% 42%, ${accentHex}22, transparent 72%)`,
            }}
          />
          <div className="relative h-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent_100%)]">
            <div className="origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
              <LayoutCanvasPreview
                bundle={compiled}
                doc={template.document}
                compact
              />
            </div>
          </div>
        </div>
        {floatingActions}
      </article>
    );
  }

  /* --- Layout 3: Visual Top Tile (4-col bottom strip) --- */
  return (
    <article
      role="button"
      tabIndex={0}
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
      <div className="relative h-[182px] w-full overflow-hidden px-3.5 pt-3.5">
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${accentHex}24, transparent 72%)`,
          }}
        />
        <div className="relative h-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_58%,transparent_100%)]">
          <div className="origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
            <LayoutCanvasPreview
              bundle={compiled}
              doc={template.document}
              compact
            />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-end p-5 pt-1 z-10 space-y-1">
        <h3 className="text-[14.5px] font-semibold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] truncate">
          {template.name}
        </h3>
        <p className="text-[12px] leading-snug text-[#656D76] dark:text-[#8B949E] line-clamp-2">
          {template.tagline}
        </p>
      </div>
      {floatingActions}
    </article>
  );
});
