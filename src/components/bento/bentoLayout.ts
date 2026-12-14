import type { StudioTemplateDefinition } from '../../lib/layoutTypes';

export type BentoCardVariant = 'featured-split' | 'compact-top-meta' | 'visual-top-tile';

export interface BentoBlockItem {
  template: StudioTemplateDefinition;
  variant: BentoCardVariant;
  spanClass?: string;
}

export interface BentoBlock {
  key: string;
  gridClass: string;
  items: BentoBlockItem[];
}

export function formatBentoToken(token: string): string {
  return token
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Builds an alternating Module A (6 cards: 2+1+1 / 1+1+2) and Module B (4 cards: 1+1+1+1)
 * Bento sequence matching the architectural rhythm of Supabase's Bento showcase,
 * while guaranteeing zero ragged trailing gaps for any filtered count.
 */
export function buildBentoBlocks(templates: StudioTemplateDefinition[]): BentoBlock[] {
  const blocks: BentoBlock[] = [];
  let i = 0;
  let nextType: 'A' | 'B' = 'A';

  while (i < templates.length) {
    const remaining = templates.length - i;

    if (nextType === 'A' && remaining >= 6) {
      const a = templates.slice(i, i + 6);
      blocks.push({
        key: `bento-a-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[3], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[4], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[5], variant: 'featured-split', spanClass: 'md:col-span-2' },
        ],
      });
      i += 6;
      nextType = 'B';
      continue;
    }

    if (nextType === 'B' && remaining >= 4) {
      const b = templates.slice(i, i + 4);
      blocks.push({
        key: `bento-b-${i}`,
        gridClass: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5',
        items: b.map((tpl) => ({ template: tpl, variant: 'visual-top-tile' })),
      });
      i += 4;
      nextType = 'A';
      continue;
    }

    if (remaining === 5) {
      const a = templates.slice(i, i + 5);
      blocks.push({
        key: `bento-5-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[3], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[4], variant: 'featured-split', spanClass: 'md:col-span-2' },
        ],
      });
      break;
    }

    if (remaining === 4) {
      const b = templates.slice(i, i + 4);
      blocks.push({
        key: `bento-4-${i}`,
        gridClass: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5',
        items: b.map((tpl) => ({ template: tpl, variant: 'visual-top-tile' })),
      });
      break;
    }

    if (remaining === 3) {
      const a = templates.slice(i, i + 3);
      blocks.push({
        key: `bento-3-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
        ],
      });
      break;
    }

    if (remaining === 2) {
      const a = templates.slice(i, i + 2);
      blocks.push({
        key: `bento-2-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-2 gap-3.5',
        items: a.map((tpl) => ({ template: tpl, variant: 'featured-split' })),
      });
      break;
    }

    // remaining === 1
    blocks.push({
      key: `bento-1-${i}`,
      gridClass: 'grid grid-cols-1 gap-3.5',
      items: [{ template: templates[i], variant: 'featured-split' }],
    });
    break;
  }

  return blocks;
}
