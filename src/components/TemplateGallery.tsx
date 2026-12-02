import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Moon, Sparkles, Sun, UserCheck } from 'lucide-react';
import {
  DEFAULT_PROFILE,
  FONT_PRESETS,
  KRISHNA_SHOWCASE_PROFILE,
  TEMPLATE_PRESETS,
  getTemplateThemeForMode,
  type ProfileData,
  type SurfaceMode,
} from '../lib/types';
import { generateReadmeBundle } from '../lib/svgEngine';

interface TemplateGalleryProps {
  base: string;
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function TemplateGallery({ base }: TemplateGalleryProps) {
  const [previewName, setPreviewName] = useState('Alex Rivera');
  const [previewRole, setPreviewRole] = useState('Full-Stack Software Engineer');
  const [previewMode, setPreviewMode] = useState<SurfaceMode>('dark');
  const [krishnaShowcaseMode, setKrishnaShowcaseMode] = useState<'creator' | 'custom'>('creator');
  const [lofiGifDataUri, setLofiGifDataUri] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    fetch(`${base}assets/krishna-lofi.gif`)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || !active) return;
        const reader = new FileReader();
        reader.onloadend = () => {
          if (active && typeof reader.result === 'string') {
            setLofiGifDataUri(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [base]);

  const krishnaPreview = useMemo(() => {
    const baseSource: ProfileData =
      krishnaShowcaseMode === 'creator'
        ? KRISHNA_SHOWCASE_PROFILE
        : {
            ...KRISHNA_SHOWCASE_PROFILE,
            name: previewName.trim() || 'Developer Name',
            username: previewName.trim().toLowerCase().replace(/\s+/g, '') || 'developer',
            rolePreset: 'Other',
            roleCustom: previewRole.trim() || 'Full-Stack Software Engineer',
            location: 'Remote / Worldwide',
            educationPreset: 'BSc in Computer Science & Engineering',
            educationCustom: '',
          };

    const source: ProfileData = {
      ...baseSource,
      theme: getTemplateThemeForMode('krishna-template', previewMode),
      design: {
        ...baseSource.design,
        surfaceMode: previewMode,
      },
    };

    const bundle = generateReadmeBundle(source, { lofiGifDataUri });
    return {
      bannerUri: svgToDataUri(bundle.assets['assets/banner.svg']),
      factsUri: svgToDataUri(bundle.assets['assets/facts.svg']),
      statsUri: svgToDataUri(bundle.assets['assets/stats.svg']),
      stackUri: svgToDataUri(bundle.assets['assets/tech-stack.svg']),
      footerUri: svgToDataUri(bundle.assets['assets/footer.svg']),
      assetCount: Object.keys(bundle.assets).length,
    };
  }, [krishnaShowcaseMode, previewName, previewRole, previewMode, lofiGifDataUri]);

  const otherTemplates = useMemo(() => {
    return TEMPLATE_PRESETS.filter((t) => t.id !== 'krishna-template').map((tpl) => {
      const sample: ProfileData = {
        ...DEFAULT_PROFILE,
        name: previewName.trim() || 'Developer Name',
        rolePreset: 'Other',
        roleCustom: previewRole.trim() || 'Software Engineer',
        location: 'Remote / Worldwide',
        skills: ['TypeScript', 'React', 'Astro', 'Node.js', 'Tailwind CSS', 'Docker'],
        theme: getTemplateThemeForMode(tpl.id, previewMode),
        design: { ...tpl.design, surfaceMode: previewMode },
        sections: {
          banner: true,
          quickFacts: false,
          about: false,
          stats: false,
          projects: false,
          techStack: true,
          journey: false,
        },
      };

      const bundle = generateReadmeBundle(sample);
      const font = FONT_PRESETS.find((f) => f.id === tpl.design.fontId) ?? FONT_PRESETS[0];

      return {
        tpl,
        fontName: font.name,
        bannerUri: svgToDataUri(bundle.assets['assets/banner.svg']),
        stackUri: svgToDataUri(bundle.assets['assets/tech-stack.svg']),
      };
    });
  }, [previewName, previewRole, previewMode]);

  return (
    <div className="space-y-10">
      {/* Interactive Live Name/Role + Day/Night Sandbox Bar */}
      <div
        data-keep-blur="true"
        className="prism-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#6366F1]/12 dark:bg-[#818CF8]/15 text-[#6366F1] dark:text-[#818CF8] shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <div className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
              Live Template Sandbox
            </div>
            <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
              Preview all 11 templates in both GitHub Dark &amp; Day palettes live.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:w-[60%]">
          <input
            type="text"
            value={previewName}
            onChange={(e) => setPreviewName(e.target.value)}
            placeholder="Your Name"
            aria-label="Preview name"
            className="flex-1 px-3.5 py-2 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
          />
          <input
            type="text"
            value={previewRole}
            onChange={(e) => setPreviewRole(e.target.value)}
            placeholder="Your Role"
            aria-label="Preview role"
            className="flex-1 px-3.5 py-2 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
          />

          <div className="inline-flex p-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] shrink-0">
            <button
              type="button"
              onClick={() => setPreviewMode('dark')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                previewMode === 'dark'
                  ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                  : 'text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              <Moon className="w-3 h-3" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('light')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                previewMode === 'light'
                  ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                  : 'text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              <Sun className="w-3 h-3" />
              <span>Day</span>
            </button>
          </div>
        </div>
      </div>

      {/* FLAGSHIP SHOWCASE: KRISHNA'S TEMPLATE (1:1 CREATOR EDITION) */}
      <article className="p-[1.5px] rounded-3xl bg-gradient-to-br from-[#38BDF8] via-[#818CF8]/70 to-[#2DD4BF] shadow-xl">
        <div className="rounded-[22.5px] bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#10B981]/15 dark:bg-[#34D399]/15 text-[#10B981] dark:text-[#34D399]">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>CREATOR&apos;S 1:1 EDITION</span>
                </span>
                <span className="font-mono text-[11px] text-[#656D76] dark:text-[#8B949E]">
                  {krishnaPreview.assetCount} custom SVGs · Seamless Lofi Banner · Dual Night &amp; Day Palettes
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1F2328] dark:text-[#E6EDF3]">
                Krishna&apos;s Template
              </h2>
              <p className="text-xs sm:text-sm text-[#656D76] dark:text-[#8B949E]">
                The exact README architecture used on{' '}
                <code className="font-mono text-xs">@KrishnaKamolRoyShuvo</code> — with full Night &amp; Day SVG palettes, seamless blended lofi artwork, 4-card stats, icon-tile stack, and wavy footer.
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] shrink-0 self-start">
              <button
                type="button"
                onClick={() => setKrishnaShowcaseMode('creator')}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                  krishnaShowcaseMode === 'creator'
                    ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                    : 'text-[#656D76] dark:text-[#8B949E]'
                }`}
              >
                Krishna&apos;s Profile
              </button>
              <button
                type="button"
                onClick={() => setKrishnaShowcaseMode('custom')}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                  krishnaShowcaseMode === 'custom'
                    ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                    : 'text-[#656D76] dark:text-[#8B949E]'
                }`}
              >
                Try with Your Name
              </button>
            </div>
          </div>

          <div
            className={`rounded-2xl p-3.5 sm:p-5 border space-y-3 transition-colors ${
              previewMode === 'dark'
                ? 'bg-[#0D1117] border-[#30363D]'
                : 'bg-[#FFFFFF] border-[#D0D7DE]'
            }`}
          >
            <img
              src={krishnaPreview.bannerUri}
              alt="Krishna's Template Hero Banner"
              className="w-full h-auto rounded-xl"
            />
            <img
              src={krishnaPreview.factsUri}
              alt="Krishna's Template Quick Facts"
              className="w-full h-auto"
            />
            <img
              src={krishnaPreview.statsUri}
              alt="Krishna's Template Stats"
              className="w-full h-auto"
            />
            <img
              src={krishnaPreview.stackUri}
              alt="Krishna's Template Categorized Tech Stack"
              className="w-full h-auto"
            />
            <img
              src={krishnaPreview.footerUri}
              alt="Krishna's Template Wavy Footer"
              className="w-full h-auto"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="font-mono text-xs text-[#656D76] dark:text-[#8B949E]">
              Auto-populates with your GitHub repos or CV when opened in Builder
            </span>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`${base}?template=krishna-template&demo=krishna#builder`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#10B981] dark:hover:border-[#34D399] transition-colors"
              >
                <span>Clone Full Demo</span>
              </a>
              <a
                href={`${base}?template=krishna-template#builder`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity shadow-sm"
              >
                <span>Use Krishna&apos;s Template</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </article>

      {/* 10 OTHER MODERN TEMPLATES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {otherTemplates.map(({ tpl, fontName, bannerUri, stackUri }) => (
          <article
            key={tpl.id}
            className="prism-card glow-card rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-[#1F2328] dark:text-[#E6EDF3]">
                      {tpl.name}
                    </h3>
                    <span className="font-mono text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-[#6366F1]/12 dark:bg-[#818CF8]/15 text-[#6366F1] dark:text-[#818CF8]">
                      {tpl.badge}
                    </span>
                  </div>
                  <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-0.5">{tpl.tagline}</p>
                </div>
              </div>

              <div
                className={`space-y-2 rounded-xl p-2.5 border transition-colors ${
                  previewMode === 'dark'
                    ? 'bg-[#0D1117] border-[#30363D]'
                    : 'bg-[#FFFFFF] border-[#D0D7DE]'
                }`}
              >
                <img
                  src={bannerUri}
                  alt={`${tpl.name} Banner`}
                  className="w-full h-auto rounded-lg"
                />
                <img
                  src={stackUri}
                  alt={`${tpl.name} Tech Stack`}
                  className="w-full h-auto rounded-lg"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
              <div className="font-mono text-[11px] text-[#656D76] dark:text-[#8B949E]">
                {fontName} · {tpl.design.radius} · {previewMode} palette
              </div>

              <a
                href={`${base}?template=${tpl.id}#builder`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity"
              >
                <span>Customize in Builder</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}