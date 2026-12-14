import type { StudioTemplateDefinition } from '../../lib/layoutTypes';
import type { resolveStudioProfile } from '../../lib/studioStore';
import { BentoTemplateCard } from './BentoTemplateCard';
import type { BentoBlock } from './bentoLayout';

export interface BentoGalleryGridProps {
  blocks: BentoBlock[];
  visibleCount: number;
  totalCount: number;
  profile: ReturnType<typeof resolveStudioProfile>;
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
  onOpenPreview,
  onOpenCustomize,
  onSeeMore,
  onShowAll,
}: BentoGalleryGridProps) {
  const remaining = Math.max(0, totalCount - visibleCount);
  const nextBatch = Math.min(10, remaining);

  return (
    <div className="space-y-6">
      <div className="space-y-6" data-bento-gallery="true">
        {blocks.map((block) => (
          <section
            key={block.key}
            className="rounded-[20px] border border-[#D0D7DE]/80 dark:border-white/[0.08] bg-[#F6F8FA]/80 dark:bg-[#101113]/92 p-3.5 sm:p-4"
          >
            <div className={block.gridClass}>
              {block.items.map((item) => (
                <BentoTemplateCard
                  key={item.template.id}
                  template={item.template}
                  profile={profile}
                  variant={item.variant}
                  spanClass={item.spanClass}
                  onOpenPreview={onOpenPreview}
                  onOpenCustomize={onOpenCustomize}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-[16px] border border-[#D0D7DE]/80 dark:border-white/[0.08] bg-white/85 dark:bg-[#101113]/92 backdrop-blur-md px-5 py-4">
        <p className="text-xs font-medium text-[#57606A] dark:text-[#8E9299]">
          Showing{' '}
          <strong className="text-[#1F2328] dark:text-[#F4F4F5]">
            {visibleCount}
          </strong>{' '}
          of{' '}
          <strong className="text-[#1F2328] dark:text-[#F4F4F5]">
            {totalCount}
          </strong>{' '}
          unique designs
        </p>
        {remaining > 0 ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onSeeMore}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1F2328] dark:bg-white text-white dark:text-[#101113] hover:opacity-90 transition cursor-pointer"
            >
              See More Designs (+{nextBatch})
            </button>
            <button
              type="button"
              onClick={onShowAll}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-white/15 text-[#1F2328] dark:text-[#F4F4F5] hover:border-[#6366F1]/60 transition cursor-pointer"
            >
              Show All ({totalCount})
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            All {totalCount} matching designs displayed
          </span>
        )}
      </div>
    </div>
  );
}
