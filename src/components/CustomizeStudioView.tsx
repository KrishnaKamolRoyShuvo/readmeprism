import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from 'react';
import {
  COLOR_PRESETS,
  FONT_PRESETS,
  resolveDropdownValue,
  type BadgeColorMode,
  type ColorPreset,
  type HeaderAlign,
  type SurfaceMode,
} from '../lib/types';
import {
  DEFAULT_TYPOGRAPHY,
  WIDGET_CATALOG,
  dropRowOntoTarget,
  type AnimationConfig,
  type AnimationSpeed,
  type CardChromeStyle,
  type LayoutDocument,
  type LayoutRow,
  type MediaAssetRef,
  type MediaPurpose,
  type RowLayoutKind,
  type TypographyConfig,
  type WidgetNode,
  type WidgetType,
} from '../lib/layoutTypes';
import {
  cloneTemplateDocument,
  getStudioTemplateById,
} from '../lib/studioTemplates';
import {
  collectDocumentMediaIds,
  compileLayoutDocument,
} from '../lib/layoutCompiler';
import {
  deleteMediaRecord,
  listMediaRecords,
  saveMediaFile,
  updateMediaRef,
  type StoredMediaRecord,
} from '../lib/mediaStore';
import { fetchGitHubProfile } from '../lib/github';
import { formatFriendlyError } from '../lib/errorMessages';
import {
  clearStudioSessionData,
  createEmptyStudioState,
  deepClone,
  deleteSavedDraft,
  exportStudioConfigJson,
  hasLayoutCustomizations,
  listSavedDrafts,
  loadStudioState,
  parseImportedStudioConfig,
  resolveStudioProfile,
  saveNamedDraft,
  studioUrl,
  subscribeStudioState,
  summarizeCvAdditions,
  toggleFavoriteTemplate,
  updateStudioState,
  type CvMergeToggles,
  type SavedStudioDraft,
  type StudioSessionState,
} from '../lib/studioStore';
import LayoutCanvasPreview, { getCamoSafetyStatus } from './LayoutCanvasPreview';
import { MediaStudioPanel } from './MediaStudioPanel';
import { BundleInspectorModal } from './BundleInspectorModal';
import { ScreenshotClonerCard } from './ScreenshotClonerCard';
import { PrivacyPanel } from './PrivacyPanel';
import { TemplatePickerModal } from './TemplatePickerModal';
import {
  runProfileHealthLint,
  type ProfileHealthFixAction,
} from '../lib/profileHealthLint';
import { dedupeSkills } from '../lib/skillBadges';
import { resolveProjectBadgeLabel } from '../lib/widgets/showcaseWidgets';
import { copyTextToClipboard } from '../lib/clipboard';
import {
  buildShareableStudioUrl,
  decodeShareableDesignSettings,
} from '../lib/shareSettingsLink';
import {
  DEFAULT_AUTO_REFRESH,
  type AutoRefreshSchedule,
} from '../lib/autoRefresh';
import {
  canRedo,
  canUndo,
  createDocHistory,
  pushDocHistory,
  redoDocHistory,
  undoDocHistory,
  type DocHistoryState,
} from '../lib/docHistory';

type StudioTab = 'layout' | 'theme' | 'motion' | 'media' | 'data';
type StudioViewMode = 'edit' | 'compare-design' | 'compare-cv';

const WIDGET_VARIANTS: Record<WidgetType, Array<{ id: string; label: string }>> = {
  hero: [
    { id: 'aurora-wave', label: 'Aurora Wave' },
    { id: 'bento-split', label: 'Bento Split' },
    { id: 'terminal-window', label: 'Terminal Window' },
    { id: 'cyber-hud', label: 'Cyber HUD' },
    { id: 'monochrome-landscape', label: 'Monochrome Landscape' },
    { id: 'brutalist-poster', label: 'Brutalist Poster' },
    { id: 'pixel-retro', label: 'Pixel Arcade' },
    { id: 'minimal-editorial', label: 'Minimal Editorial' },
    { id: 'creator-midnight', label: 'Creator Midnight Banner' },
    { id: 'solar-orbit', label: 'Solar Orbit System' },
    { id: 'isometric-city', label: 'Isometric City Skyline' },
    { id: 'cassette-deck', label: 'Cassette Mixtape Deck' },
    { id: 'newspaper-masthead', label: 'Broadsheet Masthead' },
    { id: 'stock-terminal', label: 'Quant Stock Terminal' },
    { id: 'retro-crt-tv', label: 'Retro CRT Television' },
    { id: 'comic-cover', label: 'Comic Issue Cover' },
    { id: 'transit-metro', label: 'Commit Metro Map' },
    { id: 'rpg-character', label: 'RPG Character Sheet' },
    { id: 'aquarium-tank', label: 'Reef Aquarium Tank' },
    { id: 'code-habitat', label: 'Code Pet Habitat' },
    { id: 'cinema-title', label: 'Cinema Title Sequence' },
    { id: 'streaming-billboard', label: 'Now Streaming Billboard' },
    { id: 'holo-collector', label: 'Holo Collector Foil' },
    { id: 'blueprint-schematic', label: 'CAD Blueprint Sheet' },
    { id: 'ascii-wordmark', label: 'ASCII Matrix Wordmark' },
    { id: 'vinyl-gatefold', label: 'Vinyl LP Gatefold' },
    { id: 'ai-prompt-console', label: 'AI Prompt Console' },
  ],
  socials: [
    { id: 'shields-for-the-badge', label: 'For-The-Badge Shields' },
    { id: 'shields-flat-square', label: 'Flat Square Shields' },
    { id: 'shields-flat', label: 'Flat Shields' },
    { id: 'minimal-links', label: 'Minimal Text Links' },
    { id: 'glow-dock', label: 'SVG Glow Button Dock' },
  ],
  about: [
    { id: 'editorial-card', label: 'Editorial Card' },
    { id: 'terminal-neofetch', label: 'Terminal Neofetch' },
    { id: 'quote-minimal', label: 'Minimal Quote' },
    { id: 'sweeping-header-bio', label: 'Sweeping Header + Bio' },
    { id: 'passport-stamp', label: 'Passport Stamp Card' },
  ],
  status: [
    { id: 'beacon-card', label: 'Live Beacon Card' },
    { id: 'fact-pills', label: 'Breathing Fact Pills' },
    { id: 'terminal-htop', label: 'htop Process Monitor' },
    { id: 'flight-board', label: 'Split-Flap Flight Board' },
    { id: 'quest-tracker', label: 'Active Quest Tracker' },
  ],
  'media-banner': [
    { id: 'wave-cta', label: 'Wave CTA Footer' },
    { id: 'quote-card', label: 'Quote Card' },
    { id: 'cyber-footer', label: 'Cyber Circuit Footer' },
    { id: 'framed-media', label: 'Framed Media' },
    { id: 'triple-wave-ocean', label: 'Triple Ocean Wave Footer' },
    { id: 'marquee-ticker', label: 'Live Newsroom Ticker' },
  ],
  stats: [
    { id: 'telemetry-card', label: 'Telemetry & Rank Ring' },
    { id: 'kpi-strip', label: '4-Tile KPI Strip' },
    { id: 'breathing-tiles', label: 'Breathing Gradient Tiles' },
    { id: 'rpg-bars', label: 'RPG Attribute Bars' },
    { id: 'signal-bars', label: 'Equalizer Signal Bars' },
    { id: 'newspaper-columns', label: 'Newspaper Metric Columns' },
  ],
  streak: [
    { id: 'ring-triple', label: 'Triple Streak Ring' },
    { id: 'flame-ledger', label: 'Flame Cadence Ledger' },
    { id: 'odometer-dial', label: 'Velocity Odometer Dials' },
    { id: 'battery-cells', label: 'Segmented Charge Cells' },
  ],
  'contrib-graph': [
    { id: 'smooth-wave', label: '30-Day Activity Curve' },
    { id: 'audio-equalizer', label: 'Audio Equalizer Bars' },
    { id: 'candlestick-chart', label: 'Candlestick Velocity Tape' },
    { id: 'step-oscilloscope', label: 'Step Oscilloscope Wave' },
  ],
  'contrib-heatmap': [
    { id: 'calendar-grid', label: '52-Week Calendar Grid' },
    { id: 'isometric-skyline', label: 'Isometric City Skyline' },
    { id: 'snake-trail', label: 'Contribution Snake Matrix' },
    { id: 'space-invaders', label: 'Arcade Commit Invaders' },
    { id: 'pet-garden', label: 'Pet Habitat Commit Garden' },
    { id: 'rpg-boss-battle', label: 'RPG Dungeon Boss Raid' },
  ],
  'lang-radar': [
    { id: 'polygon-glow', label: 'Glowing Spider Polygon' },
    { id: 'constellation-map', label: 'Skill Constellation Map' },
    { id: 'polar-rose', label: 'Polar Rose Distribution' },
  ],
  'top-langs': [
    { id: 'progress-bars', label: 'Stacked + Progress Bars' },
    { id: 'donut-ring', label: 'Donut Ring Breakdown' },
    { id: 'orbit-bubbles', label: 'Orbit Bubble Cluster' },
    { id: 'metro-lines', label: 'Metro Transit Lines' },
  ],
  skills: [
    { id: 'icon-tiles', label: 'App Icon Tiles' },
    { id: 'matrix-card', label: 'Categorized Matrix' },
    { id: 'minimal-pills', label: 'Minimal Pills' },
    { id: 'shields-centered', label: 'Centered Shields' },
    { id: 'shields-row', label: 'Left Shields Row' },
    { id: 'shields-categorized', label: 'Categorized Shields' },
  ],
  projects: [
    { id: 'cards-grid', label: 'Responsive Cards Grid' },
    { id: 'spotlight-table', label: 'Clickable Markdown Table' },
    { id: 'compact-list', label: 'Compact Editorial List' },
    { id: 'terminal-grid', label: 'Terminal Module Grid' },
    { id: 'tracklist-vinyl', label: 'Vinyl LP Tracklist' },
    { id: 'case-study-editorial', label: 'Editorial Case Study Index' },
  ],
  journey: [
    { id: 'timeline-card', label: 'Glowing Timeline' },
    { id: 'git-log', label: 'Git Commit Log' },
    { id: 'metro-stops', label: 'Metro Station Rail' },
    { id: 'resume-ledger', label: 'Typographic Resume Ledger' },
  ],
  publications: [
    { id: 'academic-cards', label: 'Academic Paper Cards' },
    { id: 'compact-list', label: 'Compact List' },
  ],
  'open-source': [
    { id: 'pr-ledger', label: 'PR & Issue Ledger' },
    { id: 'repo-summary', label: 'Repository Summary Bars' },
  ],
  certifications: [
    { id: 'credential-grid', label: 'Credential Grid' },
    { id: 'minimal-list', label: 'Minimal List' },
  ],
  services: [
    { id: 'hire-me-card', label: 'Hire Me Card' },
    { id: 'freelance-strip', label: 'Compact Freelance Strip' },
  ],
};

const BORDER_EFFECTS: Array<{ id: AnimationConfig['borderEffect']; label: string }> = [
  { id: 'none', label: 'Static Border' },
  { id: 'neon-trace', label: 'Neon Trace' },
  { id: 'dual-beam', label: 'Dual Beam Orbit' },
  { id: 'rainbow-flow', label: 'Prism Rainbow' },
  { id: 'gradient-shimmer', label: 'Gradient Shimmer' },
  { id: 'marching-dashes', label: 'Marching Dashes' },
  { id: 'pulse-glow', label: 'Pulse Glow' },
  { id: 'breathe-halo', label: 'Breathe Halo' },
  { id: 'hud-corners', label: 'HUD Corners' },
  { id: 'cyber-brackets', label: 'Cyber Brackets' },
  { id: 'electric-arc', label: 'Electric Arc' },
  { id: 'conic-laser', label: 'Conic Laser' },
  { id: 'volumetric-neon', label: 'Volumetric Neon' },
  { id: 'holo-foil', label: 'Holo Foil' },
  { id: 'plasma-surge', label: 'Plasma Surge' },
  { id: 'double-rail', label: 'Double Rail' },
  { id: 'corner-sparks', label: 'Corner Sparks' },
  { id: 'prism-frame', label: 'Prism Frame' },
  { id: 'glitch-frame', label: 'Glitch Frame' },
  { id: 'liquid-mercury', label: 'Liquid Mercury' },
];

const TEXT_EFFECTS: Array<{ id: AnimationConfig['textEffect']; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'soft-reveal', label: 'Soft Reveal' },
  { id: 'shimmer', label: 'Shimmer' },
  { id: 'gradient-flow', label: 'Gradient Flow' },
  { id: 'neon-pulse', label: 'Neon Pulse' },
  { id: 'wave-float', label: 'Wave Float' },
  { id: 'tracking-expand', label: 'Tracking Expand' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'glitch', label: 'Cyber Glitch' },
  { id: 'chromatic-glitch', label: 'Chromatic Glitch' },
  { id: 'redaction-wipe', label: 'Redaction Wipe' },
];

const BG_EFFECTS: Array<{ id: AnimationConfig['backgroundEffect']; label: string }> = [
  { id: 'none', label: 'Clean Surface' },
  { id: 'aurora-orbs', label: 'Aurora Orbs' },
  { id: 'drifting-grid', label: 'Drifting Grid' },
  { id: 'starfield', label: 'Starfield' },
  { id: 'floating-particles', label: 'Floating Particles' },
  { id: 'scanlines', label: 'CRT Scanlines' },
  { id: 'matrix-rain', label: 'Matrix Rain' },
  { id: 'circuit-pulse', label: 'Circuit Pulse' },
  { id: 'prism-beams', label: 'Prism Beams' },
  { id: 'cyber-waves', label: 'Cyber Waves' },
  { id: 'liquid-glass', label: 'Liquid Glass' },
  { id: 'gooey-metaball', label: 'Gooey Metaball' },
  { id: 'crt-phosphor', label: 'CRT Phosphor' },
  { id: 'riso-halftone', label: 'Riso Halftone' },
  { id: 'constellation-mesh', label: 'Constellation Mesh' },
  { id: 'topographic-lines', label: 'Topographic Lines' },
  { id: 'blueprint-grid', label: 'Blueprint Grid' },
];

const CARD_CHROME_OPTIONS: Array<{ id: CardChromeStyle; label: string }> = [
  { id: 'default', label: 'Clean Card' },
  { id: 'liquid-glass', label: 'Liquid Glass' },
  { id: 'brutalist-offset', label: 'Brutalist Offset' },
  { id: 'macos-terminal', label: 'macOS Terminal' },
  { id: 'win95-bevel', label: 'Win95 Bevel' },
  { id: 'pixel-stepped', label: 'Pixel Stepped' },
  { id: 'hud-chamfered', label: 'HUD Chamfered' },
  { id: 'editorial-hairline', label: 'Editorial Hairline' },
  { id: 'paper-receipt', label: 'Paper Receipt' },
  { id: 'blueprint-drafting', label: 'Blueprint Drafting' },
  { id: 'tarot-filigree', label: 'Tarot Filigree' },
  { id: 'boarding-stub', label: 'Boarding Stub' },
  { id: 'cyber-deck', label: 'Cyber Deck' },
  { id: 'vinyl-sleeve', label: 'Vinyl Sleeve' },
  { id: 'arcade-bezel', label: 'Arcade Bezel' },
  { id: 'polaroid-frame', label: 'Polaroid Frame' },
];

const GRADIENT_THEME_PRESETS: Array<{
  id: string;
  name: string;
  primary: string;
  accent: string;
  angle: number;
}> = [
  { id: 'cyber-cyan', name: 'Cyber Cyan', primary: '#38BDF8', accent: '#2DD4BF', angle: 135 },
  { id: 'prism-indigo', name: 'Prism Indigo', primary: '#818CF8', accent: '#34D399', angle: 135 },
  { id: 'neon-vapor', name: 'Neon Vapor', primary: '#06B6D4', accent: '#EC4899', angle: 120 },
  { id: 'solar-flare', name: 'Solar Flare', primary: '#F97316', accent: '#FACC15', angle: 135 },
  { id: 'royal-amethyst', name: 'Royal Amethyst', primary: '#A855F7', accent: '#F43F5E', angle: 135 },
  { id: 'matrix-emerald', name: 'Matrix Emerald', primary: '#22C55E', accent: '#06B6D4', angle: 90 },
  { id: 'crimson-pulse', name: 'Crimson Pulse', primary: '#EF4444', accent: '#F59E0B', angle: 135 },
  { id: 'arctic-aurora', name: 'Arctic Aurora', primary: '#60A5FA', accent: '#C084FC', angle: 145 },
  { id: 'obsidian-gold', name: 'Obsidian Gold', primary: '#F59E0B', accent: '#FDE68A', angle: 135 },
  { id: 'rose-quartz', name: 'Rose Quartz', primary: '#FB7185', accent: '#A78BFA', angle: 135 },
  { id: 'electric-lime', name: 'Electric Lime', primary: '#84CC16', accent: '#10B981', angle: 120 },
  { id: 'cobalt-plasma', name: 'Cobalt Plasma', primary: '#3B82F6', accent: '#22D3EE', angle: 135 },
];

const SINGLE_COLOR_PRESETS: Array<{ name: string; hex: string }> = [
  { name: 'Sky Blue', hex: '#38BDF8' },
  { name: 'Electric Indigo', hex: '#6366F1' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Neon Cyan', hex: '#06B6D4' },
  { name: 'Violet', hex: '#A855F7' },
  { name: 'Hot Pink', hex: '#EC4899' },
  { name: 'Sunset Orange', hex: '#F97316' },
  { name: 'Amber Gold', hex: '#F59E0B' },
  { name: 'Crimson', hex: '#EF4444' },
  { name: 'Lime', hex: '#84CC16' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Pure Silver', hex: '#E5E7EB' },
];

const BADGE_MODES: Array<{ id: BadgeColorMode; label: string }> = [
  { id: 'brand-colored', label: 'Brand Colors' },
  { id: 'accent-uniform', label: 'Theme Accent' },
  { id: 'monochrome-dark', label: 'Mono Dark' },
  { id: 'monochrome-light', label: 'Mono Light' },
];

function normalizeHexOrNull(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  return null;
}



const CV_TOGGLE_ITEMS: Array<{ key: keyof CvMergeToggles; label: string }> = [
  { key: 'headline', label: 'Role & Focus' },
  { key: 'bio', label: 'Summary / Bio' },
  { key: 'education', label: 'Education' },
  { key: 'skills', label: 'CV Skills' },
  { key: 'projects', label: 'CV Projects' },
  { key: 'journey', label: 'Experience' },
  { key: 'contact', label: 'Links & Email' },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cycleSplitLayout(current: RowLayoutKind): Exclude<RowLayoutKind, 'full'> {
  if (current === '50-50') return '60-40';
  if (current === '60-40') return '40-60';
  return '50-50';
}

function buildPaletteForSurface(
  surfaceMode: SurfaceMode,
  primary: string,
  accent: string,
  canvasBg?: string,
  cardBg?: string
): LayoutDocument['palette'] {
  if (surfaceMode === 'light') {
    return {
      canvasBg: canvasBg || '#FFFFFF',
      cardBg: cardBg || '#F6F8FA',
      border: '#D0D7DE',
      text: '#1F2328',
      muted: '#57606A',
      primary,
      accent,
      badgeLabelBg: '#424A53',
    };
  }
  return {
    canvasBg: canvasBg || '#0D1117',
    cardBg: cardBg || '#161B22',
    border: '#30363D',
    text: '#E6EDF3',
    muted: '#8B949E',
    primary,
    accent,
    badgeLabelBg: '#21262D',
  };
}

export default function CustomizeStudioView() {
  const [studio, setStudio] = useState<StudioSessionState>(() => createEmptyStudioState());
  const [hydrated, setHydrated] = useState(false);
  const [hexPrimaryInput, setHexPrimaryInput] = useState('#38BDF8');const [hexAccentInput, setHexAccentInput] = useState('#2DD4BF');

  const [activeTab, setActiveTab] = useState<StudioTab>('layout');
  const [placementNotice, setPlacementNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<StudioViewMode>('edit');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [showMarkdown, setShowMarkdown] = useState(false);
  const [sandboxImgPreview, setSandboxImgPreview] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [copyOk, setCopyOk] = useState(false);
  const [copyNoticeVisible, setCopyNoticeVisible] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [sharedNotice, setSharedNotice] = useState<string | null>(null);
  const [exportingZip, setExportingZip] = useState(false);
  const [exportingAssets, setExportingAssets] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Media vault state
  const [vaultRecords, setVaultRecords] = useState<StoredMediaRecord[]>([]);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaMsg, setMediaMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  // GitHub, CV, Drafts state
  const [ghInput, setGhInput] = useState('');
  const [ghLoading, setGhLoading] = useState(false);
  const [ghMsg, setGhMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
    canRetry?: boolean;
  } | null>(null);
  const [cvLoading, setCvLoading] = useState(false);
  const [cvMsg, setCvMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const cvInputRef = useRef<HTMLInputElement | null>(null);

  const [draftName, setDraftName] = useState('');
  const [drafts, setDrafts] = useState<SavedStudioDraft[]>([]);
  const [configMsg, setConfigMsg] = useState('');
  const configImportRef = useRef<HTMLInputElement | null>(null);
  const [docHistory, setDocHistory] = useState<DocHistoryState<LayoutDocument>>(() =>
    createDocHistory<LayoutDocument>(30)
  );
  const [labsOpen, setLabsOpen] = useState(false);
  const labsRef = useRef<HTMLDetailsElement | null>(null);

  // Phase 4B draft form state for Data tab editors
  const [newPub, setNewPub] = useState({
    kind: 'publication' as 'publication' | 'award',
    title: '',
    venue: '',
    year: '',
    url: '',
  });
  const [newOs, setNewOs] = useState({
    repo: '',
    title: '',
    kind: 'pr' as 'pr' | 'issue',
    state: 'merged' as 'merged' | 'open' | 'closed',
    url: '',
    date: '',
  });
  const [newCert, setNewCert] = useState({
    name: '',
    issuer: '',
    year: '',
    url: '',
  });

  // Hydrate studioStore & IndexedDB media vault on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramTemplate = params.get('template');
    const shareParam = params.get('share');
    const current = loadStudioState();

    const decodedShare = shareParam ? decodeShareableDesignSettings(shareParam) : null;
    if (decodedShare) {
      const synced = updateStudioState((prev) => ({
        ...prev,
        selectedTemplateId: decodedShare.templateId,
        baseDocument: cloneTemplateDocument(decodedShare.templateId),
        activeDocument: decodedShare.document,
      }));
      setStudio(synced);
      setDrafts(listSavedDrafts());
      if (synced.githubPatch?.username) setGhInput(synced.githubPatch.username);
      if (synced.activeDocument?.rows[0]?.slots[0]?.id) {
        setSelectedWidgetId(synced.activeDocument.rows[0].slots[0].id);
      }
      setSharedNotice('Loaded shared design settings — your local profile and CV data stay private.');
      listMediaRecords()
        .then((records) => {
          setVaultRecords(records);
        })
        .catch(() => {});
      setHydrated(true);
      return;
    }

    const targetTemplate = getStudioTemplateById(paramTemplate || current.selectedTemplateId);

    const needsFreshDoc =
      !current.activeDocument ||
      !current.baseDocument ||
      (paramTemplate !== null && current.selectedTemplateId !== targetTemplate.id);

    const synced = needsFreshDoc
      ? updateStudioState((prev) => ({
          ...prev,
          selectedTemplateId: targetTemplate.id,
          baseDocument: cloneTemplateDocument(targetTemplate.id),
          activeDocument: cloneTemplateDocument(targetTemplate.id),
        }))
      : current;

    setStudio(synced);
    setDrafts(listSavedDrafts());
    if (synced.githubPatch?.username) setGhInput(synced.githubPatch.username);
    if (synced.activeDocument?.rows[0]?.slots[0]?.id) {
      setSelectedWidgetId(synced.activeDocument.rows[0].slots[0].id);
    }

    listMediaRecords()
      .then((records) => {
        setVaultRecords(records);
      })
      .catch(() => {});
    setHydrated(true);

    if (params.get('labs') === 'screenshot') {
      setActiveTab('layout');
      setLabsOpen(true);
      window.setTimeout(() => {
        labsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }

    return subscribeStudioState((next) => {
      setStudio(next);
    });
  }, []);

  const templateDef = useMemo(
    () => getStudioTemplateById(studio.selectedTemplateId),
    [studio.selectedTemplateId]
  );

  const activeDoc: LayoutDocument = useMemo(
    () => studio.activeDocument ?? templateDef.document,
    [studio.activeDocument, templateDef.document]
  );
  useEffect(() => {
    setHexPrimaryInput(activeDoc.palette.primary);
    setHexAccentInput(activeDoc.palette.accent);
  }, [activeDoc.palette.primary, activeDoc.palette.accent]);

  const baseDoc: LayoutDocument = useMemo(
    () => studio.baseDocument ?? templateDef.document,
    [studio.baseDocument, templateDef.document]
  );

  const attemptedMissingMediaRef = useRef<Set<string>>(new Set());

  const mediaMap = useMemo(() => {
    const map: Record<string, StoredMediaRecord> = {};
    for (const rec of vaultRecords) map[rec.ref.id] = rec;
    return map;
  }, [vaultRecords]);

  // Keep vault synced if document references IDs loaded later (without looping on missing IDs)
  useEffect(() => {
    if (!hydrated) return;
    const ids = collectDocumentMediaIds(activeDoc);
    const missing = ids.filter(
      (id) => !mediaMap[id] && !attemptedMissingMediaRef.current.has(id)
    );
    if (missing.length === 0) return;

    for (const id of missing) {
      attemptedMissingMediaRef.current.add(id);
    }

    let cancelled = false;
    listMediaRecords()
      .then((records) => {
        if (cancelled) return;
        setVaultRecords((prev) => {
          const prevSig = prev.map((r) => `${r.ref.id}:${r.createdAt}`).join('|');
          const nextSig = records.map((r) => `${r.ref.id}:${r.createdAt}`).join('|');
          return prevSig === nextSig ? prev : records;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeDoc, hydrated, mediaMap]);

  const combinedProfile = useMemo(
    () => resolveStudioProfile(studio, 'combined', true),
    [studio]
  );

  const githubOnlyProfile = useMemo(
    () => resolveStudioProfile(studio, 'github-only', true),
    [studio]
  );

  const canCompareDesign = hasLayoutCustomizations(studio);
  const canCompareCv = Boolean(studio.githubPatch && studio.cvPatch);
  const cvSummary = useMemo(
    () => summarizeCvAdditions(studio.githubPatch, studio.cvPatch),
    [studio.githubPatch, studio.cvPatch]
  );

  const activeBundle = useMemo(
    () => compileLayoutDocument(combinedProfile, activeDoc, mediaMap),
    [combinedProfile, activeDoc, mediaMap]
  );

  const healthReport = useMemo(
    () => runProfileHealthLint(combinedProfile, activeDoc, activeBundle),
    [combinedProfile, activeDoc, activeBundle]
  );

  const applyHealthFix = (action: ProfileHealthFixAction) => {
    if (action === 'hide-email' || action === 'contact-link-email') {
      const mode = action === 'hide-email' ? 'hide' : 'contact-link';
      mutateDoc((d) => ({ ...d, emailVisibility: mode }));
      return;
    }
    if (action === 'dedupe-skills') {
      const next = updateStudioState((prev) => ({
        ...prev,
        githubPatch: prev.githubPatch
          ? { ...prev.githubPatch, skills: dedupeSkills(prev.githubPatch.skills ?? []) }
          : prev.githubPatch,
        cvPatch: prev.cvPatch
          ? { ...prev.cvPatch, skills: dedupeSkills(prev.cvPatch.skills ?? []) }
          : prev.cvPatch,
        manualPatch: prev.manualPatch.skills
          ? { ...prev.manualPatch, skills: dedupeSkills(prev.manualPatch.skills) }
          : prev.manualPatch,
      }));
      setStudio(next);
      return;
    }
    if (action === 'focus-data-tab') {
      setActiveTab('data');
    }
  };

  const baseBundle = useMemo(() => {
    if (viewMode !== 'compare-design' || !canCompareDesign) return null;
    return compileLayoutDocument(combinedProfile, baseDoc, mediaMap);
  }, [viewMode, canCompareDesign, combinedProfile, baseDoc, mediaMap]);

  const ghOnlyBundle = useMemo(() => {
    if (viewMode !== 'compare-cv' || !canCompareCv) return null;
    return compileLayoutDocument(githubOnlyProfile, activeDoc, mediaMap);
  }, [viewMode, canCompareCv, githubOnlyProfile, activeDoc, mediaMap]);

  // Helper to mutate activeDocument immutably, track undo/redo history & persist to localStorage
  const mutateDoc = (updater: (doc: LayoutDocument) => LayoutDocument) => {
    let previousSnapshot: LayoutDocument | null = null;
    let nextSnapshot: LayoutDocument | null = null;
    const next = updateStudioState((prev) => {
      const currentDoc = prev.activeDocument ?? cloneTemplateDocument(prev.selectedTemplateId);
      previousSnapshot = deepClone(currentDoc);
      const updated = updater(deepClone(currentDoc));
      nextSnapshot = deepClone(updated);
      return {
        ...prev,
        activeDocument: updated,
      };
    });
    if (previousSnapshot && nextSnapshot) {
      setDocHistory((hist) => pushDocHistory(hist, previousSnapshot!, nextSnapshot!));
    }
    setStudio(next);
  };

  const handleUndo = () => {
    const result = undoDocHistory(docHistory, activeDoc);
    if (!result) return;
    setDocHistory(result.history);
    const next = updateStudioState((prev) => ({
      ...prev,
      activeDocument: result.snapshot,
    }));
    setStudio(next);
  };

  const handleRedo = () => {
    const result = redoDocHistory(docHistory, activeDoc);
    if (!result) return;
    setDocHistory(result.history);
    const next = updateStudioState((prev) => ({
      ...prev,
      activeDocument: result.snapshot,
    }));
    setStudio(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (canUndo(docHistory)) {
          e.preventDefault();
          handleUndo();
        }
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (canRedo(docHistory)) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Locate currently selected widget & its parent row
  const selectedSelection = useMemo(() => {
    if (!selectedWidgetId) return null;
    for (let rIdx = 0; rIdx < activeDoc.rows.length; rIdx += 1) {
      const row = activeDoc.rows[rIdx];
      const sIdx = row.slots.findIndex((s) => s.id === selectedWidgetId);
      if (sIdx !== -1) {
        return { row, rowIndex: rIdx, widget: row.slots[sIdx], slotIndex: sIdx };
      }
    }
    return null;
  }, [activeDoc.rows, selectedWidgetId]);

  /* ==========================================================================
     LAYOUT ROW & WIDGET MUTATORS
     ========================================================================== */

  const handleSwapRow = (rowId: string) => {
    mutateDoc((doc) => ({
      ...doc,
      rows: doc.rows.map((row) =>
        row.id === rowId && row.slots.length === 2
          ? { ...row, slots: [row.slots[1], row.slots[0]] }
          : row
      ),
    }));
  };

  const handleCycleRatio = (rowId: string) => {
    mutateDoc((doc) => ({
      ...doc,
      rows: doc.rows.map((row) =>
        row.id === rowId && row.slots.length === 2
          ? { ...row, layout: cycleSplitLayout(row.layout) }
          : row
      ),
    }));
  };

  const handleUnpairRow = (rowId: string) => {
    mutateDoc((doc) => {
      const nextRows: LayoutRow[] = [];
      for (const row of doc.rows) {
        if (row.id === rowId && row.slots.length === 2) {
          nextRows.push({ id: makeId('row'), layout: 'full', slots: [row.slots[0]] });
          nextRows.push({ id: makeId('row'), layout: 'full', slots: [row.slots[1]] });
        } else {
          nextRows.push(row);
        }
      }
      return { ...doc, rows: nextRows };
    });
  };

  const handleMoveRow = (rowId: string, direction: 'up' | 'down') => {
    mutateDoc((doc) => {
      const idx = doc.rows.findIndex((r) => r.id === rowId);
      if (idx === -1) return doc;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= doc.rows.length) return doc;
      const copy = [...doc.rows];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...doc, rows: copy };
    });
  };

  const handleDropRow = (
    sourceRowId: string,
    targetRowId: string,
    mode: 'above' | 'below' | 'pair'
  ) => {
    const res = dropRowOntoTarget(activeDoc.rows, sourceRowId, targetRowId, mode);
    if (res.error) {
      setPlacementNotice(res.error);
      return;
    }
    setPlacementNotice(null);
    mutateDoc((doc) => ({ ...doc, rows: res.rows }));
  };

  const handleRemoveWidget = (widgetId: string) => {
    mutateDoc((doc) => {
      const nextRows: LayoutRow[] = [];
      for (const row of doc.rows) {
        const remaining = row.slots.filter((w) => w.id !== widgetId);
        if (remaining.length === 0) continue;
        nextRows.push({
          ...row,
          layout: remaining.length === 1 ? 'full' : row.layout,
          slots: remaining,
        });
      }
      return { ...doc, rows: nextRows };
    });
    if (selectedWidgetId === widgetId) setSelectedWidgetId(null);
  };

  const handleAddWidget = (type: WidgetType, pairWithSelected: boolean) => {
    const meta = WIDGET_CATALOG[type];
    const newWidget: WidgetNode = {
      id: makeId(type),
      type,
      variant: meta.defaultVariant,
      title: meta.label,
      showHeading: type !== 'hero' && type !== 'socials',
    };

    mutateDoc((doc) => {
      if (
        pairWithSelected &&
        meta.canPairSideBySide &&
        selectedSelection &&
        selectedSelection.row.slots.length === 1 &&
        WIDGET_CATALOG[selectedSelection.widget.type].canPairSideBySide
      ) {
        return {
          ...doc,
          rows: doc.rows.map((row) =>
            row.id === selectedSelection.row.id
              ? {
                  ...row,
                  layout: meta.preferredSplit,
                  slots: [...row.slots, newWidget],
                }
              : row
          ),
        };
      }

      return {
        ...doc,
        rows: [...doc.rows, { id: makeId('row'), layout: 'full', slots: [newWidget] }],
      };
    });

    setSelectedWidgetId(newWidget.id);
    setViewMode('edit');
  };

  const handlePairWithNextRow = (rowIndex: number) => {
    mutateDoc((doc) => {
      const current = doc.rows[rowIndex];
      const next = doc.rows[rowIndex + 1];
      if (!current || !next) return doc;
      if (current.slots.length !== 1 || next.slots.length !== 1) return doc;
      if (
        !WIDGET_CATALOG[current.slots[0].type].canPairSideBySide ||
        !WIDGET_CATALOG[next.slots[0].type].canPairSideBySide
      ) {
        return doc;
      }
      const merged: LayoutRow = {
        id: current.id,
        layout: WIDGET_CATALOG[current.slots[0].type].preferredSplit,
        slots: [current.slots[0], next.slots[0]],
      };
      const copy = [...doc.rows];
      copy.splice(rowIndex, 2, merged);
      return { ...doc, rows: copy };
    });
  };

  const updateSelectedWidget = (patch: Partial<WidgetNode>) => {
    if (!selectedWidgetId) return;
    mutateDoc((doc) => ({
      ...doc,
      rows: doc.rows.map((row) => ({
        ...row,
        slots: row.slots.map((w) =>
          w.id === selectedWidgetId ? { ...w, ...patch } : w
        ),
      })),
    }));
  };

  /* ==========================================================================
     THEME, TYPOGRAPHY & MOTION MUTATORS
     ========================================================================== */

  const updateTypography = (patch: Partial<TypographyConfig>) => {
    mutateDoc((doc) => ({
      ...doc,
      typography: { ...doc.typography, ...patch },
    }));
  };

  const updateAnimation = (patch: Partial<AnimationConfig>) => {
    mutateDoc((doc) => ({
      ...doc,
      animation: { ...doc.animation, ...patch },
    }));
  };

  const applyColorPreset = (preset: ColorPreset) => {
    const mode: SurfaceMode = preset.surfaceMode ?? 'dark';
    mutateDoc((doc) => ({
      ...doc,
      surfaceMode: mode,
      palette: buildPaletteForSurface(
        mode,
        preset.primary,
        preset.accent,
        preset.bannerBg,
        preset.surface
      ),
    }));
  };

  const handleSurfaceSwitch = (mode: SurfaceMode) => {
    mutateDoc((doc) => ({
      ...doc,
      surfaceMode: mode,
      palette: buildPaletteForSurface(mode, doc.palette.primary, doc.palette.accent),
    }));
  };

  /* ==========================================================================
     MEDIA VAULT HANDLERS
     ========================================================================== */

  const handleMediaUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaUploading(true);
    setMediaMsg(null);
    try {
      const purpose: MediaPurpose = 'hero-banner';
      const saved = await saveMediaFile(file, {
        purpose,
        frameStyle: 'rounded',
        altText: file.name.replace(/\.[^.]+$/, ''),
      });
      const updatedList = await listMediaRecords();
      setVaultRecords(updatedList);
      setMediaMsg({
        type: saved.storageWarning ? 'err' : 'ok',
        text:
          saved.storageWarning ??
          `Saved "${saved.ref.filename}" locally (${Math.max(1, Math.round(saved.ref.sizeBytes / 1024))} KB). Click "Set as Hero" or "Add as Banner" below.`,
      });
    } catch (err) {
      setMediaMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save media file.',
      });
    } finally {
      setMediaUploading(false);
      if (mediaInputRef.current) mediaInputRef.current.value = '';
    }
  };

  const handleUpdateMediaAsset = (
    id: string,
    patch: Partial<Pick<MediaAssetRef, 'frameStyle' | 'altText' | 'purpose' | 'crop'>>
  ) => {
    setVaultRecords((prev) =>
      prev.map((rec) =>
        rec.ref.id === id ? { ...rec, ref: { ...rec.ref, ...patch } } : rec
      )
    );
    void updateMediaRef(id, patch);
  };

  const handleAssignHeroMedia = (
    mediaId: string | undefined,
    position?: 'left' | 'right'
  ) => {
    mutateDoc((doc) => ({
      ...doc,
      heroMediaId: mediaId,
      heroMediaPosition: mediaId
        ? position ?? doc.heroMediaPosition ?? 'right'
        : doc.heroMediaPosition,
      rows: doc.rows.map((row) => ({
        ...row,
        slots: row.slots.map((w) =>
          w.type === 'hero' ? { ...w, mediaAssetId: mediaId } : w
        ),
      })),
    }));
  };

  const handleSetHeroMediaPosition = (position: 'left' | 'right') => {
    mutateDoc((doc) => ({
      ...doc,
      heroMediaPosition: position,
    }));
  };

  const handleInsertMediaRow = (rec: StoredMediaRecord) => {
    const widget: WidgetNode = {
      id: makeId('media'),
      type: 'media-banner',
      variant: 'framed-media',
      title: rec.ref.altText || 'Custom Media',
      mediaAssetId: rec.ref.id,
      align: 'center',
    };
    mutateDoc((doc) => ({
      ...doc,
      rows: [...doc.rows, { id: makeId('row'), layout: 'full', slots: [widget] }],
    }));
    setSelectedWidgetId(widget.id);
    setViewMode('edit');
  };

  const handlePairMediaWithRow = (
    rec: StoredMediaRecord,
    rowId: string,
    side: 'left' | 'right'
  ) => {
    const mediaWidget: WidgetNode = {
      id: makeId('media'),
      type: 'media-banner',
      variant: 'framed-media',
      title: rec.ref.altText || 'Custom Media',
      mediaAssetId: rec.ref.id,
      align: 'center',
    };
    mutateDoc((doc) => ({
      ...doc,
      rows: doc.rows.map((row) => {
        if (row.id !== rowId || row.slots.length !== 1) return row;
        return side === 'left'
          ? { ...row, layout: '40-60', slots: [mediaWidget, row.slots[0]] }
          : { ...row, layout: '60-40', slots: [row.slots[0], mediaWidget] };
      }),
    }));
    setSelectedWidgetId(mediaWidget.id);
    setViewMode('edit');
  };

  const handleDeleteVaultItem = async (id: string) => {
    await deleteMediaRecord(id);
    setVaultRecords((prev) => prev.filter((r) => r.ref.id !== id));
    mutateDoc((doc) => ({
      ...doc,
      heroMediaId: doc.heroMediaId === id ? undefined : doc.heroMediaId,
      rows: doc.rows.map((row) => ({
        ...row,
        slots: row.slots.map((w) =>
          w.mediaAssetId === id ? { ...w, mediaAssetId: undefined } : w
        ),
      })),
    }));
  };

  /* ==========================================================================
     DATA, DRAFTS, TEMPLATE SWITCH & EXPORT HANDLERS
     ========================================================================== */

  const handleSwitchTemplate = (templateId: string) => {
    const tpl = getStudioTemplateById(templateId);
    const freshBase = cloneTemplateDocument(tpl.id);
    const freshActive = cloneTemplateDocument(tpl.id);
    const next = updateStudioState((prev) => ({
      ...prev,
      selectedTemplateId: tpl.id,
      baseDocument: freshBase,
      activeDocument: freshActive,
    }));
    setStudio(next);
    setDocHistory(createDocHistory<LayoutDocument>(30));
    setSelectedWidgetId(freshActive.rows[0]?.slots[0]?.id ?? null);
    if (viewMode === 'compare-design') setViewMode('edit');
    window.history.replaceState(null, '', studioUrl('customize', { template: tpl.id }));
  };

  const handleResetToPremade = () => {
    const fresh = deepClone(baseDoc);
    setDocHistory((hist) => pushDocHistory(hist, activeDoc, fresh));
    const next = updateStudioState((prev) => ({
      ...prev,
      activeDocument: fresh,
    }));
    setStudio(next);
    setSelectedWidgetId(fresh.rows[0]?.slots[0]?.id ?? null);
    if (viewMode === 'compare-design') setViewMode('edit');
  };

  const runGitHubSync = async () => {
    if (!ghInput.trim()) return;
    setGhLoading(true);
    setGhMsg(null);
    try {
      const res = await fetchGitHubProfile(ghInput);
      const next = updateStudioState((prev) => ({
        ...prev,
        githubPatch: res.patch,
        githubImportedAt: Date.now(),
      }));
      setStudio(next);
      setGhMsg({
        type: 'ok',
        text: `Synced @${res.patch.username || ghInput.trim()} (${res.repoCount} repos).`,
      });
    } catch (err) {
      const friendly = formatFriendlyError(err, 'github');
      setGhMsg({
        type: 'err',
        text: friendly.message,
        canRetry: friendly.canRetry,
      });
    } finally {
      setGhLoading(false);
    }
  };

  const handleGitHubSync = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    await runGitHubSync();
  };

  const handleCvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvLoading(true);
    setCvMsg(null);
    try {
      const { parseCVFile } = await import('../lib/cvParser');
      const parsed = await parseCVFile(file, {
        useAI: Boolean(studio.aiCvEnhancementEnabled),
      });
      const next = updateStudioState((prev) => ({
        ...prev,
        cvPatch: parsed.patch,
        cvFilename: file.name,
        cvImportedAt: Date.now(),
      }));
      setStudio(next);
      setCvMsg({
        type: 'ok',
        text: parsed.fallbackReason
          ? `Added CV locally (${file.name}). ${parsed.fallbackReason}`
          : `Added CV (${parsed.source === 'ai' ? 'AI' : 'Local'}): ${file.name}`,
      });
    } catch (err) {
      const friendly = formatFriendlyError(err, 'cv');
      setCvMsg({
        type: 'err',
        text: friendly.message,
      });
    } finally {
      setCvLoading(false);
      if (cvInputRef.current) cvInputRef.current.value = '';
    }
  };

  const handleRemoveCv = () => {
    const next = updateStudioState((prev) => ({
      ...prev,
      cvPatch: null,
      cvFilename: null,
      cvImportedAt: null,
    }));
    setStudio(next);
    setCvMsg(null);
  };

  const handleClearSessionData = () => {
    const clean = clearStudioSessionData();
    setStudio(clean);
    setGhInput('');
    setGhMsg(null);
    setCvMsg(null);
    setConfigMsg('Cleared local session data.');
  };

  const toggleCvField = (key: keyof CvMergeToggles) => {
    const next = updateStudioState((prev) => ({
      ...prev,
      cvToggles: {
        ...prev.cvToggles,
        [key]: !prev.cvToggles[key],
      },
    }));
    setStudio(next);
  };

  const updateManualField = (
    field: 'name' | 'bio' | 'location' | 'roleCustom' | 'portfolio' | 'linkedin' | 'email',
    value: string
  ) => {
    const next = updateStudioState((prev) => ({
      ...prev,
      manualPatch: {
        ...prev.manualPatch,
        ...(field === 'roleCustom' ? { rolePreset: 'Other' } : {}),
        [field]: value,
      },
    }));
    setStudio(next);
  };

  const handleSaveDraft = () => {
    saveNamedDraft(draftName || `${templateDef.name} Custom`, studio);
    setDrafts(listSavedDrafts());
    setDraftName('');
    setConfigMsg('Draft saved locally.');
    window.setTimeout(() => setConfigMsg(''), 2200);
  };

  const handleLoadDraft = (draft: SavedStudioDraft) => {
    const restored = updateStudioState(() => deepClone(draft.state));
    setStudio(restored);
    setConfigMsg(`Restored draft "${draft.name}".`);
    window.setTimeout(() => setConfigMsg(''), 2200);
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts(deleteSavedDraft(id));
  };

  const handleImportConfigJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedStudioConfig(text);
      const next = updateStudioState(() => parsed);
      setStudio(next);
      setConfigMsg(`Imported workspace from ${file.name}.`);
    } catch (err) {
      setConfigMsg(err instanceof Error ? err.message : 'Invalid config file.');
    } finally {
      if (configImportRef.current) configImportRef.current.value = '';
    }
  };

  const handleCopyMarkdown = async () => {
    const ok = await copyTextToClipboard(activeBundle.readmeMarkdown);
    if (ok) {
      setCopyOk(true);
      setCopyNoticeVisible(true);
      window.setTimeout(() => setCopyOk(false), 1800);
    } else {
      setConfigMsg('Clipboard access was blocked. Open Inspect MD to copy manually.');
    }
  };

  const handleShareLink = async () => {
    const url = buildShareableStudioUrl(activeDoc, templateDef.id);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setShareCopied(true);
      setSharedNotice('Design settings link copied — CV text, emails, and uploaded photos are never included.');
      window.setTimeout(() => setShareCopied(false), 2200);
    } else {
      setConfigMsg('Clipboard access was blocked. Try copying the URL manually.');
    }
  };

  const handleDownloadAssetsOnly = async () => {
    setExportingAssets(true);
    try {
      const { downloadAssetsOnlyZip } = await import('../lib/zipExport');
      await downloadAssetsOnlyZip(
        activeBundle,
        combinedProfile.username || 'developer',
        studio
      );
    } catch (err) {
      const friendly = formatFriendlyError(err, 'export');
      setConfigMsg(friendly.message);
    } finally {
      setExportingAssets(false);
    }
  };

  const handleDownloadZip = async () => {
    setExportingZip(true);
    try {
      const { downloadReadmeZip } = await import('../lib/zipExport');
      await downloadReadmeZip(
        activeBundle,
        combinedProfile.username || 'developer',
        combinedProfile.name,
        studio
      );
    } catch (err) {
      const friendly = formatFriendlyError(err, 'export');
      setConfigMsg(friendly.message);
    } finally {
      setExportingZip(false);
    }
  };

  const canPairSelectedWithNew =
    selectedSelection !== null &&
    selectedSelection.row.slots.length === 1 &&
    WIDGET_CATALOG[selectedSelection.widget.type].canPairSideBySide;

  const chromeLabel = `${combinedProfile.username || 'username'}/README.md`;
  const camoStatus = useMemo(
    () =>
      getCamoSafetyStatus(
        activeBundle.stats.largestSvgBytes,
        activeBundle.stats.totalBytes
      ),
    [activeBundle.stats.largestSvgBytes, activeBundle.stats.totalBytes]
  );

  return (
    <div className="rp-workspace-stack">
      {/* Studio Top Bar */}
      <header className="rounded-2xl liquid-glass liquid-glass-refract rp-bar-pad flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <a
            href={studioUrl('preview', { template: templateDef.id })}
            className="text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
          >
            ← Back to Preview
          </a>
          <span className="text-[#8B949E] hidden sm:inline">|</span>
          <button
            type="button"
            aria-label="Choose base template"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: templateDef.document.palette.primary }}
            />
            <span className="max-w-[170px] truncate">{templateDef.name}</span>
            <span className="text-[10px] text-[#656D76] dark:text-[#8B949E]">Change ▾</span>
          </button>
          {canCompareDesign && (
            <button
              type="button"
              onClick={handleResetToPremade}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
            >
              Reset to Premade
            </button>
          )}
          <div className="inline-flex items-center rounded-lg border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] overflow-hidden">
            <button
              type="button"
              aria-label="Undo"
              title={`Undo (${docHistory.past.length} step${docHistory.past.length === 1 ? '' : 's'}) · Ctrl/Cmd+Z`}
              disabled={!canUndo(docHistory)}
              onClick={handleUndo}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Undo
            </button>
            <span className="w-px h-4 bg-[#D0D7DE] dark:bg-[#30363D]" />
            <button
              type="button"
              aria-label="Redo"
              title={`Redo (${docHistory.future.length} step${docHistory.future.length === 1 ? '' : 's'}) · Ctrl/Cmd+Shift+Z`}
              disabled={!canRedo(docHistory)}
              onClick={handleRedo}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Redo
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View / Comparison Mode Switcher */}
          <div className="inline-flex rounded-xl border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden bg-[#F6F8FA] dark:bg-[#0D1117]">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition ${
                viewMode === 'edit'
                  ? 'bg-[#6366F1] text-white'
                  : 'text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              Edit Canvas
            </button>
            {canCompareDesign && (
              <button
                type="button"
                onClick={() => setViewMode('compare-design')}
                className={`px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition ${
                  viewMode === 'compare-design'
                    ? 'bg-sky-600 text-white'
                    : 'text-[#656D76] dark:text-[#8B949E]'
                }`}
              >
                Premade vs. Custom
              </button>
            )}
            {canCompareCv && (
              <button
                type="button"
                onClick={() => setViewMode('compare-cv')}
                className={`px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition ${
                  viewMode === 'compare-cv'
                    ? 'bg-[#059669] text-white'
                    : 'text-[#656D76] dark:text-[#8B949E]'
                }`}
              >
                GH vs. GH+CV
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Preview viewport"
            className="inline-flex rounded-xl border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden bg-[#F6F8FA] dark:bg-[#0D1117]"
          >
            <button
              type="button"
              aria-pressed={previewViewport === 'desktop'}
              onClick={() => setPreviewViewport('desktop')}
              className={`px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition ${
                previewViewport === 'desktop'
                  ? 'bg-[#6366F1] text-white'
                  : 'text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              Desktop
            </button>
            <button
              type="button"
              aria-pressed={previewViewport === 'mobile'}
              onClick={() => setPreviewViewport('mobile')}
              className={`px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition ${
                previewViewport === 'mobile'
                  ? 'bg-[#6366F1] text-white'
                  : 'text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              Phone
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSandboxImgPreview((v) => !v)}
            aria-pressed={sandboxImgPreview}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer transition ${
              sandboxImgPreview
                ? 'bg-[#059669] text-white border-[#059669]'
                : 'border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#059669]/60 dark:hover:border-[#00D492]/60'
            }`}
          >
            GitHub &lt;img&gt; Check
          </button>

          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            data-camo-pill={camoStatus.level}
            title="Inspect bundled ZIP files & Camo checks"
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold border cursor-pointer transition hover:opacity-85 ${
              camoStatus.level === 'risk'
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                : camoStatus.level === 'advisory'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                  : 'bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492] border-[#059669]/35 dark:border-[#00D492]/35'
            }`}
          >
            {camoStatus.label} · Inspect
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 cursor-pointer"
          >
            {copyOk ? '✓ Copied MD' : 'Copy MD'}
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            title="Copy a link with only design & layout settings (no CV, email, or photos)"
            className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#6366F1]/35 bg-[#6366F1]/10 text-[#6366F1] dark:text-[#818CF8] hover:bg-[#6366F1]/18 transition cursor-pointer whitespace-nowrap"
          >
            {shareCopied ? '✓ Link Copied' : 'Share Link'}
          </button>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={exportingZip}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition cursor-pointer"
          >
            {exportingZip ? 'Exporting...' : 'Download ZIP'}
          </button>

          <a
            href={studioUrl('guide')}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#656D76] dark:text-[#8B949E] hover:text-[#6366F1] dark:hover:text-[#818CF8] transition whitespace-nowrap"
          >
            Upload steps →
          </a>
        </div>
      </header>

      {sharedNotice && (
        <div
          role="status"
          aria-live="polite"
          data-share-notice="true"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#6366F1]/35 bg-[#6366F1]/10 px-4 py-2.5 text-xs text-[#1F2328] dark:text-[#E6EDF3]"
        >
          <span className="font-medium text-[#6366F1] dark:text-[#818CF8]">{sharedNotice}</span>
          <button
            type="button"
            aria-label="Dismiss share notice"
            onClick={() => setSharedNotice(null)}
            className="px-2 py-0.5 rounded-lg text-xs font-bold text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {copyNoticeVisible && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#059669]/35 dark:border-[#00D492]/35 bg-[#059669]/10 dark:bg-[#00D492]/10 px-4 py-3 text-xs text-[#1F2328] dark:text-[#E6EDF3]"
        >
          <div className="space-y-0.5">
            <div className="font-bold text-[#059669] dark:text-[#00D492]">
              README.md copied — don&apos;t forget the assets/ folder.
            </div>
            <p className="text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
              Your stat cards are self-hosted inside <code className="font-mono">./assets/</code>. Paste <code className="font-mono">README.md</code> into your <code className="font-mono">username/username</code> repo and upload the <code className="font-mono">assets/</code> folder so every card renders.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadAssetsOnly}
              disabled={exportingAssets}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#059669] hover:opacity-90 text-white disabled:opacity-50 transition cursor-pointer whitespace-nowrap"
            >
              {exportingAssets ? 'Packaging...' : 'Download assets only'}
            </button>
            <a
              href={studioUrl('guide')}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-[#059669]/40 dark:border-[#00D492]/40 text-[#059669] dark:text-[#00D492] hover:bg-[#059669]/10 transition whitespace-nowrap"
            >
              Open upload steps →
            </a>
            <button
              type="button"
              aria-label="Dismiss copy notice"
              onClick={() => setCopyNoticeVisible(false)}
              className="px-2 py-1 rounded-lg text-xs font-bold text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Left Controls + Right Live Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 rp-grid-gap items-start">
        {/* LEFT SIDEBAR: 5 Clean Tabs */}
        <aside className="lg:col-span-4 xl:col-span-4 rounded-2xl liquid-glass overflow-hidden lg:sticky lg:top-24">
          {/* Tab Strip */}
          <nav
            aria-label="Customization sections"
            className="grid grid-cols-5 border-b border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.03]"
          >
            {(
              [
                ['layout', 'Layout'],
                ['theme', 'Theme'],
                ['motion', 'Motion'],
                ['media', 'Media'],
                ['data', 'Data'],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-2.5 text-[11px] font-bold transition cursor-pointer border-b-2 ${
                  activeTab === tabId
                    ? 'border-[#6366F1] text-[#6366F1] dark:text-[#818CF8] bg-white/50 dark:bg-white/[0.07]'
                    : 'border-transparent text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Tab Panel Content */}
          <div className="p-5 space-y-5 max-h-[74vh] overflow-y-auto overscroll-contain text-xs">
            {/* ==================== TAB 1: LAYOUT & WIDGETS ==================== */}
            {activeTab === 'layout' && (
              <div className="space-y-5">
                {/* Selected Widget Inspector */}
                {selectedSelection ? (
                  <div className="rounded-xl p-3.5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#6366F1]/40 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#6366F1] dark:text-[#818CF8]">
                          Selected Widget
                        </div>
                        <div className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                          {WIDGET_CATALOG[selectedSelection.widget.type].label}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveWidget(selectedSelection.widget.id)}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>

                    {/* Variant Picker */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                        Visual Style Variant
                      </label>
                      <select
                        aria-label="Visual style variant"
                        value={
                          selectedSelection.widget.variant ||
                          WIDGET_CATALOG[selectedSelection.widget.type].defaultVariant
                        }
                        onChange={(e) => updateSelectedWidget({ variant: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      >
                        {WIDGET_VARIANTS[selectedSelection.widget.type].map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Custom Title */}
                    {selectedSelection.widget.type !== 'hero' &&
                      selectedSelection.widget.type !== 'socials' && (
                        <div className="space-y-1">
                          <label className="block text-[11px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                            Section Heading
                          </label>
                          <input
                            type="text"
                            aria-label="Section heading"
                            value={selectedSelection.widget.title || ''}
                            onChange={(e) => updateSelectedWidget({ title: e.target.value })}
                            placeholder={WIDGET_CATALOG[selectedSelection.widget.type].label}
                            className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                        </div>
                      )}

                    {/* Custom Tagline / Caption for Hero & Media Banner */}
                    {(selectedSelection.widget.type === 'hero' ||
                      selectedSelection.widget.type === 'media-banner') && (
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                          {selectedSelection.widget.type === 'hero'
                            ? 'Custom Hero Tagline (optional)'
                            : 'Custom Banner Quote / Caption'}
                        </label>
                        <input
                          type="text"
                          aria-label={
                            selectedSelection.widget.type === 'hero'
                              ? 'Custom hero tagline'
                              : 'Custom banner caption'
                          }
                          value={selectedSelection.widget.customText || ''}
                          onChange={(e) => updateSelectedWidget({ customText: e.target.value })}
                          placeholder="Leave blank to use profile default"
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                      </div>
                    )}

                    {/* Alignment */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                        Alignment
                      </span>
                      <div className="inline-flex rounded-lg border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden">
                        {(['left', 'center'] as HeaderAlign[]).map((align) => (
                          <button
                            key={align}
                            type="button"
                            onClick={() => updateSelectedWidget({ align })}
                            className={`px-2.5 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                              (selectedSelection.widget.align ?? activeDoc.alignment) === align
                                ? 'bg-[#6366F1] text-white'
                                : 'bg-white dark:bg-[#161B22] text-[#656D76] dark:text-[#8B949E]'
                            }`}
                          >
                            {align}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Open-Source empty-state auto-hide notice */}
                    {selectedSelection.widget.type === 'open-source' &&
                      (combinedProfile.openSourceContributions?.length ?? 0) === 0 && (
                        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-snug text-amber-800 dark:text-amber-200">
                          Auto-hidden in exported README until you add an open-source contribution in the Data tab.
                        </div>
                      )}

                    {/* Max Items for Skills / Projects / Journey / Publications / Open-Source / Certifications */}
                    {(selectedSelection.widget.type === 'skills' ||
                      selectedSelection.widget.type === 'projects' ||
                      selectedSelection.widget.type === 'journey' ||
                      selectedSelection.widget.type === 'publications' ||
                      selectedSelection.widget.type === 'open-source' ||
                      selectedSelection.widget.type === 'certifications') && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-semibold text-[#656D76] dark:text-[#8B949E]">
                            Max Items Shown
                          </span>
                          <span className="font-mono font-bold text-[#6366F1]">
                            {selectedSelection.widget.maxItems ??
                              (selectedSelection.widget.type === 'skills' ? 16 : 4)}
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label="Maximum items shown"
                          min={selectedSelection.widget.type === 'skills' ? 4 : 1}
                          max={
                            selectedSelection.widget.type === 'skills'
                              ? 24
                              : selectedSelection.widget.type === 'projects' ||
                                  selectedSelection.widget.type === 'journey'
                                ? 5
                                : 6
                          }
                          value={
                            selectedSelection.widget.maxItems ??
                            (selectedSelection.widget.type === 'skills' ? 16 : 4)
                          }
                          onChange={(e) =>
                            updateSelectedWidget({ maxItems: Number(e.target.value) })
                          }
                          className="w-full accent-[#6366F1]"
                        />
                      </div>
                    )}

                    {/* Pair With Next Row Helper */}
                    {selectedSelection.row.slots.length === 1 &&
                      selectedSelection.rowIndex < activeDoc.rows.length - 1 &&
                      WIDGET_CATALOG[selectedSelection.widget.type].canPairSideBySide &&
                      activeDoc.rows[selectedSelection.rowIndex + 1].slots.length === 1 &&
                      WIDGET_CATALOG[
                        activeDoc.rows[selectedSelection.rowIndex + 1].slots[0].type
                      ].canPairSideBySide && (
                        <button
                          type="button"
                          onClick={() => handlePairWithNextRow(selectedSelection.rowIndex)}
                          className="w-full py-1.5 rounded-lg text-[11px] font-semibold bg-[#6366F1]/12 text-[#6366F1] dark:text-[#818CF8] hover:bg-[#6366F1]/20 cursor-pointer"
                        >
                          ⫴ Pair Side-by-Side With Row {selectedSelection.rowIndex + 2}
                        </button>
                      )}
                  </div>
                ) : (
                  <p className="rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-dashed border-[#D0D7DE] dark:border-[#30363D] text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
                    Click any card on the live preview to change its variant, title, or split-row
                    pairing.
                  </p>
                )}

                {/* Add Any of the 14 Widgets */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                      Add Section Widget (14)
                    </h2>
                    {canPairSelectedWithNew && (
                      <span className="text-[10px] font-semibold text-[#6366F1]">
                        Pair beside selected available
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {(Object.keys(WIDGET_CATALOG) as WidgetType[]).map((type) => {
                      const meta = WIDGET_CATALOG[type];
                      return (
                        <div
                          key={type}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                              {meta.label}
                            </div>
                            <div className="text-[10.5px] text-[#656D76] dark:text-[#8B949E] truncate">
                              {meta.shortDesc}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {canPairSelectedWithNew && meta.canPairSideBySide && (
                              <button
                                type="button"
                                onClick={() => handleAddWidget(type, true)}
                                title="Pair beside the currently selected widget"
                                className="px-2 py-1 rounded-lg text-[10.5px] font-semibold bg-[#6366F1]/12 text-[#6366F1] dark:text-[#818CF8] hover:bg-[#6366F1]/22 cursor-pointer"
                              >
                                + Pair
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAddWidget(type, false)}
                              className="px-2 py-1 rounded-lg text-[10.5px] font-semibold bg-[#1F2328] dark:bg-[#E6EDF3] text-white dark:text-[#0D1117] hover:opacity-90 cursor-pointer"
                            >
                              + Row
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Labs · Experimental Screenshot Cloner */}
                <details
                  ref={labsRef}
                  open={labsOpen}
                  onToggle={(e) => setLabsOpen((e.currentTarget as HTMLDetailsElement).open)}
                  data-labs-section="screenshot"
                  className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] p-3 space-y-2.5"
                >
                  <summary className="cursor-pointer font-bold text-[#1F2328] dark:text-[#E6EDF3] flex items-center justify-between gap-2">
                    <span>Labs · Experimental</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6366F1] dark:text-[#818CF8]">
                      Screenshot to Layout
                    </span>
                  </summary>
                  <p className="text-[10.5px] leading-relaxed text-[#656D76] dark:text-[#8B949E]">
                    Optional AI Vision feature: sends your screenshot over HTTPS to estimate layout structure. Nothing is stored.
                  </p>
                  <ScreenshotClonerCard
                    onApplyLayout={(clonedDoc) => {
                      mutateDoc(() => clonedDoc);
                      setViewMode('edit');
                    }}
                  />
                </details>
              </div>
            )}

            {/* ==================== TAB 2: THEME & TYPOGRAPHY ==================== */}
            {/* ==================== TAB 2: THEME & TYPOGRAPHY ==================== */}
            {activeTab === 'theme' && (
              <div className="space-y-5">
                {/* Surface Mode & Dual Theme */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                      Canvas Surface
                    </span>
                    <div className="inline-flex rounded-lg border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden">
                      {(['dark', 'light'] as SurfaceMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => handleSurfaceSwitch(mode)}
                          className={`px-3 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                            activeDoc.surfaceMode === mode
                              ? 'bg-[#6366F1] text-white'
                              : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-start justify-between gap-3 rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] cursor-pointer">
                    <div>
                      <div className="font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                        Auto Dual-Theme Export (&lt;picture&gt;)
                      </div>
                      <div className="text-[10.5px] text-[#656D76] dark:text-[#8B949E]">
                        Exports both Dark and Light SVGs so GitHub adapts to every visitor’s theme.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeDoc.exportDualTheme}
                      onChange={(e) =>
                        mutateDoc((d) => ({ ...d, exportDualTheme: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#6366F1]"
                    />
                  </label>
                </div>

                {/* Single Color vs Gradient Mode + Custom HEX Inputs */}
                <div className="space-y-3 rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                      Accent Style
                    </span>
                    <div className="inline-flex rounded-lg border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden">
                      {(
                        [
                          ['gradient', 'Gradient'],
                          ['single', 'Single Color'],
                        ] as const
                      ).map(([modeId, label]) => {
                        const isSelected = (activeDoc.palette.accentMode ?? 'gradient') === modeId;
                        return (
                          <button
                            key={modeId}
                            type="button"
                            onClick={() =>
                              mutateDoc((d) => ({
                                ...d,
                                palette: {
                                  ...d.palette,
                                  accentMode: modeId,
                                  accent: modeId === 'single' ? d.palette.primary : d.palette.accent,
                                },
                              }))
                            }
                            className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                              isSelected
                                ? 'bg-[#6366F1] text-white'
                                : 'bg-white dark:bg-[#161B22] text-[#656D76] dark:text-[#8B949E]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Swatch Bar */}
                  <div
                    className="h-7 rounded-lg border border-white/15 shadow-inner"
                    style={{
                      background:
                        (activeDoc.palette.accentMode ?? 'gradient') === 'single'
                          ? activeDoc.palette.primary
                          : `linear-gradient(${activeDoc.palette.gradientAngle ?? 135}deg, ${activeDoc.palette.primary}, ${activeDoc.palette.accent})`,
                    }}
                  />

                  {/* Custom #HEX Inputs */}
                  <div
                    className={`grid gap-2 ${
                      (activeDoc.palette.accentMode ?? 'gradient') === 'single'
                        ? 'grid-cols-1'
                        : 'grid-cols-2'
                    }`}
                  >
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                        {(activeDoc.palette.accentMode ?? 'gradient') === 'single'
                          ? 'Single Color (#HEX)'
                          : 'Gradient Start (#HEX)'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label={
                            (activeDoc.palette.accentMode ?? 'gradient') === 'single'
                              ? 'Single color picker'
                              : 'Gradient start color picker'
                          }
                          value={activeDoc.palette.primary}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setHexPrimaryInput(val);
                            mutateDoc((d) => ({
                              ...d,
                              palette: {
                                ...d.palette,
                                primary: val,
                                accent:
                                  d.palette.accentMode === 'single' ? val : d.palette.accent,
                              },
                            }));
                          }}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border-0 shrink-0"
                        />
                        <input
                          type="text"
                          aria-label={
                            (activeDoc.palette.accentMode ?? 'gradient') === 'single'
                              ? 'Single color hex value'
                              : 'Gradient start hex value'
                          }
                          value={hexPrimaryInput}
                          maxLength={7}
                          placeholder="#38BDF8"
                          onChange={(e) => {
                            const raw = e.target.value.toUpperCase();
                            setHexPrimaryInput(raw);
                            const valid = normalizeHexOrNull(raw);
                            if (valid) {
                              mutateDoc((d) => ({
                                ...d,
                                palette: {
                                  ...d.palette,
                                  primary: valid,
                                  accent:
                                    d.palette.accentMode === 'single' ? valid : d.palette.accent,
                                },
                              }));
                            }
                          }}
                          className="w-full min-w-0 px-2 py-1 rounded-lg font-mono text-[11px] bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                      </div>
                    </div>

                    {(activeDoc.palette.accentMode ?? 'gradient') === 'gradient' && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                          Gradient End (#HEX)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            aria-label="Gradient end color picker"
                            value={activeDoc.palette.accent}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setHexAccentInput(val);
                              mutateDoc((d) => ({
                                ...d,
                                palette: { ...d.palette, accent: val },
                              }));
                            }}
                            className="w-7 h-7 rounded cursor-pointer bg-transparent border-0 shrink-0"
                          />
                          <input
                            type="text"
                            aria-label="Gradient end hex value"
                            value={hexAccentInput}
                            maxLength={7}
                            placeholder="#2DD4BF"
                            onChange={(e) => {
                              const raw = e.target.value.toUpperCase();
                              setHexAccentInput(raw);
                              const valid = normalizeHexOrNull(raw);
                              if (valid) {
                                mutateDoc((d) => ({
                                  ...d,
                                  palette: { ...d.palette, accent: valid },
                                }));
                              }
                            }}
                            className="w-full min-w-0 px-2 py-1 rounded-lg font-mono text-[11px] bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Gradient Angle Slider */}
                  {(activeDoc.palette.accentMode ?? 'gradient') === 'gradient' && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="font-semibold text-[#656D76] dark:text-[#8B949E]">
                          Gradient Angle
                        </span>
                        <span className="font-mono font-bold text-[#6366F1]">
                          {activeDoc.palette.gradientAngle ?? 135}°
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Gradient angle in degrees"
                        min={0}
                        max={360}
                        step={15}
                        value={activeDoc.palette.gradientAngle ?? 135}
                        onChange={(e) =>
                          mutateDoc((d) => ({
                            ...d,
                            palette: {
                              ...d.palette,
                              gradientAngle: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-[#6366F1]"
                      />
                    </div>
                  )}
                </div>

                {/* Curated Gradient OR Single Color Swatches */}
                {(activeDoc.palette.accentMode ?? 'gradient') === 'gradient' ? (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                      Gradient Presets ({GRADIENT_THEME_PRESETS.length})
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {GRADIENT_THEME_PRESETS.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() =>
                            mutateDoc((d) => ({
                              ...d,
                              palette: {
                                ...d.palette,
                                accentMode: 'gradient',
                                primary: g.primary,
                                accent: g.accent,
                                gradientAngle: g.angle,
                              },
                            }))
                          }
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] hover:border-[#6366F1]/60 text-left cursor-pointer"
                        >
                          <span
                            className="w-5 h-5 rounded-md shrink-0 border border-white/20"
                            style={{
                              background: `linear-gradient(${g.angle}deg, ${g.primary}, ${g.accent})`,
                            }}
                          />
                          <span className="text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                            {g.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                      Single Color Presets ({SINGLE_COLOR_PRESETS.length})
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {SINGLE_COLOR_PRESETS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() =>
                            mutateDoc((d) => ({
                              ...d,
                              palette: {
                                ...d.palette,
                                accentMode: 'single',
                                primary: c.hex,
                                accent: c.hex,
                              },
                            }))
                          }
                          className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] hover:border-[#6366F1]/60 text-left cursor-pointer"
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span className="text-[10.5px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                            {c.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Full Theme Surface Presets */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Full Canvas Themes
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {COLOR_PRESETS.slice(0, 6).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyColorPreset(preset)}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] hover:border-[#6366F1]/60 text-left cursor-pointer"
                      >
                        <span className="flex items-center -space-x-1 shrink-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/30"
                            style={{ backgroundColor: preset.primary }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/30"
                            style={{ backgroundColor: preset.accent }}
                          />
                        </span>
                        <span className="text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                          {preset.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Surface Color Pickers */}
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['canvasBg', 'Canvas BG'],
                      ['cardBg', 'Card BG'],
                      ['border', 'Border'],
                      ['text', 'Body Text'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex flex-col gap-1 rounded-xl p-2 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]"
                    >
                      <span className="text-[10px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                        {label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={activeDoc.palette[key]}
                          onChange={(e) =>
                            mutateDoc((d) => ({
                              ...d,
                              palette: { ...d.palette, [key]: e.target.value },
                            }))
                          }
                          className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                        />
                        <span className="text-[10px] font-mono text-[#1F2328] dark:text-[#E6EDF3]">
                          {activeDoc.palette[key]}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>

                {/* Badge Color Mode */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Badge & Icon Color Mode
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BADGE_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => mutateDoc((d) => ({ ...d, badgeColorMode: m.id }))}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                          activeDoc.badgeColorMode === m.id
                            ? 'bg-[#6366F1] text-white border-[#6366F1]'
                            : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 18 Curated Fonts + Spacing Controls */}
                <div className="space-y-3 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                      Typography ({FONT_PRESETS.length} Fonts) & Spacing
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        mutateDoc((d) => ({
                          ...d,
                          typography: { ...DEFAULT_TYPOGRAPHY },
                          animation: { ...d.animation, borderRadius: DEFAULT_TYPOGRAPHY.cardRadius },
                        }))
                      }
                      className="text-[10.5px] font-semibold text-[#6366F1] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                      Font Family
                    </label>
                    <select
                      aria-label="Font family"
                      value={activeDoc.typography.fontId}
                      onChange={(e) =>
                        updateTypography({
                          fontId: e.target.value as TypographyConfig['fontId'],
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                    >
                      <optgroup label="Modern Futuristic (5)">
                        {FONT_PRESETS.filter((f) => f.tag === 'Futuristic').map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} · {f.tag}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Fancy & Expressive (6)">
                        {FONT_PRESETS.filter((f) => f.tag.startsWith('Fancy')).map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} · {f.tag}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Core Editorial & Mono (7)">
                        {FONT_PRESETS.filter(
                          (f) => f.tag !== 'Futuristic' && !f.tag.startsWith('Fancy')
                        ).map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} · {f.tag}
                          </option>
                        ))}
                      </optgroup>
                    </select>

                    {/* Live Font Specimen Preview */}
                    <div
                      className="rounded-xl px-3 py-2 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3] truncate"
                      style={{
                        fontFamily:
                          FONT_PRESETS.find((f) => f.id === activeDoc.typography.fontId)?.sans ||
                          'inherit',
                      }}
                    >
                      {combinedProfile.name || 'Krishna Kamol Roy Shuvo'} — Aa Bb 0123
                    </div>
                  </div>

                  {(
                    [
                      ['fontScale', 'Font Scale', 0.85, 1.25, 0.05, (v: number) => `${v.toFixed(2)}×`],
                      ['lineHeight', 'Line Height', 1.2, 2.0, 0.05, (v: number) => v.toFixed(2)],
                      [
                        'letterSpacing',
                        'Letter Spacing',
                        -0.5,
                        2.5,
                        0.1,
                        (v: number) => `${v.toFixed(1)}px`,
                      ],
                      ['wordSpacing', 'Word Spacing', 0, 6, 0.5, (v: number) => `${v.toFixed(1)}px`],
                      ['cardRadius', 'Card Corner Radius', 0, 28, 2, (v: number) => `${v}px`],
                      ['sectionGap', 'Section Gap', 8, 36, 2, (v: number) => `${v}px`],
                    ] as const
                  ).map(([key, label, min, max, step, fmt]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-semibold text-[#656D76] dark:text-[#8B949E]">
                          {label}
                        </span>
                        <span className="font-mono font-bold text-[#6366F1]">
                          {fmt(activeDoc.typography[key])}
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label={label}
                        min={min}
                        max={max}
                        step={step}
                        value={activeDoc.typography[key]}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          if (key === 'cardRadius') {
                            mutateDoc((d) => ({
                              ...d,
                              typography: { ...d.typography, cardRadius: num },
                              animation: { ...d.animation, borderRadius: num },
                            }));
                          } else {
                            updateTypography({ [key]: num });
                          }
                        }}
                        className="w-full accent-[#6366F1]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== TAB 3: ANIMATION STUDIO ==================== */}
            {activeTab === 'motion' && (
              <div className="space-y-4">
                <label className="flex items-center justify-between gap-3 rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] cursor-pointer">
                  <div>
                    <div className="font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                      Enable Pure-SVG Motion
                    </div>
                    <div className="text-[10.5px] text-[#656D76] dark:text-[#8B949E]">
                      100% GitHub-safe CSS @keyframes inside self-hosted SVGs (zero JS).
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeDoc.animation.enabled}
                    onChange={(e) => updateAnimation({ enabled: e.target.checked })}
                    className="accent-[#6366F1]"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Motion Speed
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['calm', 'normal', 'vivid'] as AnimationSpeed[]).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => updateAnimation({ speed: spd })}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize cursor-pointer border ${
                          activeDoc.animation.speed === spd
                            ? 'bg-[#6366F1] text-white border-[#6366F1]'
                            : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                        }`}
                      >
                        {spd}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Motion Border Width & Corner Radius Sliders */}
                <div className="rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Motion Border Geometry
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-[#656D76] dark:text-[#8B949E]">
                        Border Stroke Width
                      </span>
                      <span className="font-mono font-bold text-[#6366F1]">
                        {(activeDoc.animation.borderWidth ?? 1.8).toFixed(1)}px
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Border stroke width"
                      min={1}
                      max={6}
                      step={0.2}
                      value={activeDoc.animation.borderWidth ?? 1.8}
                      onChange={(e) =>
                        updateAnimation({ borderWidth: Number(e.target.value) })
                      }
                      className="w-full accent-[#6366F1]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-[#656D76] dark:text-[#8B949E]">
                        Motion Border Radius
                      </span>
                      <span className="font-mono font-bold text-[#6366F1]">
                        {activeDoc.animation.borderRadius ?? activeDoc.typography.cardRadius}px
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Motion border radius"
                      min={0}
                      max={28}
                      step={2}
                      value={activeDoc.animation.borderRadius ?? activeDoc.typography.cardRadius}
                      onChange={(e) => {
                        const r = Number(e.target.value);
                        mutateDoc((d) => ({
                          ...d,
                          typography: { ...d.typography, cardRadius: r },
                          animation: { ...d.animation, borderRadius: r },
                        }));
                      }}
                      className="w-full accent-[#6366F1]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-[#656D76] dark:text-[#8B949E]">
                        Border Opacity
                      </span>
                      <span className="font-mono font-bold text-[#6366F1]">
                        {Math.round((activeDoc.animation.borderOpacity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Border opacity"
                      min={0.25}
                      max={1}
                      step={0.05}
                      value={activeDoc.animation.borderOpacity ?? 1}
                      onChange={(e) =>
                        updateAnimation({ borderOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-[#6366F1]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-[#656D76] dark:text-[#8B949E]">
                        Glow Intensity
                      </span>
                      <span className="font-mono font-bold text-[#6366F1]">
                        {(activeDoc.animation.glowIntensity ?? 1).toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Glow intensity"
                      min={0}
                      max={2}
                      step={0.1}
                      value={activeDoc.animation.glowIntensity ?? 1}
                      onChange={(e) =>
                        updateAnimation({ glowIntensity: Number(e.target.value) })
                      }
                      className="w-full accent-[#6366F1]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Card Architectural Chrome ({CARD_CHROME_OPTIONS.length})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CARD_CHROME_OPTIONS.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => mutateDoc((d) => ({ ...d, cardChrome: ch.id }))}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border text-left ${
                          (activeDoc.cardChrome ?? 'default') === ch.id
                            ? 'bg-[#6366F1] text-white border-[#6366F1]'
                            : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                        }`}
                      >
                        {ch.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Card Border Animation ({BORDER_EFFECTS.length})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BORDER_EFFECTS.map((fx) => (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => updateAnimation({ borderEffect: fx.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border text-left ${
                          activeDoc.animation.borderEffect === fx.id
                            ? 'bg-[#6366F1] text-white border-[#6366F1]'
                            : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                        }`}
                      >
                        {fx.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Headline Text Motion ({TEXT_EFFECTS.length})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TEXT_EFFECTS.map((fx) => (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => updateAnimation({ textEffect: fx.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border text-left ${
                          activeDoc.animation.textEffect === fx.id
                            ? 'bg-[#6366F1] text-white border-[#6366F1]'
                            : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                        }`}
                      >
                        {fx.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Background Atmosphere ({BG_EFFECTS.length})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BG_EFFECTS.map((fx) => (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => updateAnimation({ backgroundEffect: fx.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border text-left ${
                          activeDoc.animation.backgroundEffect === fx.id
                            ? 'bg-[#6366F1] text-white border-[#6366F1]'
                            : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                        }`}
                      >
                        {fx.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB 4: LOCAL MEDIA VAULT ==================== */}
            {activeTab === 'media' && (
              <MediaStudioPanel
                vaultRecords={vaultRecords}
                activeDoc={activeDoc}
                mediaUploading={mediaUploading}
                mediaMsg={mediaMsg}
                mediaInputRef={mediaInputRef}
                onUploadChange={handleMediaUpload}
                onUpdateMedia={handleUpdateMediaAsset}
                onAssignHeroMedia={handleAssignHeroMedia}
                onSetHeroMediaPosition={handleSetHeroMediaPosition}
                onInsertMediaRow={handleInsertMediaRow}
                onPairMediaWithRow={handlePairMediaWithRow}
                onDeleteVaultItem={handleDeleteVaultItem}
              />
            )}

            {/* ==================== TAB 5: DATA, CV TOGGLES & DRAFTS ==================== */}
            {activeTab === 'data' && (
              <div className="space-y-5">
                {/* GitHub Sync */}
                <form onSubmit={handleGitHubSync} className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    GitHub Username
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="GitHub username to sync"
                      value={ghInput}
                      onChange={(e) => setGhInput(e.target.value)}
                      placeholder="username"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                    />
                    <button
                      type="submit"
                      disabled={ghLoading}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6366F1] text-white disabled:opacity-50 cursor-pointer"
                    >
                      {ghLoading ? '...' : 'Sync'}
                    </button>
                  </div>
                  {ghMsg && (
                    ghMsg.type === 'ok' ? (
                      <p className="text-[11px] text-[#059669] dark:text-[#00D492]">
                        {ghMsg.text}
                      </p>
                    ) : (
                      <div
                        role="alert"
                        className="flex items-center justify-between gap-2 text-[11px] text-rose-600 dark:text-rose-400"
                      >
                        <span>{ghMsg.text}</span>
                        {ghMsg.canRetry && (
                          <button
                            type="button"
                            disabled={ghLoading}
                            onClick={runGitHubSync}
                            className="px-2 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-700 cursor-pointer shrink-0"
                          >
                            Retry
                          </button>
                        )}
                      </div>
                    )
                  )}
                </form>

                {/* CV Upload & Granular Merge Toggles */}
                <div className="space-y-2.5 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                      CV / Resume Data
                    </span>
                    <input
                      ref={cvInputRef}
                      type="file"
                      aria-label="Upload CV file (PDF, DOCX, TXT, or Markdown)"
                      accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                      onChange={handleCvUpload}
                      className="hidden"
                    />
                    <div className="flex items-center gap-1.5">
                      {studio.cvPatch && (
                        <button
                          type="button"
                          onClick={handleRemoveCv}
                          className="px-2 py-1 rounded-lg text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={cvLoading}
                        onClick={() => cvInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1] cursor-pointer"
                      >
                        {cvLoading ? 'Parsing...' : studio.cvPatch ? 'Replace CV' : 'Upload CV'}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-1.5 text-[11px] text-[#656D76] dark:text-[#8B949E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(studio.aiCvEnhancementEnabled)}
                      onChange={(e) => {
                        const next = updateStudioState((prev) => ({
                          ...prev,
                          aiCvEnhancementEnabled: e.target.checked,
                        }));
                        setStudio(next);
                      }}
                      className="accent-[#6366F1]"
                    />
                    <span>Optional: refine CV extraction with AI (not stored)</span>
                  </label>

                  {cvMsg && (
                    <p
                      className={`text-[11px] ${
                        cvMsg.type === 'ok'
                          ? 'text-[#059669] dark:text-[#00D492]'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {cvMsg.text}
                    </p>
                  )}

                  {cvSummary.hasCv && (
                    <div className="space-y-2 rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                      <div className="text-[11px] font-semibold text-[#059669] dark:text-[#00D492]">
                        Active CV: {studio.cvFilename || 'Resume'}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {CV_TOGGLE_ITEMS.map(({ key, label }) => (
                          <label
                            key={key}
                            className="flex items-center gap-1.5 text-[11px] text-[#1F2328] dark:text-[#E6EDF3] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={studio.cvToggles[key]}
                              onChange={() => toggleCvField(key)}
                              className="accent-[#059669] dark:accent-[#00D492]"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick Manual Profile Overrides */}
                <div className="space-y-2 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Quick Text Overrides
                  </div>
                  {(
                    [
                      ['name', 'Display Name', combinedProfile.name],
                      [
                        'roleCustom',
                        'Headline / Role',
                        resolveDropdownValue(
                          combinedProfile.rolePreset,
                          combinedProfile.roleCustom
                        ),
                      ],
                      ['location', 'Location', combinedProfile.location],
                      ['portfolio', 'Portfolio URL', combinedProfile.portfolio],
                      ['linkedin', 'LinkedIn URL', combinedProfile.linkedin],
                      ['email', 'Public Email', combinedProfile.email],
                    ] as const
                  ).map(([field, label, val]) => (
                    <div key={field} className="space-y-0.5">
                      <label className="text-[10.5px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                        {label}
                      </label>
                      <input
                        type="text"
                        aria-label={label}
                        value={
                          (studio.manualPatch[field] as string | undefined) ?? val ?? ''
                        }
                        onChange={(e) => updateManualField(field, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      {field === 'email' && (
                        <div className="pt-1 flex items-center gap-1" role="group" aria-label="Email visibility">
                          {(
                            [
                              ['contact-link', 'Contact Link'],
                              ['show', 'Show'],
                              ['hide', 'Hide'],
                            ] as const
                          ).map(([mode, text]) => {
                            const active = (activeDoc.emailVisibility ?? 'contact-link') === mode;
                            return (
                              <button
                                key={mode}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  mutateDoc((d) => ({ ...d, emailVisibility: mode }))
                                }
                                className={`flex-1 px-2 py-1 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
                                  active
                                    ? 'bg-[#6366F1] text-white border-[#6366F1]'
                                    : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/60'
                                }`}
                              >
                                {text}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="space-y-0.5">
                    <label className="text-[10.5px] font-semibold text-[#656D76] dark:text-[#8B949E]">
                      Short Bio
                    </label>
                    <textarea
                      rows={3}
                      aria-label="Short bio"
                      value={studio.manualPatch.bio ?? combinedProfile.bio ?? ''}
                      onChange={(e) => updateManualField('bio', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                    />
                  </div>
                </div>

                {/* Editable Project Badge Short Names (N03) */}
                {combinedProfile.projects.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                        Project Badge Short Names
                      </div>
                      <span className="text-[10px] text-[#656D76] dark:text-[#8B949E]">
                        Max 24 chars
                      </span>
                    </div>
                    <p className="text-[10.5px] leading-snug text-[#656D76] dark:text-[#8B949E]">
                      Shorten long titles shown on clickable Repo / Paper / Demo badges without cutting words.
                    </p>
                    <div className="space-y-1.5">
                      {combinedProfile.projects.slice(0, 5).map((proj, pIdx) => {
                        const fallbackShort = resolveProjectBadgeLabel({ ...proj, shortName: '' });
                        return (
                          <div key={proj.id || `${proj.name}-${pIdx}`} className="space-y-0.5">
                            <label className="block text-[10.5px] font-medium text-[#656D76] dark:text-[#8B949E] truncate">
                              {proj.name || `Project ${pIdx + 1}`}
                            </label>
                            <input
                              type="text"
                              maxLength={24}
                              aria-label={`Short badge name for ${proj.name || `Project ${pIdx + 1}`}`}
                              placeholder={fallbackShort}
                              value={proj.shortName ?? ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const next = updateStudioState((prev) => {
                                  const baseProjects = (
                                    prev.manualPatch.projects ?? combinedProfile.projects
                                  ).map((item, idx) =>
                                    idx === pIdx
                                      ? { ...item, shortName: val }
                                      : item
                                  );
                                  return {
                                    ...prev,
                                    manualPatch: {
                                      ...prev.manualPatch,
                                      projects: baseProjects,
                                    },
                                  };
                                });
                                setStudio(next);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Phase 4B: Publications & Awards Editor (T35) */}
                <details className="group pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <summary className="flex items-center justify-between cursor-pointer text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] list-none py-1">
                    <span>Publications &amp; Awards ({combinedProfile.publications?.length ?? 0})</span>
                    <span className="text-[10px] group-open:rotate-180 transition-transform">▾</span>
                  </summary>
                  <div className="mt-2 space-y-2">
                    {(combinedProfile.publications ?? []).map((item, idx) => (
                      <div
                        key={item.id || `${item.title}-${idx}`}
                        className="flex items-start justify-between gap-2 rounded-lg p-2 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                            {item.kind === 'award' ? 'Award' : 'Paper'} · {item.title}
                          </div>
                          <div className="text-[10px] text-[#656D76] dark:text-[#8B949E] truncate">
                            {[item.venue, item.year].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title}`}
                          onClick={() => {
                            const next = updateStudioState((prev) => ({
                              ...prev,
                              manualPatch: {
                                ...prev.manualPatch,
                                publications: (prev.manualPatch.publications ?? combinedProfile.publications ?? []).filter((_, i) => i !== idx),
                              },
                            }));
                            setStudio(next);
                          }}
                          className="text-xs px-1.5 text-[#656D76] dark:text-[#8B949E] hover:text-rose-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <div className="space-y-1.5 rounded-lg p-2 border border-dashed border-[#D0D7DE] dark:border-[#30363D]">
                      <div className="flex gap-1.5">
                        <select
                          aria-label="Publication or award kind"
                          value={newPub.kind}
                          onChange={(e) => setNewPub((p) => ({ ...p, kind: e.target.value as 'publication' | 'award' }))}
                          className="px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        >
                          <option value="publication">Paper</option>
                          <option value="award">Award</option>
                        </select>
                        <input
                          type="text"
                          placeholder="Year"
                          aria-label="Publication year"
                          value={newPub.year}
                          onChange={(e) => setNewPub((p) => ({ ...p, year: e.target.value }))}
                          className="w-20 px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Title"
                        aria-label="Publication title"
                        value={newPub.title}
                        onChange={(e) => setNewPub((p) => ({ ...p, title: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <input
                        type="text"
                        placeholder="Venue / Conference / Organization"
                        aria-label="Publication venue"
                        value={newPub.venue}
                        onChange={(e) => setNewPub((p) => ({ ...p, venue: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <input
                        type="url"
                        placeholder="DOI or link (optional)"
                        aria-label="Publication link"
                        value={newPub.url}
                        onChange={(e) => setNewPub((p) => ({ ...p, url: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newPub.title.trim()) return;
                          const next = updateStudioState((prev) => ({
                            ...prev,
                            manualPatch: {
                              ...prev.manualPatch,
                              publications: [
                                ...(prev.manualPatch.publications ?? combinedProfile.publications ?? []),
                                {
                                  id: `pub-${Date.now()}`,
                                  kind: newPub.kind,
                                  title: newPub.title.trim(),
                                  venue: newPub.venue.trim() || (newPub.kind === 'award' ? 'Honor' : 'Publication'),
                                  year: newPub.year.trim(),
                                  url: newPub.url.trim(),
                                },
                              ],
                            },
                          }));
                          setStudio(next);
                          setNewPub({ kind: newPub.kind, title: '', venue: '', year: '', url: '' });
                        }}
                        className="w-full py-1.5 rounded-md text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white cursor-pointer"
                      >
                        + Add Publication / Award
                      </button>
                    </div>
                  </div>
                </details>

                {/* Phase 4B: Open-Source Contributions Editor (T36) */}
                <details className="group pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <summary className="flex items-center justify-between cursor-pointer text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] list-none py-1">
                    <span>Open-Source PRs ({combinedProfile.openSourceContributions?.length ?? 0})</span>
                    <span className="text-[10px] group-open:rotate-180 transition-transform">▾</span>
                  </summary>
                  <div className="mt-2 space-y-2">
                    <p className="text-[10.5px] leading-snug text-[#656D76] dark:text-[#8B949E]">
                      External merged PRs and issues. Empty lists auto-hide the widget in exported READMEs.
                    </p>
                    {(combinedProfile.openSourceContributions ?? []).map((item, idx) => (
                      <div
                        key={item.id || `${item.repo}-${idx}`}
                        className="flex items-start justify-between gap-2 rounded-lg p-2 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                            {item.state.toUpperCase()} · {item.repo}
                          </div>
                          <div className="text-[10px] text-[#656D76] dark:text-[#8B949E] truncate">
                            {item.title}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title}`}
                          onClick={() => {
                            const next = updateStudioState((prev) => ({
                              ...prev,
                              manualPatch: {
                                ...prev.manualPatch,
                                openSourceContributions: (prev.manualPatch.openSourceContributions ?? combinedProfile.openSourceContributions ?? []).filter((_, i) => i !== idx),
                              },
                            }));
                            setStudio(next);
                          }}
                          className="text-xs px-1.5 text-[#656D76] dark:text-[#8B949E] hover:text-rose-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <div className="space-y-1.5 rounded-lg p-2 border border-dashed border-[#D0D7DE] dark:border-[#30363D]">
                      <div className="flex gap-1.5">
                        <select
                          aria-label="Open-source item kind"
                          value={newOs.kind}
                          onChange={(e) => setNewOs((o) => ({ ...o, kind: e.target.value as 'pr' | 'issue' }))}
                          className="px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        >
                          <option value="pr">PR</option>
                          <option value="issue">Issue</option>
                        </select>
                        <select
                          aria-label="Open-source item state"
                          value={newOs.state}
                          onChange={(e) => setNewOs((o) => ({ ...o, state: e.target.value as 'merged' | 'open' | 'closed' }))}
                          className="px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        >
                          <option value="merged">Merged</option>
                          <option value="open">Open</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        placeholder="owner/repo (e.g. withastro/astro)"
                        aria-label="Open-source repository"
                        value={newOs.repo}
                        onChange={(e) => setNewOs((o) => ({ ...o, repo: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <input
                        type="text"
                        placeholder="PR or issue title"
                        aria-label="Open-source contribution title"
                        value={newOs.title}
                        onChange={(e) => setNewOs((o) => ({ ...o, title: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <input
                        type="url"
                        placeholder="GitHub PR/Issue URL (optional)"
                        aria-label="Open-source contribution URL"
                        value={newOs.url}
                        onChange={(e) => setNewOs((o) => ({ ...o, url: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newOs.repo.trim() || !newOs.title.trim()) return;
                          const next = updateStudioState((prev) => ({
                            ...prev,
                            manualPatch: {
                              ...prev.manualPatch,
                              openSourceContributions: [
                                ...(prev.manualPatch.openSourceContributions ?? combinedProfile.openSourceContributions ?? []),
                                {
                                  id: `os-${Date.now()}`,
                                  repo: newOs.repo.trim(),
                                  title: newOs.title.trim(),
                                  kind: newOs.kind,
                                  state: newOs.state,
                                  url: newOs.url.trim(),
                                  date: newOs.date.trim() || new Date().toISOString().slice(0, 10),
                                },
                              ],
                            },
                          }));
                          setStudio(next);
                          setNewOs({ repo: '', title: '', kind: newOs.kind, state: newOs.state, url: '', date: '' });
                        }}
                        className="w-full py-1.5 rounded-md text-[11px] font-semibold bg-[#059669] hover:bg-[#047857] text-white cursor-pointer"
                      >
                        + Add Open-Source Contribution
                      </button>
                    </div>
                  </div>
                </details>

                {/* Phase 4B: Certifications Editor (T38) */}
                <details className="group pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <summary className="flex items-center justify-between cursor-pointer text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] list-none py-1">
                    <span>Certifications ({combinedProfile.certifications?.length ?? 0})</span>
                    <span className="text-[10px] group-open:rotate-180 transition-transform">▾</span>
                  </summary>
                  <div className="mt-2 space-y-2">
                    {(combinedProfile.certifications ?? []).map((cert, idx) => (
                      <div
                        key={cert.id || `${cert.name}-${idx}`}
                        className="flex items-start justify-between gap-2 rounded-lg p-2 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                            {cert.name}
                          </div>
                          <div className="text-[10px] text-[#656D76] dark:text-[#8B949E] truncate">
                            {[cert.issuer, cert.year].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${cert.name}`}
                          onClick={() => {
                            const next = updateStudioState((prev) => ({
                              ...prev,
                              manualPatch: {
                                ...prev.manualPatch,
                                certifications: (prev.manualPatch.certifications ?? combinedProfile.certifications ?? []).filter((_, i) => i !== idx),
                              },
                            }));
                            setStudio(next);
                          }}
                          className="text-xs px-1.5 text-[#656D76] dark:text-[#8B949E] hover:text-rose-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                    <div className="space-y-1.5 rounded-lg p-2 border border-dashed border-[#D0D7DE] dark:border-[#30363D]">
                      <input
                        type="text"
                        placeholder="Certification name"
                        aria-label="Certification name"
                        value={newCert.name}
                        onChange={(e) => setNewCert((c) => ({ ...c, name: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="Issuer"
                          aria-label="Certification issuer"
                          value={newCert.issuer}
                          onChange={(e) => setNewCert((c) => ({ ...c, issuer: e.target.value }))}
                          className="flex-1 px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                        <input
                          type="text"
                          placeholder="Year"
                          aria-label="Certification year"
                          value={newCert.year}
                          onChange={(e) => setNewCert((c) => ({ ...c, year: e.target.value }))}
                          className="w-20 px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                      </div>
                      <input
                        type="url"
                        placeholder="Verification URL (optional)"
                        aria-label="Certification URL"
                        value={newCert.url}
                        onChange={(e) => setNewCert((c) => ({ ...c, url: e.target.value }))}
                        className="w-full px-2 py-1 rounded-md text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newCert.name.trim()) return;
                          const next = updateStudioState((prev) => ({
                            ...prev,
                            manualPatch: {
                              ...prev.manualPatch,
                              certifications: [
                                ...(prev.manualPatch.certifications ?? combinedProfile.certifications ?? []),
                                {
                                  id: `cert-${Date.now()}`,
                                  name: newCert.name.trim(),
                                  issuer: newCert.issuer.trim() || 'Certified Issuer',
                                  year: newCert.year.trim(),
                                  url: newCert.url.trim(),
                                },
                              ],
                            },
                          }));
                          setStudio(next);
                          setNewCert({ name: '', issuer: '', year: '', url: '' });
                        }}
                        className="w-full py-1.5 rounded-md text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white cursor-pointer"
                      >
                        + Add Certification
                      </button>
                    </div>
                  </div>
                </details>

                {/* Phase 4B: Services & Hire Me Editor (T38) */}
                <details className="group pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <summary className="flex items-center justify-between cursor-pointer text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] list-none py-1">
                    <span>Services &amp; Hire Me</span>
                    <span className="text-[10px] group-open:rotate-180 transition-transform">▾</span>
                  </summary>
                  <div className="mt-2 space-y-1.5">
                    {(() => {
                      const svc = studio.manualPatch.services ?? combinedProfile.services ?? {
                        headline: '',
                        availability: '',
                        offerings: [],
                        ctaLabel: '',
                        ctaUrl: '',
                      };
                      const patchServices = (patch: Partial<typeof svc>) => {
                        const next = updateStudioState((prev) => ({
                          ...prev,
                          manualPatch: {
                            ...prev.manualPatch,
                            services: {
                              ...(prev.manualPatch.services ?? svc),
                              ...patch,
                            },
                          },
                        }));
                        setStudio(next);
                      };
                      return (
                        <>
                          <input
                            type="text"
                            placeholder="Headline (e.g. Available for Full-Stack APIs)"
                            aria-label="Services headline"
                            value={svc.headline}
                            onChange={(e) => patchServices({ headline: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                          <input
                            type="text"
                            placeholder="Availability (e.g. Open for Freelance)"
                            aria-label="Services availability"
                            value={svc.availability}
                            onChange={(e) => patchServices({ availability: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                          <input
                            type="text"
                            placeholder="Offerings (comma-separated)"
                            aria-label="Service offerings"
                            value={svc.offerings.join(', ')}
                            onChange={(e) =>
                              patchServices({
                                offerings: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              placeholder="CTA label"
                              aria-label="Services CTA label"
                              value={svc.ctaLabel}
                              onChange={(e) => patchServices({ ctaLabel: e.target.value })}
                              className="w-28 px-2 py-1.5 rounded-lg text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                            />
                            <input
                              type="url"
                              placeholder="Booking / contact URL"
                              aria-label="Services CTA URL"
                              value={svc.ctaUrl}
                              onChange={(e) => patchServices({ ctaUrl: e.target.value })}
                              className="flex-1 px-2 py-1.5 rounded-lg text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                            />
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </details>

                {/* Auto-Refresh GitHub Action */}
                <div className="space-y-2.5 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Auto-Refresh GitHub Action
                  </div>
                  <label className="flex items-start justify-between gap-3 rounded-xl p-2.5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] cursor-pointer">
                    <div>
                      <div className="text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                        Auto-Refresh Profile via GitHub Actions
                      </div>
                      <div className="text-[10.5px] text-[#656D76] dark:text-[#8B949E]">
                        Bundles <code>.github/workflows/update-readme.yml</code> + zero-dependency refresh script. Uses built-in <code>GITHUB_TOKEN</code>.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={studio.autoRefresh?.enabled ?? DEFAULT_AUTO_REFRESH.enabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const next = updateStudioState((prev) => ({
                          ...prev,
                          autoRefresh: {
                            ...(prev.autoRefresh ?? DEFAULT_AUTO_REFRESH),
                            enabled: checked,
                          },
                        }));
                        setStudio(next);
                      }}
                      className="mt-0.5 accent-[#6366F1]"
                    />
                  </label>

                  {(studio.autoRefresh?.enabled ?? DEFAULT_AUTO_REFRESH.enabled) && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['daily', 'Daily'],
                          ['twice-daily', 'Twice Daily'],
                          ['weekly', 'Weekly'],
                        ] as Array<[AutoRefreshSchedule, string]>
                      ).map(([sched, label]) => {
                        const active =
                          (studio.autoRefresh?.schedule ?? DEFAULT_AUTO_REFRESH.schedule) === sched;
                        return (
                          <button
                            key={sched}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              const next = updateStudioState((prev) => ({
                                ...prev,
                                autoRefresh: {
                                  ...(prev.autoRefresh ?? DEFAULT_AUTO_REFRESH),
                                  schedule: sched,
                                },
                              }));
                              setStudio(next);
                            }}
                            className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                              active
                                ? 'bg-[#6366F1] text-white border-[#6366F1]'
                                : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Saved Drafts & Portable JSON */}
                <div className="space-y-2.5 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                    Drafts & Portable Config
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Draft name"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Draft name..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1F2328] dark:bg-[#E6EDF3] text-white dark:text-[#0D1117] cursor-pointer"
                    >
                      Save
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportStudioConfigJson(studio)}
                      className="flex-1 py-1.5 rounded-lg text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1] cursor-pointer"
                    >
                      Export .readmeprism.json
                    </button>
                    <input
                      ref={configImportRef}
                      type="file"
                      aria-label="Import ReadmePrism JSON configuration"
                      accept=".json,application/json"
                      onChange={handleImportConfigJson}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => configImportRef.current?.click()}
                      className="flex-1 py-1.5 rounded-lg text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1] cursor-pointer"
                    >
                      Import Config
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleClearSessionData}
                    className="w-full py-1.5 rounded-lg text-[11px] font-semibold border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    Clear Session Data
                  </button>

                  {configMsg && (
                    <p className="text-[11px] font-medium text-[#6366F1] dark:text-[#818CF8]">
                      {configMsg}
                    </p>
                  )}

                  {drafts.length > 0 && (
                    <div className="space-y-1.5">
                      {drafts.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                              {d.name}
                            </div>
                            <div className="text-[10px] text-[#8B949E]">
                              @{d.username} · {new Date(d.savedAt).toLocaleDateString()}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleLoadDraft(d)}
                              className="px-2 py-1 rounded text-[10.5px] font-semibold text-[#6366F1] hover:bg-[#6366F1]/10 cursor-pointer"
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDraft(d.id)}
                              className="px-2 py-1 rounded text-[10.5px] font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <PrivacyPanel compact id="studio-privacy" />
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT CANVAS: Interactive Live Preview or Side-by-Side Comparison */}
        <section className="lg:col-span-8 xl:col-span-8 space-y-4">
          {placementNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/10 px-4 py-2.5 text-xs text-[#6366F1] dark:text-[#818CF8]"
            >
              <span>{placementNotice}</span>
              <button
                type="button"
                onClick={() => setPlacementNotice(null)}
                aria-label="Dismiss placement notice"
                className="font-bold hover:opacity-75 cursor-pointer px-1"
              >
                ×
              </button>
            </div>
          )}

          {/* Profile Health Panel */}
          <div
            data-health-panel={healthReport.status}
            className={`rounded-xl border px-4 py-2.5 text-xs space-y-1.5 ${
              healthReport.status === 'healthy'
                ? 'border-[#059669]/35 dark:border-[#00D492]/35 bg-[#059669]/10 dark:bg-[#00D492]/10 text-[#059669] dark:text-[#00D492]'
                : healthReport.status === 'issues'
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-bold">
                {`Profile Health: ${healthReport.summary}`}
              </strong>
            </div>
            {healthReport.issues.length > 0 && (
              <ul className="space-y-1 pt-0.5">
                {healthReport.issues.map((issue) => (
                  <li key={issue.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wide ${
                          issue.severity === 'error'
                            ? 'bg-rose-600 text-white'
                            : issue.severity === 'warning'
                              ? 'bg-amber-600 text-white'
                              : 'bg-sky-600 text-white'
                        }`}
                      >
                        {issue.severity}
                      </span>
                      <span className="font-semibold">{issue.title}:</span>
                      <span className="opacity-85">{issue.detail}</span>
                    </span>
                    {issue.fixAction && issue.fixLabel && (
                      <button
                        type="button"
                        onClick={() => applyHealthFix(issue.fixAction!)}
                        className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer shrink-0"
                      >
                        {issue.fixLabel}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {activeBundle.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              <strong>Export Check:</strong> {activeBundle.warnings.join(' · ')}
            </div>
          )}

          {viewMode === 'compare-design' && baseBundle ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] px-1">
                  Original Premade ({templateDef.name})
                </div>
                <LayoutCanvasPreview
                  bundle={baseBundle}
                  doc={baseDoc}
                  mediaMap={mediaMap}
                  chromeLabel={`${chromeLabel} (Premade)`}
                  sandboxImgPreview={sandboxImgPreview}
                  previewViewport={previewViewport}
                />
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6366F1] dark:text-[#818CF8] px-1">
                  Your Customized Design
                </div>
                <LayoutCanvasPreview
                  bundle={activeBundle}
                  doc={activeDoc}
                  mediaMap={mediaMap}
                  chromeLabel={`${chromeLabel} (Custom)`}
                  sandboxImgPreview={sandboxImgPreview}
                  previewViewport={previewViewport}
                />
              </div>
            </div>
          ) : viewMode === 'compare-cv' && ghOnlyBundle ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] px-1">
                  GitHub Only
                </div>
                <LayoutCanvasPreview
                  bundle={ghOnlyBundle}
                  doc={activeDoc}
                  mediaMap={mediaMap}
                  chromeLabel={`${chromeLabel} (GitHub Only)`}
                  sandboxImgPreview={sandboxImgPreview}
                  previewViewport={previewViewport}
                />
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#00D492] px-1">
                  GitHub + CV Combined
                </div>
                <LayoutCanvasPreview
                  bundle={activeBundle}
                  doc={activeDoc}
                  mediaMap={mediaMap}
                  chromeLabel={`${chromeLabel} (GitHub + CV)`}
                  sandboxImgPreview={sandboxImgPreview}
                  previewViewport={previewViewport}
                />
              </div>
            </div>
          ) : (
            <LayoutCanvasPreview
              bundle={activeBundle}
              doc={activeDoc}
              mediaMap={mediaMap}
              chromeLabel={chromeLabel}
              sandboxImgPreview={sandboxImgPreview}
              previewViewport={previewViewport}
              editable
              selectedWidgetId={selectedWidgetId}
              onSelectWidget={(widget) => {
                setSelectedWidgetId(widget.id);
                setActiveTab('layout');
              }}
              onSwapRow={handleSwapRow}
              onCycleRatio={handleCycleRatio}
              onUnpairRow={handleUnpairRow}
              onMoveRow={handleMoveRow}
              onDropRow={handleDropRow}
              onRemoveWidget={handleRemoveWidget}
            />
          )}

          {/* Bottom Status Strip & Raw Markdown Drawer */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#656D76] dark:text-[#8B949E]">
            <span>
              {activeBundle.stats.rowCount} rows · {activeBundle.stats.widgetCount} widgets ·{' '}
              {activeBundle.stats.svgCount} SVG files
              {activeBundle.stats.mediaCount > 0
                ? ` · ${activeBundle.stats.mediaCount} local media`
                : ''}
            </span>
            <button
              type="button"
              onClick={() => setShowMarkdown((v) => !v)}
              className="font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline cursor-pointer"
            >
              {showMarkdown ? 'Hide README.md' : 'Inspect Generated README.md'}
            </button>
          </div>

          {showMarkdown && (
            <div className="rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#0D1117] text-[#E6EDF3] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-[#30363D] text-xs font-mono">
                <span>README.md</span>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="px-2.5 py-1 rounded-lg bg-[#21262D] hover:bg-[#30363D] cursor-pointer"
                >
                  {copyOk ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-[11.5px] leading-relaxed font-mono overflow-x-auto max-h-80">
                {activeBundle.readmeMarkdown}
              </pre>
            </div>
          )}
        </section>
      </div>

      <BundleInspectorModal
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        bundle={activeBundle}
        mediaMap={mediaMap}
        expectDualTheme={activeDoc.exportDualTheme}
        autoRefresh={studio.autoRefresh}
        exportingZip={exportingZip}
        onDownloadZip={handleDownloadZip}
      />
      <TemplatePickerModal
        open={pickerOpen}
        activeTemplateId={templateDef.id}
        favoriteIds={studio.favoriteTemplateIds ?? []}
        onToggleFavorite={(id) => {
          const next = toggleFavoriteTemplate(id);
          setStudio(next);
        }}
        onSelectTemplate={(id) => handleSwitchTemplate(id)}
        onClose={() => setPickerOpen(false)}
      />
    </div>
  );
}