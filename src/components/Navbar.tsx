import { useEffect, useRef, useState } from 'react';
import { Menu, Moon, MousePointer2, Sun, X } from 'lucide-react';
import Logo from './Logo';

const CURSOR_PREF_KEY = 'readmeprism-custom-cursor';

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
  const [customCursorOn, setCustomCursorOn] = useState(true);
  const [currentPath, setCurrentPath] = useState('');
  const themeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    setCurrentPath(window.location.pathname);
    try {
      setCustomCursorOn(window.localStorage.getItem(CURSOR_PREF_KEY) !== 'off');
    } catch {
      setCustomCursorOn(true);
    }

    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (themeTimerRef.current !== null) window.clearTimeout(themeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const toggleCustomCursor = () => {
    const next = !customCursorOn;
    setCustomCursorOn(next);
    try {
      window.localStorage.setItem(CURSOR_PREF_KEY, next ? 'on' : 'off');
    } catch {
      // Ignore private-mode errors
    }
    window.dispatchEvent(new Event('rp-cursor-toggle'));
  };

  const toggleTheme = () => {
    const root = document.documentElement;
    const nextDark = !root.classList.contains('dark');

    root.classList.add('rp-theme-switching');
    root.classList.toggle('dark', nextDark);
    setIsDark(nextDark);
    try {
      localStorage.setItem('rp-theme', nextDark ? 'dark' : 'light');
    } catch {
      // Ignore private-mode errors
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', nextDark ? '#0D1117' : '#F6F8FA');
    }

    if (themeTimerRef.current !== null) window.clearTimeout(themeTimerRef.current);
    themeTimerRef.current = window.setTimeout(() => {
      root.classList.remove('rp-theme-switching');
    }, 420);
  };

  const links = [
    { label: 'Home', href: base },
    { label: 'CV to README', href: `${base}cv-to-github-readme/` },
    { label: 'Screenshot to README', href: `${base}screenshot-to-github-readme/` },
    { label: 'Templates', href: `${base}templates/` },
    { label: 'Preview', href: `${base}preview/` },
    { label: 'Customize', href: `${base}customize/` },
    { label: 'Guide', href: `${base}guide/` },
  ];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-6 lg:px-8 pt-3">
      <div
        data-keep-blur="true"
        className={`max-w-7xl mx-auto h-15 px-4 sm:px-5 rounded-2xl flex items-center justify-between transition-all duration-300 ${
          scrolled
            ? 'liquid-glass-elevated shadow-xl'
            : 'liquid-glass'
        }`}
      >
        {/* Animated Brand Logo */}
        <a
          href={base}
          className="flex items-center gap-2 group shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0D1117]"
          aria-label="ReadmePrism Homepage"
        >
          <Logo variant="both" height={34} animate={true} />
        </a>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-0.5" aria-label="Main navigation">
          {links.map((item) => {
            const isCurrent = currentPath === item.href;
            return (
              <a
                key={item.label}
                href={item.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors ${
                  isCurrent
                    ? 'text-[#1F2328] dark:text-[#E6EDF3] bg-black/6 dark:bg-white/10'
                    : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]/70'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleCustomCursor}
            aria-pressed={customCursorOn}
            aria-label={customCursorOn ? 'Disable custom animated cursor' : 'Enable custom animated cursor'}
            title={customCursorOn ? 'Custom cursor: On' : 'Custom cursor: Off'}
            className={`hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 ${
              customCursorOn
                ? 'bg-[#F6F8FA] dark:bg-[#0D1117] border-[#D0D7DE] dark:border-[#30363D] text-[#6366F1] dark:text-[#818CF8]'
                : 'bg-transparent border-[#D0D7DE]/70 dark:border-[#30363D]/70 text-[#8B949E]'
            }`}
          >
            <MousePointer2 className="w-4 h-4" />
          </button>
          {/* Fixed-width sliding Day / Night pill: zero layout shift */}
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
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-1.5 rounded-lg text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="lg:hidden max-w-7xl mx-auto mt-2 p-2 rounded-2xl liquid-glass-elevated"
        >
          <div className="flex flex-col gap-1">
            {links.map((item) => {
              const isCurrent = currentPath === item.href;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117] ${
                    isCurrent
                      ? 'text-[#6366F1] dark:text-[#818CF8] bg-black/6 dark:bg-white/10'
                      : 'text-[#1F2328] dark:text-[#E6EDF3]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}