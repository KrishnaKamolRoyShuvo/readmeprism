import type { StudioTemplateDefinition } from '../../lib/layoutTypes';
import type { resolveStudioProfile } from '../../lib/studioStore';
import { BentoTemplateCard } from './BentoTemplateCard';
import type { BentoBlock } from './bentoLayout';

export interface BentoGalleryGridProps {
  blocks: BentoBlock[];
  visibleCount: number;
  totalCount: number;
  profile: ReturnType<typeof resolveStudioProfile>;
  favoriteIds?: Set<string>;
  compareIds?: string[];
  onToggleFavorite?: (template: StudioTemplateDefinition) => void;
  onToggleCompare?: (template: StudioTemplateDefinition) => void;
  onOpenPreview: (template: StudioTemplateDefinition) => void;
  onOpenCustomize: (template: StudioTemplateDefinition) => void;
  onSeeMore: () => void;
  onShowAll: () => void;
}

export function BentoGalleryGrid({
  blocks,
  visibleCount,
  totalCount,
  profile,
  favoriteIds,
  compareIds,
  onToggleFavorite,
  onToggleCompare,
  onOpenPreview,
  onOpenCustomize,
  onSeeMore,
  onShowAll,
}: BentoGalleryGridProps) {
  const remaining = Math.max(0, totalCount - visibleCount);
  const nextBatch = Math.min(10, remaining);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-6" data-bento-gallery="true">
        {blocks.map((block) => (
          <section
            key={block.key}
            className="rounded-3xl liquid-glass p-4 sm:p-5"
          >
            <div className={block.gridClass}>
              {block.items.map((item) => (
                <BentoTemplateCard
                  key={item.template.id}
                  template={item.template}
                  profile={profile}
                  variant={item.variant}
                  spanClass={item.spanClass}
                  isFavorite={favoriteIds?.has(item.template.id) ?? false}
                  isCompared={compareIds?.includes(item.template.id) ?? false}
                  onToggleFavorite={onToggleFavorite}
                  onToggleCompare={onToggleCompare}
                  onOpenPreview={onOpenPreview}
                  onOpenCustomize={onOpenCustomize}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl liquid-glass rp-bar-pad">
        <p className="text-xs font-medium text-[#656D76] dark:text-[#8B949E]">
          Showing{' '}
          <strong className="text-[#1F2328] dark:text-[#E6EDF3]">
            {visibleCount}
          </strong>{' '}
          of{' '}
          <strong className="text-[#1F2328] dark:text-[#E6EDF3]">
            {totalCount}
          </strong>{' '}
          unique designs
        </p>
        {remaining > 0 ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onSeeMore}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer"
            >
              See More Designs (+{nextBatch})
            </button>
            <button
              type="button"
              onClick={onShowAll}
              className="liquid-glass-pill px-4 py-2 rounded-xl text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
            >
              Show All ({totalCount})
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-semibold text-[#059669] dark:text-[#00D492]">
            All {totalCount} matching designs displayed
          </span>
        )}
      </div>
    </div>
  );
}
