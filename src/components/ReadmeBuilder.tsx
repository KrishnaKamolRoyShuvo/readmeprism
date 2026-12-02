import { useRef, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Code2,
  FileText,
  FolderGit2,
  Link2,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  COLOR_PRESETS,
  DEFAULT_PROFILE,
  EDUCATION_OPTIONS,
  ROLE_OPTIONS,
  SINGLE_ACCENTS,
  SKILL_GROUPS,
  STATUS_OPTIONS,
  resolveDropdownValue,
  type ColorMode,
  type ProfileData,
  type ProjectItem,
} from '../lib/types';
import { fetchGitHubProfile } from '../lib/github';
import { parseCVFile } from '../lib/cvParser';

type BuilderTab = 'identity' | 'links' | 'stack' | 'projects' | 'theme';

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
  const [customSkill, setCustomSkill] = useState('');

  const [loadingGh, setLoadingGh] = useState(false);
  const [loadingCv, setLoadingCv] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const builderSectionRef = useRef<HTMLDivElement | null>(null);

  const updateField = <K extends keyof ProfileData>(key: K, val: ProfileData[K]) => {
    setProfile((prev) => ({ ...prev, [key]: val }));
  };

  const mergeProfile = (patch: Partial<ProfileData>) => {
    setProfile((prev) => {
      const mergedSkills = patch.skills
        ? Array.from(new Set([...patch.skills, ...prev.skills])).slice(0, 18)
        : prev.skills;

      return {
        ...prev,
        ...patch,
        // Keep user's existing values if the incoming source left them blank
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

  const handleGitHubImport = async (rawName?: string) => {
    const query = (rawName ?? usernameInput).trim();
    if (!query) {
      setNotice({ type: 'error', text: 'Enter a GitHub username or upload a CV to begin.' });
      return;
    }

    setLoadingGh(true);
    setNotice(null);
    try {
      const res = await fetchGitHubProfile(query);
      setUsernameInput(res.patch.username || query);
      mergeProfile(res.patch);
      setNotice({
        type: 'success',
        text: `Imported @${res.patch.username} — ${res.repoCount} original repos & ${res.languageCount} languages loaded.`,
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

  const handleCVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoadingCv(true);
    setNotice(null);
    try {
      const { patch, extractedSummary } = await parseCVFile(file);
      mergeProfile(patch);

      // Bonus: if the CV contained a GitHub username and we haven't fetched repos yet, offer instant sync
      if (patch.username && !usernameInput) {
        setUsernameInput(patch.username);
      }

      const summaryText =
        extractedSummary.length > 0
          ? `Extracted ${extractedSummary.join(', ')} locally from "${file.name}".`
          : `Read "${file.name}" locally. Review and fine-tune your fields below.`;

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

  const setColorMode = (mode: ColorMode) => {
    setProfile((prev) => ({
      ...prev,
      theme: { ...prev.theme, mode },
    }));
  };

  const applyPreset = (presetId: string) => {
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
        surface: '#161B22',
        bannerBg: '#0D1117',
      },
    }));
  };

  const resolvedRole = resolveDropdownValue(profile.rolePreset, profile.roleCustom);
  const resolvedStatus = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
  const resolvedEducation = resolveDropdownValue(profile.educationPreset, profile.educationCustom);

  const tabs: Array<{ id: BuilderTab; label: string; icon: React.ReactNode }> = [
    { id: 'identity', label: 'Identity', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'links', label: 'Links', icon: <Link2 className="w-3.5 h-3.5" /> },
    { id: 'stack', label: 'Stack', icon: <Code2 className="w-3.5 h-3.5" /> },
    { id: 'projects', label: 'Projects', icon: <FolderGit2 className="w-3.5 h-3.5" /> },
    { id: 'theme', label: 'Colors', icon: <Palette className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-10">
      {/* 1. DUAL-ACTION FROSTED HERO SEARCH & CV BAR */}
      <div className="max-w-3xl mx-auto">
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
            <Search className="w-4 h-4 text-[#6366F1] dark:text-[#818CF8] shrink-0" />
            <input
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="GitHub username (e.g. KrishnaKamolRoyShuvo)"
              aria-label="GitHub username"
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
              <span>{loadingCv ? 'Reading...' : 'Upload CV'}</span>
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

      {/* 2. GUIDED WORKSPACE: LEFT BUILDER + RIGHT LIVE BLUEPRINT */}
      <div
        id="builder"
        ref={builderSectionRef}
        className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Clean Tabbed Form Studio */}
        <div className="lg:col-span-7 prism-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#D0D7DE] dark:border-[#30363D]">
            <div>
              <h2 className="text-lg font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                Profile Studio
              </h2>
              <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
                Auto-filled from GitHub or CV — tweak anything with curated presets.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setProfile(DEFAULT_PROFILE);
                setUsernameInput('');
                setNotice(null);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-xs text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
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
                  className={`flex-1 min-w-[82px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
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

          {/* TAB 4: PROJECTS */}
          {activeTab === 'projects' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
                  Showcase up to 4 flagship projects (auto-filled from GitHub import).
                </p>
                <button
                  type="button"
                  onClick={addEmptyProject}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Project</span>
                </button>
              </div>

              {profile.projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D0D7DE] dark:border-[#30363D] p-6 text-center text-xs text-[#656D76] dark:text-[#8B949E]">
                  Import a GitHub username above to auto-load your top repositories, or click{' '}
                  <span className="font-semibold text-[#1F2328] dark:text-[#E6EDF3]">Add Project</span>.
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
              )}
            </div>
          )}

          {/* TAB 5: COMPACT 3-MODE COLOR PICKER & SECTION TOGGLES */}
          {activeTab === 'theme' && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E]">
                    Exported SVG Color Palette
                  </span>

                  {/* Compact Segmented Mode Switch: Presets | Single | Custom */}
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

                {/* Mode A: Curated Dual-Tone Groups */}
                {profile.theme.mode === 'preset' && (
                  <div className="grid grid-cols-2 gap-3">
                    {COLOR_PRESETS.map((preset) => {
                      const active = profile.theme.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset.id)}
                          className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                            active
                              ? 'border-[#6366F1] dark:border-[#818CF8] bg-[#6366F1]/10 dark:bg-[#818CF8]/10'
                              : 'border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] hover:border-[#6366F1]/50'
                          }`}
                        >
                          <span
                            className="w-8 h-8 rounded-full shrink-0 shadow-inner"
                            style={{
                              background: `linear-gradient(135deg, ${preset.primary}, ${preset.accent})`,
                            }}
                          />
                          <div>
                            <div className="text-xs font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                              {preset.name}
                            </div>
                            <div className="font-mono text-[10px] text-[#656D76] dark:text-[#8B949E]">
                              {preset.primary} · {preset.accent}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Mode B: Minimalist Single Accent Dots */}
                {profile.theme.mode === 'single' && (
                  <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                    {SINGLE_ACCENTS.map((item) => {
                      const active = profile.theme.primary.toLowerCase() === item.hex.toLowerCase();
                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => applySingleAccent(item.hex)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                            active
                              ? 'border-[#6366F1] dark:border-[#818CF8] bg-white dark:bg-[#161B22] text-[#1F2328] dark:text-white'
                              : 'border-transparent hover:border-[#D0D7DE] dark:hover:border-[#30363D] text-[#656D76] dark:text-[#8B949E]'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-full"
                            style={{ backgroundColor: item.hex }}
                          />
                          <span>{item.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Mode C: Custom Hex Pickers */}
                {profile.theme.mode === 'custom' && (
                  <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
                    <label className="flex items-center justify-between gap-2 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3]">
                      <span>Primary</span>
                      <input
                        type="color"
                        value={profile.theme.primary}
                        onChange={(e) =>
                          updateField('theme', { ...profile.theme, primary: e.target.value })
                        }
                        className="w-9 h-8 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-xs font-mono text-[#1F2328] dark:text-[#E6EDF3]">
                      <span>Secondary</span>
                      <input
                        type="color"
                        value={profile.theme.accent}
                        onChange={(e) =>
                          updateField('theme', { ...profile.theme, accent: e.target.value })
                        }
                        className="w-9 h-8 rounded cursor-pointer bg-transparent"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Section Toggles */}
              <div>
                <span className="block font-mono text-xs font-semibold text-[#656D76] dark:text-[#8B949E] mb-2.5">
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

        {/* Right: Live Profile Blueprint Summary (Ready for Step 7 SVG & ZIP Engine) */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 prism-card rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#10B981] dark:text-[#34D399]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>LIVE PROFILE BLUEPRINT</span>
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E]">
              No Watermark
            </span>
          </div>

          {/* Mini Banner Preview reacting live to chosen SVG theme colors */}
          <div
            className="rounded-xl p-5 border relative overflow-hidden"
            style={{
              backgroundColor: profile.theme.bannerBg,
              borderColor: `${profile.theme.primary}44`,
            }}
          >
            <div
              className="absolute -top-10 -right-10 w-36 h-36 rounded-full blur-2xl opacity-35 pointer-events-none"
              style={{ backgroundColor: profile.theme.primary }}
            />
            <div
              className="absolute -bottom-10 -left-8 w-32 h-32 rounded-full blur-2xl opacity-25 pointer-events-none"
              style={{ backgroundColor: profile.theme.accent }}
            />

            <div className="relative z-10 flex items-center gap-3.5">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name || 'Developer avatar'}
                  className="w-12 h-12 rounded-full border-2 object-cover shrink-0"
                  style={{ borderColor: profile.theme.primary }}
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm shrink-0 text-[#0D1117]"
                  style={{
                    background: `linear-gradient(135deg, ${profile.theme.primary}, ${profile.theme.accent})`,
                  }}
                >
                  {(profile.name || 'RP').slice(0, 2).toUpperCase()}
                </div>
              )}

              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">
                  {profile.name || 'Your Name Here'}
                </h3>
                <p className="text-xs font-medium truncate" style={{ color: profile.theme.primary }}>
                  {resolvedRole || 'Developer'}
                </p>
              </div>
            </div>

            {resolvedStatus && (
              <div className="relative z-10 mt-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono bg-white/10 text-white/90 border border-white/15">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: profile.theme.accent }}
                />
                <span>{resolvedStatus}</span>
              </div>
            )}
          </div>

          {/* Live Extracted Facts */}
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between text-[#656D76] dark:text-[#8B949E]">
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5" /> Education
              </span>
              <span className="font-medium text-[#1F2328] dark:text-[#E6EDF3] truncate max-w-[62%]">
                {resolvedEducation || '—'}
              </span>
            </div>

            <div className="flex items-center justify-between text-[#656D76] dark:text-[#8B949E]">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Stack &amp; Projects
              </span>
              <span className="font-mono font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                {profile.skills.length} skills · {profile.projects.length} repos
              </span>
            </div>
          </div>

          {profile.bio && (
            <p className="text-xs text-[#656D76] dark:text-[#8B949E] leading-relaxed p-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
              {profile.bio}
            </p>
          )}

          {/* Selected Skills Preview */}
          {profile.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {profile.skills.slice(0, 12).map((s) => (
                <span
                  key={s}
                  className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]"
                >
                  {s}
                </span>
              ))}
              {profile.skills.length > 12 && (
                <span className="px-2 py-0.5 font-mono text-[11px] text-[#656D76] dark:text-[#8B949E]">
                  +{profile.skills.length - 12} more
                </span>
              )}
            </div>
          )}

          {/* Next Step Indicator */}
          <div className="pt-3 border-t border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-between gap-2 text-xs text-[#656D76] dark:text-[#8B949E]">
            <span>SVG Asset Pack + 1-Click ZIP Export</span>
            <span className="font-mono font-semibold text-[#6366F1] dark:text-[#818CF8]">
              Next: Step 7
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}