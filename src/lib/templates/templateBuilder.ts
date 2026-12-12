import type {
  BadgeColorMode,
  FontPresetId,
  HeaderAlign,
  SurfaceMode,
} from '../types';
import {
  DEFAULT_TYPOGRAPHY,
  type AnimationConfig,
  type CardChromeStyle,
  type LayoutRow,
  type RowLayoutKind,
  type StudioPalette,
  type StudioTemplateCategory,
  type StudioTemplateDefinition,
  type WidgetNode,
  type WidgetType,
} from '../layoutTypes';

export interface CompactTemplateSpec {
  id: string;
  name: string;
  tagline: string;
  category: StudioTemplateCategory;
  tags: string[];
  animationLevel: 'vivid' | 'subtle' | 'static';
  density: 'compact' | 'balanced' | 'portfolio';
  featured?: boolean;
  surfaceMode: SurfaceMode;
  exportDualTheme?: boolean;
  badgeColorMode: BadgeColorMode;
  alignment: HeaderAlign;
  cardChrome?: CardChromeStyle;
  palette: StudioPalette;
  fontId: FontPresetId;
  cardRadius?: number;
  sectionGap?: number;
  fontScale?: number;
  letterSpacing?: number;
  animation: AnimationConfig;
  rows: LayoutRow[];
}

export function w(
  id: string,
  type: WidgetType,
  variant: string,
  extra?: Partial<WidgetNode>
): WidgetNode {
  return {
    id,
    type,
    variant,
    showHeading: type !== 'hero' && type !== 'socials' && type !== 'media-banner',
    ...extra,
  };
}

export function row(id: string, layout: RowLayoutKind, slots: WidgetNode[]): LayoutRow {
  return { id, layout, slots };
}

export function darkPalette(
  primary: string,
  accent: string,
  overrides?: Partial<StudioPalette>
): StudioPalette {
  return {
    canvasBg: '#0D1117',
    cardBg: '#161B22',
    border: '#30363D',
    text: '#E6EDF3',
    muted: '#8B949E',
    primary,
    accent,
    badgeLabelBg: '#21262D',
    accentMode: 'gradient',
    gradientAngle: 135,
    ...overrides,
  };
}

export function lightPalette(
  primary: string,
  accent: string,
  overrides?: Partial<StudioPalette>
): StudioPalette {
  return {
    canvasBg: '#FFFFFF',
    cardBg: '#F6F8FA',
    border: '#D0D7DE',
    text: '#1F2328',
    muted: '#57606A',
    primary,
    accent,
    badgeLabelBg: '#1F2328',
    accentMode: 'gradient',
    gradientAngle: 135,
    ...overrides,
  };
}

export function buildTemplateDefinition(
  spec: CompactTemplateSpec
): StudioTemplateDefinition {
  return {
    id: spec.id,
    name: spec.name,
    tagline: spec.tagline,
    category: spec.category,
    tags: spec.tags,
    animationLevel: spec.animationLevel,
    density: spec.density,
    featuredInCarousel: spec.featured,
    document: {
      id: `doc-${spec.id}`,
      name: spec.name,
      templateId: spec.id,
      surfaceMode: spec.surfaceMode,
      exportDualTheme: Boolean(spec.exportDualTheme),
      badgeColorMode: spec.badgeColorMode,
      alignment: spec.alignment,
      cardChrome: spec.cardChrome ?? 'default',
      palette: spec.palette,
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: spec.fontId,
        fontScale: spec.fontScale ?? DEFAULT_TYPOGRAPHY.fontScale,
        letterSpacing: spec.letterSpacing ?? DEFAULT_TYPOGRAPHY.letterSpacing,
        cardRadius: spec.cardRadius ?? DEFAULT_TYPOGRAPHY.cardRadius,
        sectionGap: spec.sectionGap ?? DEFAULT_TYPOGRAPHY.sectionGap,
      },
      animation: {
        ...spec.animation,
        borderRadius:
          spec.animation.borderRadius ??
          spec.cardRadius ??
          DEFAULT_TYPOGRAPHY.cardRadius,
      },
      rows: spec.rows,
    },
  };
}
