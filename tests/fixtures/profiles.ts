import { DEFAULT_PROFILE, type ProfileData } from '../../src/lib/types';
import type { ContributionDayPoint, GitHubContributionStats } from '../../src/lib/layoutTypes';

export type FixtureProfileKey =
  | 'normalDeveloper'
  | 'newAccountZero'
  | 'heavyContributor'
  | 'zeroStreakActiveYear'
  | 'veryLongName40Plus'
  | 'banglaProfile'
  | 'arabicRtlProfile'
  | 'singleLanguageOnly';

function buildDeterministicRecentDays(
  pattern: number[],
  endDateIso = '2026-12-19'
): ContributionDayPoint[] {
  const end = new Date(`${endDateIso}T00:00:00Z`);
  const days: ContributionDayPoint[] = [];
  for (let i = 29; i >= 0; i -= 1) {
    const dt = new Date(end.getTime() - i * 86_400_000);
    const iso = dt.toISOString().slice(0, 10);
    const count = pattern[(29 - i) % pattern.length] ?? 0;
    days.push({ date: iso, count });
  }
  return days;
}

export function buildDeterministicHeatmap(
  mode: 'normal' | 'zero' | 'heavy' | 'zero-streak' | 'single'
): number[][] {
  if (mode === 'zero') {
    return Array.from({ length: 52 }, () => Array.from({ length: 7 }, () => 0));
  }

  return Array.from({ length: 52 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      if (mode === 'zero-streak') {
        // Active throughout the past year with 0 active streak right at the end
        if (week >= 50) return 0;
        return (week * 5 + day * 3) % 11 === 0 ? 3 : (week + day) % 4 === 0 ? 2 : (week + day) % 3 === 0 ? 1 : 0;
      }
      if (mode === 'heavy') {
        const seed = (week * 7 + day * 3) % 10;
        if (week >= 42) return seed < 2 ? 2 : seed < 6 ? 3 : 4;
        return seed === 0 ? 1 : seed < 4 ? 2 : seed < 7 ? 3 : 4;
      }
      if (mode === 'single') {
        return (week + day) % 5 === 0 ? 3 : (week * 2 + day) % 4 === 0 ? 2 : (week + day) % 2 === 0 ? 1 : 0;
      }
      // normal
      const v = (week * 3 + day * 5) % 9;
      if (week >= 50) return v % 3 === 0 ? 3 : 2;
      if (v <= 3) return 0;
      if (v <= 5) return 1;
      if (v <= 7) return 2;
      return 3;
    })
  );
}

const NORMAL_CONTRIBUTIONS: GitHubContributionStats = {
  totalContributions: 412,
  totalCommits: 368,
  totalPRs: 28,
  totalIssues: 16,
  totalReposCreated: 6,
  restrictedCount: 0,
  currentStreak: 11,
  longestStreak: 24,
  recentDays: buildDeterministicRecentDays([
    0, 2, 4, 1, 3, 0, 0, 2, 5, 3, 2, 4, 1, 0, 3, 2, 6, 4, 0, 2, 3, 1, 4, 5, 2, 3, 1, 2, 4, 3,
  ]),
  heatmapWeeks: buildDeterministicHeatmap('normal'),
};

const ZERO_CONTRIBUTIONS: GitHubContributionStats = {
  totalContributions: 0,
  totalCommits: 0,
  totalPRs: 0,
  totalIssues: 0,
  totalReposCreated: 0,
  restrictedCount: 0,
  currentStreak: 0,
  longestStreak: 0,
  recentDays: buildDeterministicRecentDays([0]),
  heatmapWeeks: buildDeterministicHeatmap('zero'),
};

const HEAVY_CONTRIBUTIONS: GitHubContributionStats = {
  totalContributions: 2840,
  totalCommits: 2490,
  totalPRs: 185,
  totalIssues: 94,
  totalReposCreated: 14,
  restrictedCount: 71,
  currentStreak: 64,
  longestStreak: 112,
  recentDays: buildDeterministicRecentDays([
    8, 12, 9, 14, 7, 6, 11, 15, 10, 13, 9, 18, 11, 6, 10, 14, 12, 9, 16, 11, 8, 13, 15, 10, 12, 9, 14, 11, 17, 12,
  ]),
  heatmapWeeks: buildDeterministicHeatmap('heavy'),
};

/**
 * Intentionally carries raw `longestStreak: 0` with `totalContributions: 336`
 * to verify widgets derive or clamp streaks so Total > 0 never shows Best 0 (F2 / T02).
 */
const ZERO_STREAK_ACTIVE_YEAR_CONTRIBUTIONS: GitHubContributionStats = {
  totalContributions: 336,
  totalCommits: 312,
  totalPRs: 14,
  totalIssues: 10,
  totalReposCreated: 4,
  restrictedCount: 0,
  currentStreak: 0,
  longestStreak: 0,
  recentDays: buildDeterministicRecentDays([
    3, 2, 0, 4, 1, 2, 3, 0, 0, 2, 1, 0, 3, 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ]),
  heatmapWeeks: buildDeterministicHeatmap('zero-streak'),
};

const SINGLE_LANG_CONTRIBUTIONS: GitHubContributionStats = {
  totalContributions: 285,
  totalCommits: 262,
  totalPRs: 15,
  totalIssues: 8,
  totalReposCreated: 3,
  restrictedCount: 0,
  currentStreak: 7,
  longestStreak: 19,
  recentDays: buildDeterministicRecentDays([
    2, 0, 3, 4, 1, 0, 2, 5, 1, 0, 3, 2, 4, 0, 1, 2, 3, 0, 0, 2, 4, 1, 0, 2, 3, 1, 2, 4, 1, 2,
  ]),
  heatmapWeeks: buildDeterministicHeatmap('single'),
};

export const TEST_FIXTURE_PROFILES: Record<FixtureProfileKey, ProfileData> = {
  normalDeveloper: {
    ...DEFAULT_PROFILE,
    name: 'Samira Rahman',
    username: 'samira-dev',
    rolePreset: 'Other',
    roleCustom: 'Backend & Platform Engineer',
    statusPreset: 'Open to Full-Time Roles',
    location: 'London, UK',
    educationPreset: 'Other',
    educationCustom: 'BSc Software Engineering, UCL',
    focusArea: 'APIs & Cloud',
    bio: 'I design reliable backend services, clean REST APIs, and automated deployment pipelines using TypeScript, Go, and PostgreSQL.',
    email: 'samira@example.com',
    linkedin: 'https://www.linkedin.com/in/samira-rahman',
    portfolio: 'https://samira.dev',
    twitter: 'https://x.com/samiradev',
    publicRepos: 20,
    followers: 46,
    totalStars: 82,
    languageBreakdown: [
      { name: 'TypeScript', bytes: 392000, percent: 41.2, color: '#3178C6' },
      { name: 'Go', bytes: 256000, percent: 26.9, color: '#00ADD8' },
      { name: 'Python', bytes: 171000, percent: 18.0, color: '#3572A5' },
      { name: 'SQL', bytes: 92000, percent: 9.7, color: '#E38C00' },
      { name: 'Shell', bytes: 40000, percent: 4.2, color: '#89E051' },
    ],
    languageStats: [
      { name: 'TypeScript', count: 8, percent: 41.2, bytes: 392000, color: '#3178C6' },
      { name: 'Go', count: 5, percent: 26.9, bytes: 256000, color: '#00ADD8' },
      { name: 'Python', count: 4, percent: 18.0, bytes: 171000, color: '#3572A5' },
      { name: 'SQL', count: 2, percent: 9.7, bytes: 92000, color: '#E38C00' },
      { name: 'Shell', count: 1, percent: 4.2, bytes: 40000, color: '#89E051' },
    ],
    contributions: NORMAL_CONTRIBUTIONS,
    skills: [
      'TypeScript',
      'Go',
      'Python',
      'Node.js',
      'Express',
      'PostgreSQL',
      'Redis',
      'Docker',
      'Kubernetes',
      'GitHub Actions',
      'React',
      'Tailwind CSS',
    ],
    projects: [
      {
        id: 'nd-1',
        name: 'QueuePulse',
        category: 'BACKEND · GO',
        description: 'Lightweight job queue dashboard with retry scheduling and webhook delivery logs.',
        url: 'https://github.com/samira-dev/queuepulse',
        demoUrl: 'https://queuepulse.samira.dev',
        stack: 'Go · Redis · PostgreSQL',
      },
      {
        id: 'nd-2',
        name: 'Latency Benchmarks Paper',
        category: 'PUBLICATION · DOI',
        description: 'Comparative study of HTTP/3 and gRPC tail latencies under bursty traffic.',
        url: 'https://doi.org/10.1145/1234567.8901234',
        demoUrl: '',
        stack: 'Go · Benchmarking · Networking',
      },
      {
        id: 'nd-3',
        name: 'Engineering Notes',
        category: 'SITE',
        description: 'Practical guides on Postgres indexing, observability, and API versioning.',
        url: 'https://samira-dev.github.io/notes/',
        demoUrl: '',
        stack: 'Astro · Markdown',
      },
    ],
    journey: [
      {
        id: 'nd-j1',
        title: 'Backend Engineer',
        organization: 'Northstar Systems',
        period: '2024 – Present',
        detail: 'Built payment webhook processing and multi-region failover tooling.',
      },
      {
        id: 'nd-j2',
        title: 'Junior Software Developer',
        organization: 'CivicData Lab',
        period: '2022 – 2024',
        detail: 'Maintained open data pipelines serving 400k monthly API queries.',
      },
    ],
    publications: [
      {
        id: 'nd-pub-1',
        kind: 'publication',
        title: 'Tail Latency Under Bursty HTTP/3 and gRPC Traffic',
        venue: 'ACM SIGCOMM Workshop',
        year: '2024',
        url: 'https://doi.org/10.1145/1234567.8901234',
      },
      {
        id: 'nd-awd-1',
        kind: 'award',
        title: 'Cloud Native Contributor Spotlight',
        venue: 'CNCF Community Awards',
        year: '2025',
        url: 'https://samira.dev',
      },
    ],
    openSourceContributions: [
      {
        id: 'nd-os-1',
        repo: 'withastro/astro',
        title: 'Preserve trailing slashes when resolving static base links',
        kind: 'pr',
        state: 'merged',
        url: 'https://github.com/withastro/astro/pull/10123',
        date: '2026-02-14',
      },
      {
        id: 'nd-os-2',
        repo: 'vercel/next.js',
        title: 'Handle quoted headers inside edge middleware redirects',
        kind: 'pr',
        state: 'merged',
        url: 'https://github.com/vercel/next.js/pull/68412',
        date: '2026-01-08',
      },
      {
        id: 'nd-os-3',
        repo: 'postgres/postgres',
        title: 'Clarify partial index planning notes for JSONB operators',
        kind: 'issue',
        state: 'open',
        url: 'https://github.com/postgres/postgres/issues/441',
        date: '2025-11-19',
      },
    ],
    certifications: [
      {
        id: 'nd-cert-1',
        name: 'Certified Kubernetes Application Developer',
        issuer: 'CNCF',
        year: '2025',
        url: 'https://samira.dev',
      },
      {
        id: 'nd-cert-2',
        name: 'AWS Certified Solutions Architect',
        issuer: 'Amazon Web Services',
        year: '2024',
        url: '',
      },
    ],
    services: {
      headline: 'Backend Architecture & API Advisory',
      availability: 'Booking Q2 Consulting',
      offerings: ['Go Microservices', 'Postgres Tuning', 'CI/CD Pipelines', 'API Audits'],
      ctaLabel: 'Hire Me',
      ctaUrl: 'https://samira.dev',
    },
  },

  newAccountZero: {
    ...DEFAULT_PROFILE,
    name: 'Jordan Lee',
    username: 'jordan-new',
    rolePreset: 'Other',
    roleCustom: 'Computer Science Student',
    statusPreset: 'Open to Internships',
    location: 'Toronto, Canada',
    educationPreset: 'Other',
    educationCustom: 'BSc Computer Science',
    focusArea: 'Web Fundamentals',
    bio: 'Just getting started with GitHub and learning web development and algorithms.',
    email: 'jordan@example.com',
    linkedin: '',
    portfolio: '',
    twitter: '',
    publicRepos: 0,
    followers: 0,
    totalStars: 0,
    languageBreakdown: [],
    languageStats: [],
    contributions: ZERO_CONTRIBUTIONS,
    skills: [],
    projects: [],
    journey: [],
    publications: [],
    openSourceContributions: [],
    certifications: [],
  },

  heavyContributor: {
    ...DEFAULT_PROFILE,
    name: 'Elena Vasquez',
    username: 'elena-oss',
    rolePreset: 'Other',
    roleCustom: 'Staff Systems Engineer',
    statusPreset: 'Open to Advisory',
    location: 'Berlin, Germany',
    educationPreset: 'Other',
    educationCustom: 'MSc Distributed Systems, TU Berlin',
    focusArea: 'Distributed Storage',
    bio: 'Open-source maintainer focused on consensus algorithms, developer tooling, and high-throughput storage engines.',
    email: 'elena@example.com',
    linkedin: 'https://www.linkedin.com/in/elena-vasquez-oss',
    portfolio: 'https://elena.systems',
    twitter: 'https://x.com/elena_oss',
    publicRepos: 42,
    followers: 1240,
    totalStars: 3820,
    languageBreakdown: [
      { name: 'Rust', bytes: 1_840_000, percent: 51.4, color: '#DEA584' },
      { name: 'C++', bytes: 890_000, percent: 24.9, color: '#F34B7D' },
      { name: 'TypeScript', bytes: 520_000, percent: 14.5, color: '#3178C6' },
      { name: 'Python', bytes: 220_000, percent: 6.1, color: '#3572A5' },
      { name: 'Go', bytes: 110_000, percent: 3.1, color: '#00ADD8' },
    ],
    languageStats: [
      { name: 'Rust', count: 19, percent: 51.4, bytes: 1_840_000, color: '#DEA584' },
      { name: 'C++', count: 10, percent: 24.9, bytes: 890_000, color: '#F34B7D' },
      { name: 'TypeScript', count: 7, percent: 14.5, bytes: 520_000, color: '#3178C6' },
      { name: 'Python', count: 4, percent: 6.1, bytes: 220_000, color: '#3572A5' },
      { name: 'Go', count: 2, percent: 3.1, bytes: 110_000, color: '#00ADD8' },
    ],
    contributions: HEAVY_CONTRIBUTIONS,
    skills: [
      'Rust',
      'C++',
      'Go',
      'TypeScript',
      'Python',
      'Linux',
      'Docker',
      'Kubernetes',
      'PostgreSQL',
      'Redis',
      'GitHub Actions',
      'AWS',
    ],
    projects: [
      {
        id: 'hc-1',
        name: 'LogShard',
        category: 'STORAGE · RUST',
        description: 'Embedded write-ahead log engine with deterministic crash recovery tests.',
        url: 'https://github.com/elena-oss/logshard',
        demoUrl: 'https://logshard.elena.systems',
        stack: 'Rust · io_uring · CRC32',
      },
      {
        id: 'hc-2',
        name: 'BenchRunner',
        category: 'CLI · GO',
        description: 'Regression-aware microbenchmark runner with GitHub PR comment integration.',
        url: 'https://github.com/elena-oss/benchrunner',
        demoUrl: '',
        stack: 'Go · GitHub Actions',
      },
    ],
    journey: [
      {
        id: 'hc-j1',
        title: 'Staff Systems Engineer',
        organization: 'ChronosDB',
        period: '2023 – Present',
        detail: 'Lead storage engine compaction and replication correctness.',
      },
    ],
  },

  zeroStreakActiveYear: {
    ...DEFAULT_PROFILE,
    name: 'Devon Patel',
    username: 'devon-patel',
    rolePreset: 'Other',
    roleCustom: 'Full-Stack Developer',
    statusPreset: 'Open to Full-Time Roles',
    location: 'Austin, TX',
    educationPreset: 'Other',
    educationCustom: 'BSc Computer Science, UT Austin',
    focusArea: 'Product Engineering',
    bio: 'Builds clean web applications, internal dashboards, and reliable API integrations for small teams.',
    email: 'devon@example.com',
    linkedin: 'https://www.linkedin.com/in/devon-patel',
    portfolio: 'https://devonpatel.dev',
    twitter: '',
    publicRepos: 18,
    followers: 24,
    totalStars: 31,
    languageBreakdown: [
      { name: 'JavaScript', bytes: 310_000, percent: 45.6, color: '#F1E05A' },
      { name: 'TypeScript', bytes: 205_000, percent: 30.1, color: '#3178C6' },
      { name: 'CSS', bytes: 112_000, percent: 16.5, color: '#563D7C' },
      { name: 'HTML', bytes: 53_000, percent: 7.8, color: '#E34F26' },
    ],
    languageStats: [
      { name: 'JavaScript', count: 8, percent: 45.6, bytes: 310_000, color: '#F1E05A' },
      { name: 'TypeScript', count: 6, percent: 30.1, bytes: 205_000, color: '#3178C6' },
      { name: 'CSS', count: 3, percent: 16.5, bytes: 112_000, color: '#563D7C' },
      { name: 'HTML', count: 1, percent: 7.8, bytes: 53_000, color: '#E34F26' },
    ],
    contributions: ZERO_STREAK_ACTIVE_YEAR_CONTRIBUTIONS,
    skills: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Express', 'PostgreSQL', 'Tailwind CSS', 'SQL'],
    projects: [
      {
        id: 'zs-1',
        name: 'SprintNotes',
        category: 'FULL-STACK',
        description: 'Collaborative retro notes app with keyboard-first triage.',
        url: 'https://github.com/devon-patel/sprintnotes',
        demoUrl: '',
        stack: 'React · Express · PostgreSQL',
      },
    ],
    journey: [
      {
        id: 'zs-j1',
        title: 'Software Developer',
        organization: 'Brightline Apps',
        period: '2024 – 2026',
        detail: 'Shipped customer onboarding and reporting views.',
      },
    ],
  },

  veryLongName40Plus: {
    ...DEFAULT_PROFILE,
    name: 'Alexandrina Bartholomew-Montgomery-Fitzroy',
    username: 'alexandrina-bm-fitzroy',
    rolePreset: 'Other',
    roleCustom: 'Principal Full-Stack Architect & Distributed Systems Designer',
    statusPreset: 'Open to Principal Engineering Roles',
    location: 'Edinburgh, Scotland',
    educationPreset: 'Other',
    educationCustom: 'MEng Computing Science, University of Edinburgh',
    focusArea: 'Platform Architecture',
    bio: 'I architect resilient cloud platforms, design accessible frontend component libraries, and mentor cross-functional engineering teams delivering high-volume financial applications across European regions with strict uptime requirements.',
    email: 'alexandrina.bartholomew@example.com',
    linkedin: 'https://www.linkedin.com/in/alexandrina-bartholomew-montgomery-fitzroy',
    portfolio: 'https://alexandrina-bartholomew-montgomery.github.io/engineering-portfolio/',
    twitter: '',
    publicRepos: 27,
    followers: 88,
    totalStars: 142,
    languageBreakdown: [
      { name: 'TypeScript', bytes: 540_000, percent: 48.2, color: '#3178C6' },
      { name: 'C#', bytes: 320_000, percent: 28.6, color: '#178600' },
      { name: 'SQL', bytes: 150_000, percent: 13.4, color: '#E38C00' },
      { name: 'CSS', bytes: 110_000, percent: 9.8, color: '#563D7C' },
    ],
    contributions: NORMAL_CONTRIBUTIONS,
    skills: ['TypeScript', 'C#', 'ASP.NET Core', 'Blazor', 'React', 'SQL Server', 'Azure', 'Docker'],
    projects: [
      {
        id: 'vl-1',
        name: 'Enterprise Design System Architecture Toolkit',
        category: 'DESIGN SYSTEMS',
        description: 'Accessible token compiler and interactive component catalog for enterprise web apps.',
        url: 'https://github.com/alexandrina-bm-fitzroy/design-system-toolkit',
        demoUrl: 'https://alexandrina-bartholomew-montgomery.github.io/engineering-portfolio/',
        stack: 'TypeScript · React · Tailwind CSS',
      },
    ],
    journey: [
      {
        id: 'vl-j1',
        title: 'Principal Software Architect',
        organization: 'Highland Financial Group',
        period: '2022 – Present',
        detail: 'Led platform modernization across 12 product squads.',
      },
    ],
  },

  banglaProfile: {
    ...DEFAULT_PROFILE,
    name: 'কৃষ্ণ কমল রায় শুভ',
    username: 'krishna-bn',
    rolePreset: 'Other',
    roleCustom: 'সফটওয়্যার ইঞ্জিনিয়ার · ফুল-স্ট্যাক ডেভেলপার',
    statusPreset: 'Open to Full-Time Roles',
    location: 'ঢাকা, বাংলাদেশ',
    educationPreset: 'Other',
    educationCustom: 'বিএসসি ইন সিএসই, আইইউবিএটি',
    focusArea: 'ওয়েব ও এআই',
    bio: 'আমি ফুল-স্ট্যাক ওয়েব অ্যাপ্লিকেশন, রিয়েল-টাইম ফিচার এবং বাংলা সাইন ল্যাঙ্গুয়েজ ডিটেকশন নিয়ে গবেষণা ও সফটওয়্যার তৈরি করি।',
    email: 'bangla.dev@example.com',
    linkedin: 'https://www.linkedin.com/in/krishna-bn',
    portfolio: 'https://krishna-bn.github.io/',
    twitter: '',
    publicRepos: 19,
    followers: 34,
    totalStars: 52,
    languageBreakdown: [
      { name: 'Python', bytes: 420_000, percent: 50.0, color: '#3572A5' },
      { name: 'TypeScript', bytes: 252_000, percent: 30.0, color: '#3178C6' },
      { name: 'C#', bytes: 168_000, percent: 20.0, color: '#178600' },
    ],
    contributions: NORMAL_CONTRIBUTIONS,
    skills: ['Python', 'PyTorch', 'OpenCV', 'TypeScript', 'React', 'Node.js', 'C#', 'ASP.NET Core'],
    projects: [
      {
        id: 'bn-1',
        name: 'বাংলা সাইন ল্যাঙ্গুয়েজ ডিটেকশন',
        category: 'গবেষণা · ML',
        description: 'মাল্টিমোডাল ভিশন ট্রান্সফরমার দিয়ে বাংলা ইশারা ভাষা শনাক্তকরণ সিস্টেম।',
        url: 'https://github.com/krishna-bn/bangla-sign-language',
        demoUrl: '',
        stack: 'PyTorch · MediaPipe · OpenCV',
      },
    ],
    journey: [
      {
        id: 'bn-j1',
        title: 'সফটওয়্যার ডেভেলপার ইন্টার্ন',
        organization: 'ফেরোটেক লিমিটেড',
        period: '২০২৫ – ২০২৬',
        detail: 'রিয়েল-টাইম চ্যাট এবং পেমেন্ট সিস্টেম তৈরি করেছি।',
      },
    ],
  },

  arabicRtlProfile: {
    ...DEFAULT_PROFILE,
    name: 'عبد الرحمن بن محمد المنصور',
    username: 'abdulrahman-dev',
    rolePreset: 'Other',
    roleCustom: 'مهندس برمجيات متكامل',
    statusPreset: 'Open to Remote Roles',
    location: 'الرياض، السعودية',
    educationPreset: 'Other',
    educationCustom: 'بكالوريوس علوم الحاسب',
    focusArea: 'الأنظمة السحابية',
    bio: 'أقوم ببناء تطبيقات ويب عالية الأداء وواجهات برمجة تطبيقات موثوقة مع التركيز على تجربة المستخدم والأمان.',
    email: 'abdulrahman@example.com',
    linkedin: 'https://www.linkedin.com/in/abdulrahman-dev',
    portfolio: 'https://abdulrahman.dev',
    twitter: '',
    publicRepos: 23,
    followers: 61,
    totalStars: 95,
    languageBreakdown: [
      { name: 'TypeScript', bytes: 460_000, percent: 54.1, color: '#3178C6' },
      { name: 'Go', bytes: 240_000, percent: 28.2, color: '#00ADD8' },
      { name: 'Python', bytes: 150_000, percent: 17.7, color: '#3572A5' },
    ],
    contributions: NORMAL_CONTRIBUTIONS,
    skills: ['TypeScript', 'Go', 'Next.js', 'React', 'PostgreSQL', 'Docker', 'AWS', 'GraphQL'],
    projects: [
      {
        id: 'ar-1',
        name: 'API Gateway Monitor',
        category: 'CLOUD · GO',
        description: 'Real-time service latency and error budget tracking console.',
        url: 'https://github.com/abdulrahman-dev/gateway-monitor',
        demoUrl: '',
        stack: 'Go · TypeScript · PostgreSQL',
      },
    ],
    journey: [
      {
        id: 'ar-j1',
        title: 'مهندس نظم',
        organization: 'شركة التقنية الحديثة',
        period: '2023 – 2026',
        detail: 'تطوير خدمات مصغرة قابلة للتوسع.',
      },
    ],
  },

  singleLanguageOnly: {
    ...DEFAULT_PROFILE,
    name: 'Kenji Takahashi',
    username: 'kenji-rs',
    rolePreset: 'Other',
    roleCustom: 'Rust Systems Programmer',
    statusPreset: 'Open to Systems Roles',
    location: 'Osaka, Japan',
    educationPreset: 'Other',
    educationCustom: 'BEng Computer Engineering',
    focusArea: 'Compilers & CLI',
    bio: 'Focused exclusively on memory-safe CLI utilities, parsers, and low-latency tooling written in Rust.',
    email: 'kenji@example.com',
    linkedin: '',
    portfolio: 'https://kenji-rs.github.io/',
    twitter: '',
    publicRepos: 12,
    followers: 39,
    totalStars: 164,
    languageBreakdown: [
      { name: 'Rust', bytes: 482_000, percent: 100, color: '#DEA584' },
    ],
    languageStats: [
      { name: 'Rust', count: 12, percent: 100, bytes: 482_000, color: '#DEA584' },
    ],
    contributions: SINGLE_LANG_CONTRIBUTIONS,
    skills: ['Rust'],
    projects: [
      {
        id: 'sl-1',
        name: 'FastGrep-RS',
        category: 'CLI · RUST',
        description: 'Zero-allocation streaming text matcher for gigabyte log files.',
        url: 'https://github.com/kenji-rs/fastgrep-rs',
        demoUrl: '',
        stack: 'Rust',
      },
    ],
    journey: [
      {
        id: 'sl-j1',
        title: 'Systems Programmer',
        organization: 'Kansai Labs',
        period: '2024 – Present',
        detail: 'Built embedded telemetry parsers in Rust.',
      },
    ],
  },
};

export const TEST_FIXTURE_LIST: Array<{ key: FixtureProfileKey; profile: ProfileData }> = (
  Object.keys(TEST_FIXTURE_PROFILES) as FixtureProfileKey[]
).map((key) => ({
  key,
  profile: TEST_FIXTURE_PROFILES[key],
}));
