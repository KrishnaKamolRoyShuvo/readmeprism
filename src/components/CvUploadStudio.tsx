import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { ArrowRight, CheckCircle2, FileText, Trash2, Upload } from 'lucide-react';
import { formatFriendlyError } from '../lib/errorMessages';
import { dedupeSkills } from '../lib/skillBadges';
import {
  createEmptyStudioState,
  loadStudioState,
  studioUrl,
  updateStudioState,
  type CvMergeToggles,
  type StudioSessionState,
} from '../lib/studioStore';

const MERGE_TOGGLE_ITEMS: Array<{ key: keyof CvMergeToggles; label: string }> = [
  { key: 'headline', label: 'Role & Focus' },
  { key: 'bio', label: 'Summary / Bio' },
  { key: 'education', label: 'Education' },
  { key: 'skills', label: 'Skills' },
  { key: 'projects', label: 'Projects' },
  { key: 'journey', label: 'Experience' },
  { key: 'contact', label: 'Links & Email' },
];

export default function CvUploadStudio() {
  const [studio, setStudio] = useState<StudioSessionState>(() => createEmptyStudioState());
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    title?: string;
    text: string;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStudio(loadStudioState());
  }, []);

  const processFile = async (file: File) => {
    setLoading(true);
    setFeedback(null);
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
      const summary = parsed.extractedSummary.slice(0, 4).join(', ') || file.name;
      setFeedback({
        type: 'ok',
        text: parsed.fallbackReason
          ? `Parsed locally (${summary}). ${parsed.fallbackReason}`
          : `Parsed (${parsed.source === 'ai' ? 'AI-refined' : 'Local browser'}): ${summary}`,
      });
    } catch (err) {
      const friendly = formatFriendlyError(err, 'cv');
      setFeedback({
        type: 'err',
        title: friendly.title,
        text: friendly.message,
      });
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleToggleMerge = (key: keyof CvMergeToggles) => {
    const next = updateStudioState((prev) => ({
      ...prev,
      cvToggles: {
        ...prev.cvToggles,
        [key]: !prev.cvToggles[key],
      },
    }));
    setStudio(next);
  };

  const handleClearCv = () => {
    const next = updateStudioState((prev) => ({
      ...prev,
      cvPatch: null,
      cvFilename: null,
      cvImportedAt: null,
    }));
    setStudio(next);
    setFeedback(null);
  };

  const cvSkills = useMemo(
    () => dedupeSkills(studio.cvPatch?.skills ?? []),
    [studio.cvPatch?.skills]
  );

  const hasCv = Boolean(studio.cvPatch);

  return (
    <div
      id="cv-uploader"
      className="max-w-3xl mx-auto rounded-3xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/85 dark:bg-[#161B22]/90 backdrop-blur-md p-5 sm:p-6 shadow-lg space-y-5 text-left"
    >
      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition ${
          dragging
            ? 'border-[#6366F1] bg-[#6366F1]/10'
            : 'border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          aria-label="Upload CV file (PDF, DOCX, TXT, or Markdown)"
          accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
          onChange={handleFileChange}
          className="hidden"
        />
        <Upload className="w-7 h-7 mx-auto text-[#6366F1] dark:text-[#A5B4FC] mb-2.5" />
        <p className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
          {loading
            ? 'Reading your resume...'
            : hasCv
              ? `Loaded: ${studio.cvFilename || 'Resume'}`
              : 'Drop your PDF, DOCX, TXT, or MD resume here'}
        </p>
        <p className="text-xs text-[#656D76] dark:text-[#8B949E] mt-1 mb-4">
          Default parsing runs in your browser. No files are stored on a server.
        </p>
        <button
          type="button"
          disabled={loading}
          onClick={() => inputRef.current?.click()}
          className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition cursor-pointer inline-flex items-center gap-2"
        >
          <FileText className="w-4 h-4" />
          <span>{hasCv ? 'Upload Different CV' : 'Choose Resume File'}</span>
        </button>
      </div>

      {/* Opt-in AI Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
        <label className="inline-flex items-center gap-2 cursor-pointer text-[#656D76] dark:text-[#8B949E]">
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
            className="rounded border-[#D0D7DE] dark:border-[#30363D] accent-[#6366F1]"
          />
          <span>Optional: refine CV extraction with AI (sent over HTTPS, never stored)</span>
        </label>

        {hasCv && (
          <button
            type="button"
            onClick={handleClearCv}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove CV</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : undefined}
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.title && <strong className="mr-1.5">{feedback.title}:</strong>}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Extracted Preview & 7 Field Merge Toggles */}
      {hasCv && studio.cvPatch && (
        <div className="space-y-4 pt-3 border-t border-[#D0D7DE] dark:border-[#30363D]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E]">
                Extracted Identity
              </div>
              <div className="font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                {studio.cvPatch.name || 'Name not detected'}
              </div>
              <div className="text-[#656D76] dark:text-[#8B949E]">
                {studio.cvPatch.roleCustom || studio.cvPatch.rolePreset || 'Role not specified'}
              </div>
              {studio.cvPatch.location && (
                <div className="text-[#656D76] dark:text-[#8B949E]">
                  {studio.cvPatch.location}
                </div>
              )}
            </div>

            <div className="rounded-xl p-3 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E]">
                Sections Detected
              </div>
              <div className="flex flex-wrap gap-2 text-[#1F2328] dark:text-[#E6EDF3] font-semibold pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  {cvSkills.length} skills
                </span>
                <span>· {studio.cvPatch.projects?.length ?? 0} projects</span>
                <span>· {studio.cvPatch.journey?.length ?? 0} roles</span>
              </div>
              {studio.cvPatch.educationCustom && (
                <div className="text-[#656D76] dark:text-[#8B949E]">
                  {studio.cvPatch.educationCustom}
                </div>
              )}
            </div>
          </div>

          {cvSkills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {cvSkills.slice(0, 16).map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#6366F1]/10 text-[#4F46E5] dark:text-[#A5B4FC]"
                >
                  {skill}
                </span>
              ))}
              {cvSkills.length > 16 && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] text-[#656D76] dark:text-[#8B949E]">
                  +{cvSkills.length - 16} more
                </span>
              )}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E]">
              Choose which CV fields to merge
            </div>
            <div className="flex flex-wrap gap-2">
              {MERGE_TOGGLE_ITEMS.map(({ key, label }) => {
                const enabled = studio.cvToggles[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={enabled}
                    onClick={() => handleToggleMerge(key)}
                    className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border transition cursor-pointer ${
                      enabled
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#57606A] dark:text-[#8B949E] border-[#D0D7DE] dark:border-[#30363D]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={studioUrl('preview')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition"
            >
              <span>Preview Your README</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href={studioUrl('customize')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] bg-white dark:bg-[#161B22] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition"
            >
              <span>Customize in Studio</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
