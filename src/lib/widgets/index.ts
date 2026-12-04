import type { WidgetType } from '../layoutTypes';
import {
  renderAboutWidget,
  renderHeroWidget,
  renderMediaBannerWidget,
  renderSocialsWidget,
  renderStatusWidget,
} from './identityWidgets';
import {
  renderContribGraphWidget,
  renderContribHeatmapWidget,
  renderLangRadarWidget,
  renderStatsWidget,
  renderStreakWidget,
  renderTopLangsWidget,
} from './metricsWidgets';
import {
  renderJourneyWidget,
  renderProjectsWidget,
  renderSkillsWidget,
} from './showcaseWidgets';
import type { WidgetRenderContext, WidgetRenderOutput } from './svgPrimitives';

export type WidgetRendererFn = (ctx: WidgetRenderContext) => WidgetRenderOutput;

const WIDGET_RENDERERS: Record<WidgetType, WidgetRendererFn> = {
  hero: renderHeroWidget,
  socials: renderSocialsWidget,
  about: renderAboutWidget,
  skills: renderSkillsWidget,
  projects: renderProjectsWidget,
  journey: renderJourneyWidget,
  stats: renderStatsWidget,
  streak: renderStreakWidget,
  'contrib-graph': renderContribGraphWidget,
  'contrib-heatmap': renderContribHeatmapWidget,
  'lang-radar': renderLangRadarWidget,
  'top-langs': renderTopLangsWidget,
  status: renderStatusWidget,
  'media-banner': renderMediaBannerWidget,
};

/**
 * Routes any LayoutDocument WidgetNode to its width-aware animated renderer.
 */
export function renderWidget(ctx: WidgetRenderContext): WidgetRenderOutput {
  const renderer = WIDGET_RENDERERS[ctx.widget.type];
  return renderer(ctx);
}

export {
  getSlotWidth,
  makeSvgUid,
  resolveSurfacePalette,
  type WidgetRenderContext,
  type WidgetRenderOutput,
} from './svgPrimitives';