import { useEffect, useState } from 'react';
import { Menu, Moon, Sparkles, Sun, X } from 'lucide-react';

interface NavbarProps {
  base: string;
}

function GitHubIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.77.11 3.06.74.8 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.42.36.79 1.07.79 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

export default function Navbar({ base }: NavbarProps) {
  const [isDark, setIsDark] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));

    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    const nextDark = !root.classList.contains('dark');

    root.classList.add('rp-theme-switching');
    root.classList.toggle('dark', nextDark);
    setIsDark(nextDark);
    localStorage.setItem('rp-theme', nextDark ? 'dark' : 'light');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', nextDark ? '#0D1117' : '#F6F8FA');
    }

    window.setTimeout(() => {
      root.classList.remove('rp-theme-switching');
    }, 420);
  };

  const links = [
    { label: 'Builder', href: `${base}#builder` },
    { label: 'CV to README', href: `${base}cv-to-github-readme/` },
    { label: 'Templates', href: `${base}templates/` },
    { label: 'Guide', href: `${base}guide/` },
  ];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 pt-3">
      <div
        data-keep-blur="true"
        className={`max-w-5xl mx-auto h-15 px-4 sm:px-5 rounded-2xl flex items-center justify-between transition-all duration-300 ${
          scrolled
            ? 'prism-card shadow-lg'
            : 'bg-white/65 dark:bg-[#161B22]/65 backdrop-blur-md border border-[#D0D7DE]/80 dark:border-[#30363D]/80'
        }`}
      >
        {/* Brand */}
        <a href={base} className="flex items-center gap-2.5 group shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-bold tracking-tight text-[#1F2328] dark:text-[#E6EDF3]">
              ReadmePrism
            </span>
            <span className="hidden sm:inline font-mono text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-[#10B981]/12 dark:bg-[#34D399]/15 text-[#10B981] dark:text-[#34D399]">
              v1.0
            </span>
          </div>
        </a>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {links.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]/70 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            role="switch"
            aria-checked={isDark}
            aria-label={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
            className="relative w-[92px] h-9 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1] dark:hover:border-[#818CF8] p-1 transition-colors duration-300 shrink-0"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 left-1 w-[40px] h-[26px] rounded-lg bg-[#6366F1] dark:bg-[#818CF8] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDark ? 'translate-x-[42px]' : 'translate-x-0'
              }`}
            />
            <span className="pointer-events-none relative z-10 grid grid-cols-2 w-full h-full items-center">
              <span
                className={`flex items-center justify-center transition-colors duration-300 ${
                  !isDark ? 'text-white' : 'text-[#8B949E]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
              </span>
              <span
                className={`flex items-center justify-center transition-colors duration-300 ${
                  isDark ? 'text-[#0D1117]' : 'text-[#656D76]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
              </span>
            </span>
          </button>

          <a
            href="https://github.com/KrishnaKamolRoyShuvo/readmeprism"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity shrink-0"
          >
            <GitHubIcon className="w-3.5 h-3.5" />
            <span>GitHub</span>
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="md:hidden p-1.5 rounded-lg text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden max-w-5xl mx-auto mt-2 p-2 rounded-2xl prism-card">
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2 rounded-xl text-sm font-medium text-[#1F2328] dark:text-[#E6EDF3] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}