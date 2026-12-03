import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Code2,
  FolderGit2,
  Link2,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  COLOR_PRESETS,
  DEFAULT_PROFILE,
  EDUCATION_OPTIONS,
  FONT_PRESETS,
  KRISHNA_SHOWCASE_PROFILE,
  ROLE_OPTIONS,
  SINGLE_ACCENTS,
  SKILL_GROUPS,
  STATUS_OPTIONS,
  TEMPLATE_PRESETS,
  getTemplateThemeForMode,
  type BannerMediaMode,
  type BorderStyle,
  type ColorMode,
  type CornerRadiusStyle,
  type DesignConfig,
  type FontPresetId,
  type HeaderAlign,
  type JourneyItem,
  type ProfileData,
  type ProjectItem,
  type SurfaceMode,
  type TemplateId,
  type TextureStyle,
} from '../lib/types';
import {
  fetchGitHubProfile,
  searchGitHubSuggestions,
  type GitHubRepoSuggestion,
  type GitHubUserSuggestion,
} from '../lib/github';
import { parseCVFile } from '../lib/cvParser';
import { analyzeScreenshotWithAI, polishProfileWithAI } from '../lib/geminiClient';
import ReadmePreview from './ReadmePreview';

type BuilderTab = 'identity' | 'links' | 'stack' | 'work' | 'theme';

type SuggestionChoice =
  | { kind: 'user'; user: GitHubUserSuggestion }
  | { kind: 'repo'; repo: GitHubRepoSuggestion };

interface DropdownFieldProps {
  label: string;
  options: readonly string[];
  value: string;
  customValue: string;
  customPlaceholder: string;
  onChange: (preset: string) => void;
  onCustomChange: (val: string) => void;
}

function DropdownWithOther({
  label,
  options,
  value,
  customValue,
  customPlaceholder,
  onChange,
  onCustomChange,
}: DropdownFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8] transition-colors"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt === 'Other' ? 'Other (Write your own...)' : opt}
          </option>
        ))}
      </select>

      {value === 'Other' && (
        <input
          type="text"
          value={customValue}
          onChange={(e) => onCustomChange(e.target.value)}
          placeholder={customPlaceholder}
          className="w-full px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-[#161B22] border border-[#6366F1]/60 dark:border-[#818CF8]/60 text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
        />
      )}
    </div>
  );
}

const EXAMPLE_USERS = ['KrishnaKamolRoyShuvo', 'torvalds', 'gaearon'];

export default function ReadmeBuilder() {
  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE);
  const [usernameInput, setUsernameInput] = useState('');
  const [activeTab, setActiveTab] = useState<BuilderTab>('identity');
  const [workSubTab, setWorkSubTab] = useState<'projects' | 'journey'>('projects');
  const [customSkill, setCustomSkill] = useState('');

  const [loadingGh, setLoadingGh] = useState(false);
  const [loadingCv, setLoadingCv] = useState(false);
  const [loadingShot, setLoadingShot] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [searchingSuggestions, setSearchingSuggestions] = useState(false);
  const [userSuggestions, setUserSuggestions] = useState<GitHubUserSuggestion[]>([]);
  const [repoSuggestions, setRepoSuggestions] = useState<GitHubRepoSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);
  const builderSectionRef = useRef<HTMLDivElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const skipNextSearchRef = useRef(false);

  const combinedSuggestions: SuggestionChoice[] = [
    ...userSuggestions.map((user) => ({ kind: 'user' as const, user })),
    ...repoSuggestions.map((repo) => ({ kind: 'repo' as const, repo })),
  ];

  // Apply ?template=<id> and optional ?demo=krishna when arriving from /templates/
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tplParam = params.get('template') as TemplateId | null;
    const demoParam = params.get('demo');

    if (demoParam === 'krishna') {
      setProfile({ ...KRISHNA_SHOWCASE_PROFILE });
      skipNextSearchRef.current = true;
      setUsernameInput(KRISHNA_SHOWCASE_PROFILE.username);
      setNotice({
        type: 'success',
        text: "Loaded Krishna's full 1:1 profile showcase — replace any field with your own details or download directly.",
      });
      return;
    }

    if (!tplParam) return;
    const matched = TEMPLATE_PRESETS.find((t) => t.id === tplParam);
    if (!matched) return;

    setProfile((prev) => ({
      ...prev,
      theme: { ...matched.theme },
      design: { ...matched.design },
    }));
    setActiveTab('theme');
    setNotice({
      type: 'success',
      text: `Loaded "${matched.name}" template — import your GitHub username or CV above to populate it.`,
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    const q = usernameInput.trim();
    if (q.length < 3) {
      setUserSuggestions([]);
      setRepoSuggestions([]);
      setDropdownOpen(false);
      setSearchingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingSuggestions(true);
      try {
        const res = await searchGitHubSuggestions(q, controller.signal);
        if (!controller.signal.aborted) {
          setUserSuggestions(res.users);
          setRepoSuggestions(res.repos);
          setHighlightedIdx(-1);
          setDropdownOpen(res.users.length > 0 || res.repos.length > 0);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        if (!controller.signal.aborted) {
          setSearchingSuggestions(false);
        }
      }
    }, 750);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [usernameInput]);

  const updateField = <K extends keyof ProfileData>(key: K, val: ProfileData[K]) => {
    setProfile((prev) => ({ ...prev, [key]: val }));
  };

  const updateDesign = <K extends keyof DesignConfig>(key: K, val: DesignConfig[K]) => {
    setProfile((prev) => ({
      ...prev,
      design: { ...prev.design, [key]: val },
    }));
  };


  const applyTemplate = (templateId: TemplateId) => {
    const tpl = TEMPLATE_PRESETS.find((t) => t.id === templateId);
    if (!tpl) return;
    setProfile((prev) => ({
      ...prev,
      clonedBlueprint: null,
      theme: { ...tpl.theme },
      design: {
        ...tpl.design,
        customBannerGifUrl: prev.design.customBannerGifUrl,
      },
    }));
  };

  const handleSurfaceModeChange = (mode: SurfaceMode) => {
    setProfile((prev) => {
      const modeTheme = getTemplateThemeForMode(prev.design.templateId, mode);
      const nextTheme =
        prev.theme.mode === 'preset'
          ? modeTheme
          : {
              ...prev.theme,
              surface: modeTheme.surface,
              bannerBg: modeTheme.bannerBg,
            };

      const nextBlueprint = prev.clonedBlueprint
        ? {
            ...prev.clonedBlueprint,
            surfaceMode: mode,
            palette: {
              ...prev.clonedBlueprint.palette,
              canvasBg: mode === 'light' ? '#FFFFFF' : '#0D1117',
              cardBg: mode === 'light' ? '#F6F8FA' : '#161B22',
              border: mode === 'light' ? '#D0D7DE' : '#30363D',
              text: mode === 'light' ? '#1F2328' : '#E6EDF3',
              muted: mode === 'light' ? '#656D76' : '#8B949E',
              badgeLabelBg: mode === 'light' ? '#57606A' : '#555555',
            },
          }
        : prev.clonedBlueprint;

      return {
        ...prev,
        theme: nextTheme,
        design: { ...prev.design, surfaceMode: mode },
        clonedBlueprint: nextBlueprint,
      };
    });
  };

  const loadKrishnaDemo = () => {
    setProfile({ ...KRISHNA_SHOWCASE_PROFILE, clonedBlueprint: null });
    skipNextSearchRef.current = true;
    setUsernameInput(KRISHNA_SHOWCASE_PROFILE.username);
    setNotice({
      type: 'success',
      text: "Loaded Krishna's 1:1 profile showcase — customize any section or click Download ZIP.",
    });
  };

  const mergeProfile = (patch: Partial<ProfileData>) => {
    setProfile((prev) => {
      const isInitialEmpty = !prev.name.trim() && !prev.username.trim() && prev.projects.length === 0;
      const mergedSkills =
        patch.skills && patch.skills.length > 0
          ? isInitialEmpty
            ? patch.skills.slice(0, 24)
            : Array.from(new Set([...patch.skills, ...prev.skills])).slice(0, 24)
          : prev.skills;

      return {
        ...prev,
        ...patch,
        name: patch.name || prev.name,
        username: patch.username || prev.username,
        bio: patch.bio || prev.bio,
        location: patch.location || prev.location,
        email: patch.email || prev.email,
        portfolio: patch.portfolio || prev.portfolio,
        linkedin: patch.linkedin || prev.linkedin,
        twitter: patch.twitter || prev.twitter,
        skills: mergedSkills,
        projects: patch.projects && patch.projects.length > 0 ? patch.projects : prev.projects,
        journey: patch.journey && patch.journey.length > 0 ? patch.journey : prev.journey,
      };
    });
  };

  const handleGitHubImport = async (rawName?: string, matchedRepoName?: string) => {
    const query = (rawName ?? usernameInput).trim();
    if (!query) {
      setNotice({ type: 'error', text: 'Enter a GitHub username or upload a CV to begin.' });
      return;
    }

    setDropdownOpen(false);
    setLoadingGh(true);
    setNotice(null);
    try {
      const res = await fetchGitHubProfile(query);
      skipNextSearchRef.current = true;
      setUsernameInput(res.patch.username || query);
      mergeProfile(res.patch);

      const repoHint = matchedRepoName ? ` (found via repository "${matchedRepoName}")` : '';

      setNotice({
        type: 'success',
        text: `Imported @${res.patch.username}${repoHint} — ${res.repoCount} original repos & ${res.languageCount} languages loaded.`,
      });
      builderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not fetch GitHub profile.',
      });
    } finally {
      setLoadingGh(false);
    }
  };

  const handleSelectSuggestion = (choice: SuggestionChoice) => {
    if (choice.kind === 'user') {
      handleGitHubImport(choice.user.login);
    } else {
      handleGitHubImport(choice.repo.ownerLogin, choice.repo.name);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || combinedSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % combinedSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? combinedSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIdx >= 0) {
      e.preventDefault();
      handleSelectSuggestion(combinedSuggestions[highlightedIdx]);
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const handleCVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoadingCv(true);
    setNotice(null);
    try {
      const { patch, extractedSummary, source } = await parseCVFile(file);
      mergeProfile(patch);

      if (patch.username && !usernameInput) {
        skipNextSearchRef.current = true;
        setUsernameInput(patch.username);
      }

      const modePrefix = source === 'ai' ? 'AI parsed' : 'Extracted locally';
      const summaryText =
        extractedSummary.length > 0
          ? `${modePrefix} ${extractedSummary.join(', ')} from "${file.name}".`
          : `Read "${file.name}" (${source}). Review and fine-tune your fields below.`;

      setNotice({ type: 'success', text: summaryText });
      builderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not parse CV file.',
      });
    } finally {
      setLoadingCv(false);
      e.target.value = '';
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoadingShot(true);
    setNotice(null);
    try {
      const result = await analyzeScreenshotWithAI(file);
      setProfile((prev) => ({
        ...prev,
        theme: { ...result.theme },
        design: { ...prev.design, ...result.designPatch },
        clonedBlueprint: result.blueprint ?? null,
      }));
      setActiveTab('theme');
      setNotice({ type: 'success', text: result.summary });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not analyze screenshot.',
      });
    } finally {
      setLoadingShot(false);
      e.target.value = '';
    }
  };

  const handleAIPolish = async () => {
    if (!profile.name.trim() && !profile.bio.trim() && profile.projects.length === 0) {
      setNotice({
        type: 'error',
        text: 'Import a GitHub profile, upload a CV, or add a short bio first before running AI Polish.',
      });
      return;
    }

    setPolishing(true);
    setNotice(null);
    try {
      const polished = await polishProfileWithAI(profile);
      setProfile((prev) => {
        const nextProjects =
          polished.projects && polished.projects.length > 0
            ? prev.projects.map((p) => {
                const hit = polished.projects?.find((item) => item.id === p.id);
                return hit
                  ? {
                      ...p,
                      name: hit.name || p.name,
                      description: hit.description || p.description,
                    }
                  : p;
              })
            : prev.projects;

        return {
          ...prev,
          rolePreset: polished.roleCustom ? 'Other' : prev.rolePreset,
          roleCustom: polished.roleCustom || prev.roleCustom,
          bio: polished.bio || prev.bio,
          projects: nextProjects,
        };
      });

      setNotice({
        type: 'success',
        text: 'AI polished your headline, bio, and project descriptions into recruiter-ready copy.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'AI Polish is temporarily unavailable. Try again shortly.',
      });
    } finally {
      setPolishing(false);
    }
  };

  const toggleSkill = (skill: string) => {
    setProfile((prev) => {
      const exists = prev.skills.includes(skill);
      return {
        ...prev,
        skills: exists ? prev.skills.filter((s) => s !== skill) : [...prev.skills, skill],
      };
    });
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!profile.skills.includes(trimmed)) {
      updateField('skills', [...profile.skills, trimmed]);
    }
    setCustomSkill('');
  };

  const addEmptyProject = () => {
    const newItem: ProjectItem = {
      id: `proj-${Date.now()}`,
      name: '',
      description: '',
      url: profile.username ? `https://github.com/${profile.username}/` : '',
      demoUrl: '',
      stack: '',
    };
    updateField('projects', [...profile.projects, newItem]);
  };

  const updateProject = (id: string, key: keyof ProjectItem, val: string) => {
    updateField(
      'projects',
      profile.projects.map((p) => (p.id === id ? { ...p, [key]: val } : p))
    );
  };

  const removeProject = (id: string) => {
    updateField(
      'projects',
      profile.projects.filter((p) => p.id !== id)
    );
  };

  const addEmptyJourney = () => {
    const newItem: JourneyItem = {
      id: `jrn-${Date.now()}`,
      title: '',
      organization: '',
      period: '',
      detail: '',
    };
    updateField('journey', [...profile.journey, newItem]);
  };

  const updateJourney = (id: string, key: keyof JourneyItem, val: string) => {
    updateField(
      'journey',
      profile.journey.map((j) => (j.id === id ? { ...j, [key]: val } : j))
    );
  };

  const removeJourney = (id: string) => {
    updateField(
      'journey',
      profile.journey.filter((j) => j.id !== id)
    );
  };

  const setColorMode = (mode: ColorMode) => {
    setProfile((prev) => ({
      ...prev,
      theme: { ...prev.theme, mode },
    }));
  };

  const applyColorPreset = (presetId: string) => {
    const found = COLOR_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setProfile((prev) => ({
      ...prev,
      theme: {
        mode: 'preset',
        presetId: found.id,
        primary: found.primary,
        accent: found.accent,
        surface: found.surface,
        bannerBg: found.bannerBg,
      },
      design: found.surfaceMode
        ? { ...prev.design, surfaceMode: found.surfaceMode }
        : prev.design,
    }));
  };

  const applySingleAccent = (hex: string) => {
    setProfile((prev) => ({
      ...prev,
      theme: {
        ...prev.theme,
        mode: 'single',
        primary: hex,
        accent: hex,
      },
    }));
  };

  const tabs: Array<{ id: BuilderTab; label: string; icon: React.ReactNode }> = [
    { id: 'identity', label: 'Identity', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'links', label: 'Links', icon: <Link2 className="w-3.5 h-3.5" /> },
    { id: 'stack', label: 'Stack', icon: <Code2 className="w-3.5 h-3.5" /> },
    { id: 'work', label: 'Work', icon: <FolderGit2 className="w-3.5 h-3.5" /> },
    { id: 'theme', label: 'Design', icon: <Palette className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-10">
      {/* 1. DUAL-ACTION FROSTED HERO SEARCH & CV BAR + SMART AUTOCOMPLETE */}
      <div ref={searchBoxRef} className="relative max-w-3xl mx-auto z-30">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleGitHubImport();
          }}
          data-keep-blur="true"
          className="prism-card glow-card rounded-2xl p-2 sm:p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#6366F1]/10 dark:via-[#818CF8]/10 to-transparent animate-sheen"
          />

          <div className="relative flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] focus-within:border-[#6366F1] dark:focus-within:border-[#818CF8] transition-colors">
            {searchingSuggestions ? (
              <Loader2 className="w-4 h-4 text-[#6366F1] dark:text-[#818CF8] animate-spin shrink-0" />
            ) : (
              <Search className="w-4 h-4 text-[#6366F1] dark:text-[#818CF8] shrink-0" />
            )}
            <input
              type="text"
              value={usernameInput}
              onFocus={() => {
                if (combinedSuggestions.length > 0) setDropdownOpen(true);
              }}
              onChange={(e) => setUsernameInput(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search GitHub username, name, or repo..."
              aria-label="Search GitHub username, name, or repository"
              autoComplete="off"
              className="w-full bg-transparent font-mono text-sm outline-none text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E]"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            onChange={handleCVUpload}
            className="hidden"
          />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loadingCv}
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#10B981] dark:hover:border-[#34D399] transition-colors disabled:opacity-60"
            >
              {loadingCv ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
              ) : (
                <Upload className="w-4 h-4 text-[#10B981] dark:text-[#34D399]" />
              )}
              <span>{loadingCv ? 'AI Reading...' : 'Upload CV'}</span>
            </button>

            <button
              type="submit"
              disabled={loadingGh}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {loadingGh ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Fetching...</span>
                </>
              ) : (
                <span>Import →</span>
              )}
            </button>
          </div>
        </form>

        {/* Smart Autocomplete Dropdown */}
        {dropdownOpen && combinedSuggestions.length > 0 && (
          <div
            role="listbox"
            className="absolute left-0 right-0 mt-2 rounded-2xl bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-xl border border-[#D0D7DE] dark:border-[#30363D] shadow-2xl overflow-hidden text-left"
          >
            {userSuggestions.length > 0 && (
              <div className="p-2">
                <div className="px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                  Matching GitHub Profiles
                </div>
                {userSuggestions.map((u, idx) => {
                  const active = highlightedIdx === idx;
                  const exactMatch =
                    u.login.toLowerCase() === usernameInput.trim().replace(/^@/, '').toLowerCase();
                  return (
                    <button
                      key={u.login}
                      type="button"
                      onClick={() => handleSelectSuggestion({ kind: 'user', user: u })}
                      className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-colors ${
                        active
                          ? 'bg-[#6366F1]/15 dark:bg-[#818CF8]/20'
                          : 'hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={u.avatarUrl}
                          alt={u.login}
                          className="w-7 h-7 rounded-full border border-[#D0D7DE] dark:border-[#30363D] shrink-0"
                        />
                        <span className="font-mono text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                          @{u.login}
                        </span>
                        {exactMatch && (
                          <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-[#10B981]/15 text-[#10B981] dark:text-[#34D399]">
                            Exact match
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-[#6366F1] dark:text-[#818CF8] shrink-0">
                        Import profile →
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {repoSuggestions.length > 0 && (
              <div
                className={`p-2 ${
                  userSuggestions.length > 0
                    ? 'border-t border-[#D0D7DE] dark:border-[#30363D]'
                    : ''
                }`}
              >
                <div className="px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                  Found by Repository Name (Imports Owner)
                </div>
                {repoSuggestions.map((repo, rIdx) => {
                  const globalIdx = userSuggestions.length + rIdx;
                  const active = highlightedIdx === globalIdx;
                  return (
                    <button
                      key={repo.id}
                      type="button"
                      onClick={() => handleSelectSuggestion({ kind: 'repo', repo })}
                      className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left transition-colors ${
                        active
                          ? 'bg-[#6366F1]/15 dark:bg-[#818CF8]/20'
                          : 'hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={repo.ownerAvatar}
                          alt={repo.ownerLogin}
                          className="w-7 h-7 rounded-full border border-[#D0D7DE] dark:border-[#30363D] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                            <span>{repo.name}</span>
                            <span className="text-[#656D76] dark:text-[#8B949E]">
                              by @{repo.ownerLogin}
                            </span>
                          </div>
                          {repo.description && (
                            <p className="text-[11px] text-[#656D76] dark:text-[#8B949E] truncate">
                              {repo.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                        {repo.stars > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#656D76] dark:text-[#8B949E]">
                            <Star className="w-3 h-3" />
                            {repo.stars}
                          </span>
                        )}
                        <span className="text-[#10B981] dark:text-[#34D399] font-semibold">
                          Use @{repo.ownerLogin} →
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Quick Example Chips */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs font-mono text-[#656D76] dark:text-[#8B949E]">
          <span>Try instant import:</span>
          {EXAMPLE_USERS.map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => handleGitHubImport(u)}
              className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-[#161B22]/80 border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1] dark:hover:border-[#818CF8] text-[#1F2328] dark:text-[#E6EDF3] transition-colors"
            >
              @{u}
            </button>
          ))}
        </div>

        {/* Status Notification Banner */}
        {notice && (
          <div
            role="status"
            className={`mt-4 px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
              notice.type === 'success'
                ? 'bg-[#10B981]/10 dark:bg-[#34D399]/10 border-[#10B981]/35 text-[#1F2328] dark:text-[#E6EDF3]'
                : 'bg-rose-500/10 border-rose-500/35 text-rose-700 dark:text-rose-300'
            }`}
          >
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#10B981] dark:text-[#34D399] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}
      </div>

      {/* 2. GUIDED WORKSPACE: LEFT STUDIO + RIGHT LIVE SVG PREVIEW & ZIP EXPORT */}
      <div
        id="builder"
        ref={builderSectionRef}
        className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Clean Tabbed Form Studio */}
        <div className="lg:col-span-6 prism-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-[#D0D7DE] dark:border-[#30363D]">
            <div>
              <h2 className="text-lg font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                Profile Studio
              </h2>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
                Auto-filled from GitHub or AI CV reader — customize templates, fonts &amp; layout.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={polishing}
                onClick={handleAIPolish}
                title="Polish bio & project descriptions with Gemini AI"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-mono text-xs font-semibold text-[#10B981] dark:text-[#34D399] bg-[#10B981]/10 dark:bg-[#34D399]/15 hover:opacity-85 transition-opacity disabled:opacity-50"
              >
                {polishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{polishing ? 'Polishing...' : 'AI Polish'}</span>
              </button>
              <button
                type="button"
                onClick={loadKrishnaDemo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-mono text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] bg-[#6366F1]/10 dark:bg-[#818CF8]/15 hover:opacity-85 transition-opacity"
              >
                <Star className="w-3.5 h-3.5" />
                <span>Demo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfile(DEFAULT_PROFILE);
                  setUsernameInput('');
                  setNotice(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-mono text-xs text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* 5 Clean Navigation Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] mb-6">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 min-w-[78px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117] shadow-sm'
                      : 'text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: IDENTITY */}
          {activeTab === 'identity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. Krishna Kamol Roy Shuvo"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Location
                  </label>
                  <input
                    type="text"
                    value={profile.location}
                    onChange={(e) => updateField('location', e.target.value)}
                    placeholder="e.g. Dhaka, Bangladesh"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
              </div>

              <DropdownWithOther
                label="Primary Role / Headline"
                options={ROLE_OPTIONS}
                value={profile.rolePreset}
                customValue={profile.roleCustom}
                customPlaceholder="Write your custom role (e.g. Creative Technologist & ML Researcher)"
                onChange={(v) => updateField('rolePreset', v)}
                onCustomChange={(v) => updateField('roleCustom', v)}
              />

              <DropdownWithOther
                label="Availability / Status Badge"
                options={STATUS_OPTIONS}
                value={profile.statusPreset}
                customValue={profile.statusCustom}
                customPlaceholder="Write your custom status pill..."
                onChange={(v) => updateField('statusPreset', v)}
                onCustomChange={(v) => updateField('statusCustom', v)}
              />

              <DropdownWithOther
                label="Education / Background"
                options={EDUCATION_OPTIONS}
                value={profile.educationPreset}
                customValue={profile.educationCustom}
                customPlaceholder="Write your degree or background..."
                onChange={(v) => updateField('educationPreset', v)}
                onCustomChange={(v) => updateField('educationCustom', v)}
              />

              <div className="space-y-1.5">
                <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                  Short Bio / About Summary
                </label>
                <textarea
                  rows={3}
                  value={profile.bio}
                  onChange={(e) => updateField('bio', e.target.value)}
                  placeholder="2–3 concise sentences about what you build and enjoy solving..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                />
              </div>
            </div>
          )}

          {/* TAB 2: LINKS */}
          {activeTab === 'links' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    GitHub Username
                  </label>
                  <input
                    type="text"
                    value={profile.username}
                    onChange={(e) => updateField('username', e.target.value)}
                    placeholder="username"
                    className="w-full px-3.5 py-2.5 rounded-xl font-mono text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Portfolio / Website URL
                  </label>
                  <input
                    type="url"
                    value={profile.portfolio}
                    onChange={(e) => updateField('portfolio', e.target.value)}
                    placeholder="https://yourportfolio.com"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Resume / CV PDF URL (optional)
                  </label>
                  <input
                    type="url"
                    value={profile.cvUrl}
                    onChange={(e) => updateField('cvUrl', e.target.value)}
                    placeholder="https://.../resume.pdf"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    value={profile.linkedin}
                    onChange={(e) => updateField('linkedin', e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    X / Twitter URL
                  </label>
                  <input
                    type="url"
                    value={profile.twitter}
                    onChange={(e) => updateField('twitter', e.target.value)}
                    placeholder="https://x.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TECH STACK */}
          {activeTab === 'stack' && (
            <div className="space-y-5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomSkill();
                    }
                  }}
                  placeholder="Add custom tech (e.g. GraphQL, Supabase, MediaPipe)..."
                  className="flex-1 px-3.5 py-2 rounded-xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] focus:outline-none focus:border-[#6366F1] dark:focus:border-[#818CF8]"
                />
                <button
                  type="button"
                  onClick={addCustomSkill}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>

              <div className="space-y-4">
                {Object.entries(SKILL_GROUPS).map(([group, items]) => (
                  <div key={group}>
                    <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] mb-2">
                      {group}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {items.map((skill) => {
                        const selected = profile.skills.includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleSkill(skill)}
                            className={`px-3 py-1.5 rounded-lg font-mono text-xs font-medium border transition-all ${
                              selected
                                ? 'bg-[#6366F1]/15 dark:bg-[#818CF8]/20 border-[#6366F1] dark:border-[#818CF8] text-[#1F2328] dark:text-white'
                                : 'bg-[#F6F8FA] dark:bg-[#0D1117] border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E] hover:border-[#6366F1]/50'
                            }`}
                          >
                            {selected ? '✓ ' : '+ '}
                            {skill}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: WORK (PROJECTS + JOURNEY) */}
          {activeTab === 'work' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-0.5 rounded-lg bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                  <button
                    type="button"
                    onClick={() => setWorkSubTab('projects')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono text-xs font-semibold transition-colors ${
                      workSubTab === 'projects'
                        ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                        : 'text-[#656D76] dark:text-[#8B949E]'
                    }`}
                  >
                    <FolderGit2 className="w-3.5 h-3.5" />
                    <span>Projects ({profile.projects.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkSubTab('journey')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono text-xs font-semibold transition-colors ${
                      workSubTab === 'journey'
                        ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                        : 'text-[#656D76] dark:text-[#8B949E]'
                    }`}
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Journey ({profile.journey.length})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={workSubTab === 'projects' ? addEmptyProject : addEmptyJourney}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{workSubTab === 'projects' ? 'Add Project' : 'Add Milestone'}</span>
                </button>
              </div>

              {workSubTab === 'projects' ? (
                profile.projects.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D0D7DE] dark:border-[#30363D] p-6 text-center text-xs text-[#656D76] dark:text-[#8B949E]">
                    Import a GitHub username or upload a CV above to auto-load projects, or click{' '}
                    <span className="font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                      Add Project
                    </span>
                    .
                  </div>
                ) : (
                  <div className="space-y-3">
                    {profile.projects.map((proj) => (
                      <div
                        key={proj.id}
                        className="p-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={proj.name}
                            onChange={(e) => updateProject(proj.id, 'name', e.target.value)}
                            placeholder="Project name"
                            className="flex-1 px-3 py-1.5 rounded-lg text-sm font-semibold bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                          <input
                            type="text"
                            value={proj.stack}
                            onChange={(e) => updateProject(proj.id, 'stack', e.target.value)}
                            placeholder="Tech stack"
                            className="w-36 px-3 py-1.5 rounded-lg font-mono text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                          <button
                            type="button"
                            onClick={() => removeProject(proj.id)}
                            aria-label="Remove project"
                            className="p-1.5 rounded-lg text-[#656D76] hover:text-rose-500 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={proj.description}
                          onChange={(e) => updateProject(proj.id, 'description', e.target.value)}
                          placeholder="One-line outcome or description..."
                          className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="url"
                            value={proj.url}
                            onChange={(e) => updateProject(proj.id, 'url', e.target.value)}
                            placeholder="Repository URL"
                            className="px-3 py-1.5 rounded-lg font-mono text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                          <input
                            type="url"
                            value={proj.demoUrl}
                            onChange={(e) => updateProject(proj.id, 'demoUrl', e.target.value)}
                            placeholder="Live Demo URL (optional)"
                            className="px-3 py-1.5 rounded-lg font-mono text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : profile.journey.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D0D7DE] dark:border-[#30363D] p-6 text-center text-xs text-[#656D76] dark:text-[#8B949E]">
                  Upload a CV to auto-extract experience &amp; education, or click{' '}
                  <span className="font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                    Add Milestone
                  </span>
                  .
                </div>
              ) : (
                <div className="space-y-3">
                  {profile.journey.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateJourney(item.id, 'title', e.target.value)}
                          placeholder="Role (e.g. Software Engineer Intern)"
                          className="flex-1 px-3 py-1.5 rounded-lg text-sm font-semibold bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                        <button
                          type="button"
                          onClick={() => removeJourney(item.id)}
                          aria-label="Remove milestone"
                          className="p-1.5 rounded-lg text-[#656D76] hover:text-rose-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={item.organization}
                          onChange={(e) => updateJourney(item.id, 'organization', e.target.value)}
                          placeholder="Company or University"
                          className="px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                        <input
                          type="text"
                          value={item.period}
                          onChange={(e) => updateJourney(item.id, 'period', e.target.value)}
                          placeholder="Period (e.g. 2025 – Present)"
                          className="px-3 py-1.5 rounded-lg font-mono text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                        />
                      </div>
                      <input
                        type="text"
                        value={item.detail}
                        onChange={(e) => updateJourney(item.id, 'detail', e.target.value)}
                        placeholder="Short highlight (e.g. Built a full-stack job portal with ASP.NET Core & SQL Server)"
                        className="w-full px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: DESIGN STUDIO */}
          {activeTab === 'theme' && (
            <div className="space-y-6">
              {/* 0. AI Vision Screenshot-to-Design Matcher */}
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#6366F1]/10 via-[#818CF8]/10 to-[#10B981]/10 border border-[#6366F1]/30 dark:border-[#818CF8]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-mono text-xs font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                    AI Screenshot-to-Design
                  </div>
                  <p className="text-[11px] text-[#656D76] dark:text-[#8B949E]">
                    Upload any GitHub profile or website screenshot — Gemini Vision matches template, font, layout &amp; palette.
                  </p>
                </div>

                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleScreenshotUpload}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={loadingShot}
                  onClick={() => screenshotInputRef.current?.click()}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity disabled:opacity-60"
                >
                  {loadingShot ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>AI Matching...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Upload Screenshot</span>
                    </>
                  )}
                </button>
              </div>

              {profile.clonedBlueprint && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2.5">
                  <div className="space-y-0.5">
                    <div className="font-mono text-xs font-bold text-[#059669] dark:text-[#34D399]">
                      ● Cloned Blueprint Active: {profile.clonedBlueprint.name}
                    </div>
                    <p className="text-[11px] text-[#656D76] dark:text-[#8B949E]">
                      Layout mode: <span className="font-mono">{profile.clonedBlueprint.layoutKind}</span> · Populated with your live profile data. Pick any template below to exit clone mode.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile((prev) => ({ ...prev, clonedBlueprint: null }))
                    }
                    className="shrink-0 px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#30363D] bg-[#FFFFFF] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1] dark:hover:border-[#818CF8] transition-colors"
                  >
                    Exit Clone Mode
                  </button>
                </div>
              )}

              {/* 1. Curated Templates */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Templates ({TEMPLATE_PRESETS.length} Designs)
                  </span>
                  <span className="font-mono text-[11px] text-[#6366F1] dark:text-[#818CF8]">
                    Sets layout, font &amp; colors
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {TEMPLATE_PRESETS.map((tpl) => {
                    const active = !profile.clonedBlueprint && profile.design.templateId === tpl.id;
                    const isCreator = tpl.id === 'krishna-template';
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-[#6366F1] dark:border-[#818CF8] bg-[#6366F1]/10 dark:bg-[#818CF8]/12'
                            : isCreator
                              ? 'border-[#10B981]/50 dark:border-[#34D399]/50 bg-[#10B981]/5 dark:bg-[#34D399]/5 hover:border-[#6366F1]/60'
                              : 'border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] hover:border-[#6366F1]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/25"
                              style={{
                                background: `linear-gradient(135deg, ${tpl.theme.primary}, ${tpl.theme.accent})`,
                              }}
                            />
                            <span className="text-xs font-bold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                              {tpl.name}
                            </span>
                          </div>
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                              isCreator
                                ? 'bg-[#10B981]/15 dark:bg-[#34D399]/15 text-[#10B981] dark:text-[#34D399] font-bold'
                                : 'bg-white/80 dark:bg-[#161B22] text-[#656D76] dark:text-[#8B949E]'
                            }`}
                          >
                            {tpl.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#656D76] dark:text-[#8B949E] line-clamp-1">
                          {tpl.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 7 Premade Fonts */}
              <div>
                <span className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E] mb-2">
                  SVG Typography (7 GitHub-Safe Font Stacks)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FONT_PRESETS.map((f) => {
                    const active = profile.design.fontId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateDesign('fontId', f.id as FontPresetId)}
                        className={`px-3 py-2 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-[#6366F1] dark:border-[#818CF8] bg-[#6366F1]/12 dark:bg-[#818CF8]/15 text-[#1F2328] dark:text-white'
                            : 'border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] hover:border-[#6366F1]/50'
                        }`}
                      >
                        <div className="text-xs font-bold truncate" style={{ fontFamily: f.sans }}>
                          {f.name}
                        </div>
                        <div className="font-mono text-[10px] opacity-80">{f.tag}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Color Palette */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Color Palette
                  </span>

                  <div className="inline-flex p-0.5 rounded-lg bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                    {(['preset', 'single', 'custom'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setColorMode(m)}
                        className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold capitalize transition-colors ${
                          profile.theme.mode === m
                            ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                            : 'text-[#656D76] dark:text-[#8B949E]'
                        }`}
                      >
                        {m === 'preset' ? 'Presets' : m}
                      </button>
                    ))}
                  </div>
                </div>

                {profile.theme.mode === 'preset' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {COLOR_PRESETS.map((preset) => {
                      const active = profile.theme.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyColorPreset(preset.id)}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'border-[#6366F1] dark:border-[#818CF8] bg-[#6366F1]/10 dark:bg-[#818CF8]/10'
                              : 'border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] hover:border-[#6366F1]/50'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${preset.primary}, ${preset.accent})`,
                            }}
                          />
                          <span className="text-xs font-bold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                            {preset.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {profile.theme.mode === 'single' && (
                  <div className="flex flex-wrap items-center gap-2.5 p-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                    {SINGLE_ACCENTS.map((item) => {
                      const active =
                        profile.theme.primary.toLowerCase() === item.hex.toLowerCase();
                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => applySingleAccent(item.hex)}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                            active
                              ? 'border-[#6366F1] dark:border-[#818CF8] bg-white dark:bg-[#161B22] text-[#1F2328] dark:text-white'
                              : 'border-transparent hover:border-[#D0D7DE] dark:hover:border-[#30363D] text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: item.hex }}
                          />
                          <span>{item.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {profile.theme.mode === 'custom' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                    <label className="flex items-center justify-between gap-1.5 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3]">
                      <span>Primary</span>
                      <input
                        type="color"
                        value={profile.theme.primary}
                        onChange={(e) =>
                          updateField('theme', { ...profile.theme, primary: e.target.value })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1.5 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3]">
                      <span>Accent</span>
                      <input
                        type="color"
                        value={profile.theme.accent}
                        onChange={(e) =>
                          updateField('theme', { ...profile.theme, accent: e.target.value })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1.5 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3]">
                      <span>Card</span>
                      <input
                        type="color"
                        value={profile.theme.surface}
                        onChange={(e) =>
                          updateField('theme', { ...profile.theme, surface: e.target.value })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-1.5 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3]">
                      <span>Canvas</span>
                      <input
                        type="color"
                        value={profile.theme.bannerBg}
                        onChange={(e) =>
                          updateField('theme', { ...profile.theme, bannerBg: e.target.value })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* 4. Custom Design Controls */}
              <div className="p-4 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-3.5">
                <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                  <Sliders className="w-3.5 h-3.5 text-[#6366F1] dark:text-[#818CF8]" />
                  <span>Custom Design Controls</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E] mb-1">
                      Corners
                    </span>
                    <div className="grid grid-cols-3 p-0.5 rounded-lg bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D]">
                      {(['sharp', 'rounded', 'pill'] as CornerRadiusStyle[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => updateDesign('radius', r)}
                          className={`py-1 rounded-md font-mono text-[10.5px] font-semibold capitalize ${
                            profile.design.radius === r
                              ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                              : 'text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E] mb-1">
                      Card Theme
                    </span>
                    <div className="grid grid-cols-2 p-0.5 rounded-lg bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D]">
                      {(['dark', 'light'] as SurfaceMode[]).map((sm) => (
                        <button
                          key={sm}
                          type="button"
                          onClick={() => handleSurfaceModeChange(sm)}
                          className={`py-1 rounded-md font-mono text-[10.5px] font-semibold capitalize ${
                            profile.design.surfaceMode === sm
                              ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                              : 'text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {sm}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E] mb-1">
                      Alignment
                    </span>
                    <div className="grid grid-cols-2 p-0.5 rounded-lg bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D]">
                      {(['center', 'left'] as HeaderAlign[]).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() => updateDesign('headerAlign', al)}
                          className={`py-1 rounded-md font-mono text-[10.5px] font-semibold capitalize ${
                            profile.design.headerAlign === al
                              ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                              : 'text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {al}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E] mb-1">
                    Banner Texture
                  </span>
                  <div className="grid grid-cols-5 p-0.5 rounded-lg bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D]">
                    {(['none', 'grid', 'dots', 'orbs', 'scanlines'] as TextureStyle[]).map(
                      (tex) => (
                        <button
                          key={tex}
                          type="button"
                          onClick={() => updateDesign('texture', tex)}
                          className={`py-1 rounded-md font-mono text-[10.5px] font-semibold capitalize ${
                            profile.design.texture === tex
                              ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                              : 'text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {tex}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <span className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E] mb-1">
                    Card Border Style
                  </span>
                  <div className="grid grid-cols-4 p-0.5 rounded-lg bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D]">
                    {(['subtle', 'gradient', 'brutalist', 'none'] as BorderStyle[]).map((bs) => (
                      <button
                        key={bs}
                        type="button"
                        onClick={() => updateDesign('borderStyle', bs)}
                        className={`py-1 rounded-md font-mono text-[10.5px] font-semibold capitalize ${
                          profile.design.borderStyle === bs
                            ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                            : 'text-[#656D76] dark:text-[#8B949E]'
                        }`}
                      >
                        {bs}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E] mb-1">
                      SVG Motion
                    </span>
                    <div className="grid grid-cols-2 p-0.5 rounded-lg bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D]">
                      {[
                        { label: 'Animated', val: true },
                        { label: 'Static', val: false },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => updateDesign('animated', opt.val)}
                          className={`py-1 rounded-md font-mono text-[10.5px] font-semibold ${
                            profile.design.animated === opt.val
                              ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                              : 'text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E] mb-1">
                      Hero Banner Mode
                    </span>
                    <div className="grid grid-cols-2 p-0.5 rounded-lg bg-white dark:bg-[#161B22] border border-[#D0D7DE] dark:border-[#30363D]">
                      {(
                        [
                          { label: 'Animated SVG', val: 'animated-svg' },
                          { label: 'Custom GIF', val: 'custom-gif' },
                        ] as Array<{ label: string; val: BannerMediaMode }>
                      ).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => updateDesign('bannerMedia', opt.val)}
                          className={`py-1 rounded-md font-mono text-[10.5px] font-semibold ${
                            profile.design.bannerMedia === opt.val
                              ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                              : 'text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {profile.design.bannerMedia === 'custom-gif' && (
                  <div className="space-y-1">
                    <label className="block font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E]">
                      Animated Banner GIF URL (https://...)
                    </label>
                    <input
                      type="url"
                      value={profile.design.customBannerGifUrl}
                      onChange={(e) => updateDesign('customBannerGifUrl', e.target.value)}
                      placeholder="https://user-images.githubusercontent.com/.../banner.gif"
                      className="w-full px-3 py-1.5 rounded-lg font-mono text-xs bg-white dark:bg-[#161B22] border border-[#6366F1]/60 dark:border-[#818CF8]/60 text-[#1F2328] dark:text-[#E6EDF3]"
                    />
                  </div>
                )}
              </div>

              {/* 5. Section Toggles */}
              <div>
                <span className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E] mb-2">
                  Included README Sections
                </span>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(profile.sections) as Array<keyof ProfileData['sections']>).map(
                    (key) => {
                      const enabled = profile.sections[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            updateField('sections', { ...profile.sections, [key]: !enabled })
                          }
                          className={`px-3 py-1.5 rounded-lg font-mono text-xs font-medium border capitalize transition-colors ${
                            enabled
                              ? 'bg-[#10B981]/12 dark:bg-[#34D399]/15 border-[#10B981]/40 text-[#10B981] dark:text-[#34D399]'
                              : 'bg-[#F6F8FA] dark:bg-[#0D1117] border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          {enabled ? '✓ ' : ''}
                          {key.replace(/([A-Z])/g, ' $1')}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Live GitHub Light/Dark SVG Preview & 1-Click ZIP Export */}
        <ReadmePreview profile={profile} onToggleSurfaceMode={handleSurfaceModeChange} />
      </div>
    </div>
  );
}