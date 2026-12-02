import { useMemo, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { DEFAULT_PROFILE, FONT_PRESETS, TEMPLATE_PRESETS, type ProfileData } from '../lib/types';
import { generateReadmeBundle } from '../lib/svgEngine';

interface TemplateGalleryProps {
  base: string;
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function TemplateGallery({ base }: TemplateGalleryProps) {
  const [previewName, setPreviewName] = useState('Krishna Kamol Roy Shuvo');
  const [previewRole, setPreviewRole] = useState('Full-Stack Software Engineer');

  const renderedTemplates = useMemo(() => {
    return TEMPLATE_PRESETS.map((tpl) => {
      const sample: ProfileData = {
        ...DEFAULT_PROFILE,
        name: previewName.trim() || 'Developer Name',
        rolePreset: 'Other',
        roleCustom: previewRole.trim() || 'Software Engineer',
        location: 'Remote / Worldwide',
        skills: ['TypeScript', 'React', 'Astro', 'Node.js', 'Tailwind CSS', 'Docker'],
        theme: { ...tpl.theme },
        design: { ...tpl.design },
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
  }, [previewName, previewRole]);

  return (
    <div className="space-y-8">
      {/* Interactive Live Name/Role Tester Bar */}
      <div
        data-keep-blur="true"
        className="prism-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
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
              Type your name &amp; role to preview all 10 SVG templates live before editing.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 md:w-[55%]">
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
        </div>
      </div>

      {/* 10 Live Template Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderedTemplates.map(({ tpl, fontName, bannerUri, stackUri }) => (
          <article key={tpl.id} className="prism-card glow-card rounded-2xl p-5 flex flex-col justify-between gap-4">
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
                  <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-0.5">
                    {tpl.tagline}
                  </p>
                </div>
              </div>

              {/* Real Generated SVG Previews */}
              <div className="space-y-2 rounded-xl p-2.5 bg-[#F6F8FA]/80 dark:bg-[#0D1117]/80 border border-[#D0D7DE] dark:border-[#30363D]">
                <img src={bannerUri} alt={`${tpl.name} Banner`} className="w-full h-auto rounded-lg" />
                <img src={stackUri} alt={`${tpl.name} Tech Stack`} className="w-full h-auto rounded-lg" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D0D7DE] dark:border-[#30363D]">
              <div className="font-mono text-[11px] text-[#656D76] dark:text-[#8B949E]">
                {fontName} · {tpl.design.radius} · {tpl.design.texture}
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