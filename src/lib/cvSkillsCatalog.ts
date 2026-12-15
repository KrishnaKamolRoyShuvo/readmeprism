export interface SkillRule {
  label: string;
  pattern: RegExp;
}

export const KNOWN_SKILLS: SkillRule[] = [
  { label: 'TypeScript', pattern: /\btypescript\b/i },
  { label: 'JavaScript', pattern: /\bjavascript\b|\bjs\b/i },
  { label: 'Python', pattern: /\bpython\b/i },
  { label: 'C#', pattern: /\bc#|c\s*sharp\b/i },
  { label: 'C++', pattern: /\bc\+\+/i },
  { label: 'C', pattern: /(?:^|[\s/,·(|])c(?:$|[\s/,·)|])/i },
  { label: 'Java', pattern: /\bjava\b(?!script)/i },
  // Match "Golang" case-insensitively or "Go" when capitalized in a skill list/phrase
  { label: 'Go', pattern: /\bgolang\b|\bgo\s+1\.\d+|(?:^|[\s,|/•·(])Go(?=$|[\s,|/•·)])/ },
  { label: 'Rust', pattern: /\brust\b/i },
  { label: 'Swift', pattern: /\bswift(?:ui)?\b/i },
  { label: 'Kotlin', pattern: /\bkotlin\b/i },
  { label: 'Dart', pattern: /\bdart\b/i },
  { label: 'PHP', pattern: /\bphp\b/i },
  { label: 'Ruby', pattern: /\bruby\b/i },
  { label: 'SQL', pattern: /\bsql\b/i },
  { label: 'React Native', pattern: /\breact\s+native\b/i },
  { label: 'React', pattern: /\breact(?:\.js)?\b(?!\s+native)/i },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i },
  { label: 'Astro', pattern: /\bastro\b/i },
  { label: 'Vue.js', pattern: /\bvue(?:\.js)?\b/i },
  { label: 'Nuxt', pattern: /\bnuxt(?:\.js)?\b/i },
  { label: 'Angular', pattern: /\bangular\b/i },
  { label: 'Svelte', pattern: /\bsvelte(?:kit)?\b/i },
  { label: 'Remix', pattern: /\bremix\b/i },
  { label: 'Redux', pattern: /\bredux\b/i },
  { label: 'Zustand', pattern: /\bzustand\b/i },
  { label: 'Vite', pattern: /\bvite\b/i },
  { label: 'Tailwind CSS', pattern: /\btailwind(?:\s*css)?\b/i },
  { label: 'HTML5', pattern: /\bhtml5?\b/i },
  { label: 'CSS3', pattern: /\bcss3?\b/i },
  { label: 'Three.js', pattern: /\bthree\.?js\b/i },
  { label: 'WebGL', pattern: /\bwebgl\b/i },
  { label: 'Flutter', pattern: /\bflutter\b/i },
  { label: 'Blazor', pattern: /\bblazor\b/i },
  { label: 'Electron', pattern: /\belectron\b/i },
  { label: 'Node.js', pattern: /\bnode\.?js\b/i },
  { label: 'Express', pattern: /\bexpress(?:\.js)?\b/i },
  { label: 'Fastify', pattern: /\bfastify\b/i },
  { label: 'Hono', pattern: /\bhono\b/i },
  { label: 'tRPC', pattern: /\btrpc\b/i },
  { label: 'NestJS', pattern: /\bnest\.?js\b/i },
  { label: 'ASP.NET Core', pattern: /\basp\.?net(?:\s*core)?\b/i },
  { label: '.NET', pattern: /(?:^|[\s/,·(|])\.net\b/i },
  { label: 'SignalR', pattern: /\bsignalr\b/i },
  { label: 'Django', pattern: /\bdjango\b/i },
  { label: 'FastAPI', pattern: /\bfastapi\b/i },
  { label: 'Flask', pattern: /\bflask\b/i },
  { label: 'Spring Boot', pattern: /\bspring\s*boot\b/i },
  { label: 'Laravel', pattern: /\blaravel\b/i },
  { label: 'Ruby on Rails', pattern: /\brails\b|ruby on rails/i },
  { label: 'GraphQL', pattern: /\bgraphql\b/i },
  { label: 'gRPC', pattern: /\bgrpc\b/i },
  { label: 'Stripe', pattern: /\bstripe\b/i },
  { label: 'PostgreSQL', pattern: /\bpostgres(?:ql)?\b/i },
  { label: 'MySQL', pattern: /\bmysql\b/i },
  { label: 'MongoDB', pattern: /\bmongodb\b/i },
  { label: 'Redis', pattern: /\bredis\b/i },
  { label: 'SQL Server', pattern: /\bsql\s*server\b|\bmssql\b/i },
  { label: 'SQLite', pattern: /\bsqlite\b/i },
  { label: 'Prisma', pattern: /\bprisma\b/i },
  { label: 'Drizzle', pattern: /\bdrizzle\b/i },
  { label: 'Supabase', pattern: /\bsupabase\b/i },
  { label: 'Firebase', pattern: /\bfirebase\b/i },
  { label: 'Elasticsearch', pattern: /\belasticsearch\b/i },
  { label: 'Kafka', pattern: /\bkafka\b/i },
  { label: 'RabbitMQ', pattern: /\brabbitmq\b/i },
  { label: 'Spark', pattern: /\b(?:apache\s+)?spark\b|\bpyspark\b/i },
  { label: 'Airflow', pattern: /\b(?:apache\s+)?airflow\b/i },
  { label: 'Snowflake', pattern: /\bsnowflake\b/i },
  { label: 'dbt', pattern: /\bdbt\b/i },
  { label: 'WordPress', pattern: /\bwordpress\b/i },
  { label: 'PyTorch', pattern: /\bpytorch\b/i },
  { label: 'TensorFlow', pattern: /\btensorflow\b/i },
  { label: 'Hugging Face', pattern: /\bhugging\s*face\b/i },
  { label: 'Transformers', pattern: /\btransformers\b/i },
  { label: 'NumPy', pattern: /\bnumpy\b/i },
  { label: 'Pandas', pattern: /\bpandas\b/i },
  { label: 'CUDA', pattern: /\bcuda\b/i },
  { label: 'OpenCV', pattern: /\bopencv\b/i },
  { label: 'Scikit-learn', pattern: /\bscikit-?learn\b/i },
  { label: 'LangChain', pattern: /\blangchain\b/i },
  { label: 'Docker', pattern: /\bdocker\b/i },
  { label: 'Kubernetes', pattern: /\bkubernetes\b|\bk8s\b/i },
  { label: 'Terraform', pattern: /\bterraform\b/i },
  { label: 'Ansible', pattern: /\bansible\b/i },
  { label: 'Helm', pattern: /\bhelm\b/i },
  { label: 'Jenkins', pattern: /\bjenkins\b/i },
  { label: 'Prometheus', pattern: /\bprometheus\b/i },
  { label: 'Grafana', pattern: /\bgrafana\b/i },
  { label: 'Git', pattern: /\bgit\b(?!hub|lab)/i },
  { label: 'GitHub Actions', pattern: /\bgithub\s*actions\b/i },
  { label: 'CI/CD', pattern: /\bci\/cd\b/i },
  { label: 'Linux', pattern: /\blinux\b/i },
  { label: 'Nginx', pattern: /\bnginx\b/i },
  { label: 'Cloudflare', pattern: /\bcloudflare\b/i },
  { label: 'Vercel', pattern: /\bvercel\b/i },
  { label: 'AWS', pattern: /\baws\b|amazon web services/i },
  { label: 'Google Cloud', pattern: /\bgcp\b|google cloud/i },
  { label: 'Azure', pattern: /\bazure\b/i },
  { label: 'Playwright', pattern: /\bplaywright\b/i },
  { label: 'Vitest', pattern: /\bvitest\b/i },
  { label: 'Jest', pattern: /\bjest\b/i },
  { label: 'Cypress', pattern: /\bcypress\b/i },
  { label: 'WebAssembly', pattern: /\bwebassembly\b|\bwasm\b/i },
  { label: 'Solidity', pattern: /\bsolidity\b/i },
  { label: 'Unity', pattern: /\bunity\b/i },
  { label: 'Figma', pattern: /\bfigma\b/i },
];

/**
 * Extracts normalized skill labels from raw resume text while stripping URLs and emails
 * so domains like `.net` never trigger false positives.
 */
export function extractSkillsFromText(rawText: string): string[] {
  const sanitized = rawText
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, ' ');

  const seen = new Set<string>();
  const out: string[] = [];
  for (const rule of KNOWN_SKILLS) {
    if (rule.pattern.test(sanitized) && !seen.has(rule.label.toLowerCase())) {
      seen.add(rule.label.toLowerCase());
      out.push(rule.label);
    }
  }
  return out;
}

/**
 * Merges and case-insensitively deduplicates two skill arrays up to `cap` items.
 */
export function dedupeSkillList(
  primary?: string[],
  secondary?: string[],
  cap = 24
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of [primary ?? [], secondary ?? []]) {
    for (const raw of list) {
      const clean = raw.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
      if (out.length >= cap) return out;
    }
  }
  return out;
}
