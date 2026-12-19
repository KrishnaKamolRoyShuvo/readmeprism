import { HardDrive, Lock, ShieldCheck } from 'lucide-react';

interface PrivacyPanelProps {
  compact?: boolean;
  id?: string;
}

const PRIVACY_ROWS = [
  {
    scope: 'Stays on your device',
    icon: HardDrive,
    accent: 'text-emerald-600 dark:text-emerald-400',
    details:
      'Default PDF, DOCX, TXT, and MD resume parsing runs in local browser code. Uploaded photos and GIFs stay in your browser IndexedDB vault.',
  },
  {
    scope: 'Sent only if you opt in',
    icon: ShieldCheck,
    accent: 'text-[#6366F1] dark:text-[#A5B4FC]',
    details:
      'Resume text is sent only if you enable "Optional: refine CV extraction with AI". Layout screenshots are sent only if you run "Clone from Screenshot" in Studio Labs. Both go over HTTPS for processing only and are never stored.',
  },
  {
    scope: 'Stored in your browser',
    icon: Lock,
    accent: 'text-[#57606A] dark:text-[#8B949E]',
    details:
      'Your workspace, drafts, and template settings stay in localStorage until you click "Clear Session Data". There are no user accounts, cookies, or tracking databases.',
  },
] as const;

export function PrivacyPanel({ compact = false, id }: PrivacyPanelProps) {
  if (compact) {
    return (
      <details
        id={id}
        className="rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] px-3 py-2.5 text-[11px]"
      >
        <summary className="cursor-pointer font-semibold text-[#1F2328] dark:text-[#E6EDF3] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>How your data is handled</span>
          </span>
          <span className="text-[10px] text-[#656D76] dark:text-[#8B949E]">Privacy</span>
        </summary>
        <div className="mt-2.5 space-y-2 border-t border-[#D0D7DE]/70 dark:border-[#30363D]/70 pt-2">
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
      className="rounded-3xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Privacy Summary
          </span>
          <h2
            id={id ? `${id}-heading` : undefined}
            className="text-lg sm:text-xl font-bold text-[#1F2328] dark:text-[#E6EDF3]"
          >
            What stays local vs. optional AI features
          </h2>
        </div>
        <span className="text-xs text-[#656D76] dark:text-[#8B949E]">
          No accounts · No server storage
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <tbody className="divide-y divide-[#D0D7DE]/70 dark:divide-[#30363D]/70">
            {PRIVACY_ROWS.map(({ scope, details, icon: Icon, accent }) => (
              <tr key={scope} className="align-top">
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
    </section>
  );
}
