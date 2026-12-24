import { Globe, HardDrive, Lock, ShieldCheck } from 'lucide-react';

interface PrivacyPanelProps {
  compact?: boolean;
  id?: string;
}

const PRIVACY_ROWS = [
  {
    scope: 'Stays on your device',
    icon: HardDrive,
    accent: 'text-[#059669] dark:text-[#00D492]',
    details:
      'Default PDF, DOCX, TXT, and MD resume parsing runs in local browser code. Uploaded photos and GIFs stay in your browser IndexedDB vault (readmeprism_media_vault_v1).',
  },
  {
    scope: 'Public GitHub lookup',
    icon: Globe,
    accent: 'text-[#6366F1] dark:text-[#818CF8]',
    details:
      'When you click Load GitHub, only the public username you enter is fetched from the public GitHub REST & GraphQL API via ReadmePrism\'s stateless Cloudflare Worker (readmeprism-ai.kk-roy-shuvo.workers.dev) to read public repos, languages, and contribution graphs. Nothing is stored on a server.',
  },
  {
    scope: 'Optional AI features (opt-in only)',
    icon: ShieldCheck,
    accent: 'text-[#6366F1] dark:text-[#818CF8]',
    details:
      'Resume text is sent only if you check "Optional: refine CV extraction with AI". Layout screenshots are sent only if you click "Clone from Screenshot". Opt-in payloads travel over HTTPS through the Cloudflare Worker to Google Gemini for one-time JSON extraction and are never stored or used for training by ReadmePrism.',
  },
  {
    scope: 'Stored in your browser',
    icon: Lock,
    accent: 'text-[#656D76] dark:text-[#8B949E]',
    details:
      'Your workspace, drafts, and template settings stay in localStorage until you click "Clear Session Data" or "Start over". Zero user accounts, tracking cookies, or databases.',
  },
] as const;

const POLICY_LINKS = [
  {
    label: 'GitHub Privacy Statement',
    href: 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
  },
  {
    label: 'Cloudflare Privacy Policy',
    href: 'https://www.cloudflare.com/privacypolicy/',
  },
  {
    label: 'Google AI Terms',
    href: 'https://ai.google.dev/gemini-api/terms',
  },
] as const;

export function PrivacyPanel({ compact = false, id }: PrivacyPanelProps) {
  if (compact) {
    return (
      <details
        id={id}
        className="rounded-xl liquid-glass-input px-3 py-2.5 text-[11px]"
      >
        <summary className="cursor-pointer font-semibold text-[#1F2328] dark:text-[#E6EDF3] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#059669] dark:text-[#00D492]" />
            <span>How your data is handled</span>
          </span>
          <span className="text-[10px] text-[#656D76] dark:text-[#8B949E]">Privacy</span>
        </summary>
        <div className="mt-2.5 space-y-2 border-t border-black/10 dark:border-white/10 pt-2">
          {PRIVACY_ROWS.map(({ scope, details, accent }) => (
            <div key={scope} className="space-y-0.5">
              <div className={`font-semibold text-[10.5px] ${accent}`}>{scope}</div>
              <p className="text-[10.5px] leading-relaxed text-[#656D76] dark:text-[#8B949E]">
                {details}
              </p>
            </div>
          ))}
        </div>
      </details>
    );
  }

  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-heading` : undefined}
      className="rounded-3xl liquid-glass liquid-glass-refract rp-panel-pad space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#00D492]">
            Privacy Summary
          </span>
          <h2
            id={id ? `${id}-heading` : undefined}
            className="text-lg sm:text-xl font-bold text-[#1F2328] dark:text-[#E6EDF3]"
          >
            What stays local vs. external services
          </h2>
        </div>
        <span className="text-xs text-[#656D76] dark:text-[#8B949E]">
          No accounts · No server storage
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <tbody className="divide-y divide-black/10 dark:divide-white/10">
            {PRIVACY_ROWS.map(({ scope, details, icon: Icon, accent }) => (
              <tr key={scope} className="align-top hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition-colors">
                <th
                  scope="row"
                  className="py-3 pr-4 font-semibold whitespace-nowrap text-[#1F2328] dark:text-[#E6EDF3]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className={`w-4 h-4 shrink-0 ${accent}`} />
                    <span>{scope}</span>
                  </span>
                </th>
                <td className="py-3 text-[#656D76] dark:text-[#8B949E] leading-relaxed">
                  {details}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-black/10 dark:border-white/10 text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
        <span className="font-semibold text-[#1F2328] dark:text-[#E6EDF3]">Provider policies:</span>
        {POLICY_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#6366F1] dark:text-[#818CF8] hover:underline"
          >
            {link.label}
          </a>
        ))}
      </div>
    </section>
  );
}
