import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeAiAndLocalPatches,
  parseCVText,
  reconstructPdfPageText,
  type PdfToken,
} from '../src/lib/cvParser';

test('Senior Full-Stack resume: wrapped dates do not duplicate milestones and bullets attach to projects', () => {
  const seniorResume = `
Maya Lin
Staff Full-Stack Engineer
San Francisco, CA | maya@mayalin.dev | https://mayalin.dev
https://github.com/mayalin-eng | https://linkedin.com/in/mayalin-eng

Professional Summary
Architecting distributed TypeScript and ASP.NET Core web platforms with real-time telemetry and Stripe billing.

Work History
Senior Software Engineer
Stripe | Jan 2022 - Present
- Led checkout orchestration services across Node.js, PostgreSQL, and Redis clusters.
- Cut p99 latency by 42% using edge caching on Cloudflare.

Software Engineer @ Vercel | May 2019 - Dec 2021
- Built Next.js deployment pipelines and real-time build logs.

Personal Projects
LedgerFlow | https://ledgerflow.example.com
- Real-time invoice reconciliation with Stripe webhooks and PostgreSQL.
- Built with TypeScript, React, and Tailwind CSS.

Skills & Technologies
TypeScript, React, Next.js, Node.js, PostgreSQL, Redis, Cloudflare, Stripe, Docker
`;

  const result = parseCVText(seniorResume);

  assert.equal(result.patch.name, 'Maya Lin');
  assert.equal(result.patch.username, 'mayalin-eng');
  assert.equal(result.patch.email, 'maya@mayalin.dev');
  assert.equal(result.patch.location, 'San Francisco, CA');
  assert.equal(result.patch.portfolio, 'https://mayalin.dev/');

  // Wrapped date on line 2 ("Stripe | Jan 2022 - Present") must produce 1 milestone, not 2
  assert.equal(result.patch.journey?.length, 2);
  assert.equal(result.patch.journey?.[0].title, 'Senior Software Engineer');
  assert.equal(result.patch.journey?.[0].organization, 'Stripe');
  assert.equal(result.patch.journey?.[0].period, 'Jan 2022 - Present');
  assert.match(result.patch.journey?.[0].detail ?? '', /checkout orchestration/i);

  // Bullets under LedgerFlow must attach as description, never become phantom projects
  assert.equal(result.patch.projects?.length, 1);
  assert.equal(result.patch.projects?.[0].name, 'LedgerFlow');
  assert.equal(result.patch.projects?.[0].demoUrl, 'https://ledgerflow.example.com/');
  assert.match(result.patch.projects?.[0].description ?? '', /invoice reconciliation/i);
});

test('AI / ML Research resume: detects ML stack, excludes arxiv/springer from portfolio, parses 2-line education', () => {
  const mlResume = `
Arjun Mehta
Machine Learning Researcher
Zurich, Switzerland | arjun@ml-lab.org
https://github.com/arjun-ml | https://arxiv.org/abs/2401.12345 | https://link.springer.com/article/10.1007/demo

Executive Summary
Researching multimodal vision transformers, quantization, and GPU inference kernels for low-latency edge deployment.

Education
M.Sc. in Machine Learning
ETH Zurich | 2021 - 2023

Core Competencies
Python, PyTorch, Hugging Face, Transformers, CUDA, NumPy, Pandas, FastAPI, Docker
`;

  const result = parseCVText(mlResume);

  assert.equal(result.patch.name, 'Arjun Mehta');
  assert.equal(result.patch.portfolio, undefined);
  assert.ok(result.patch.skills?.includes('PyTorch'));
  assert.ok(result.patch.skills?.includes('Hugging Face'));
  assert.ok(result.patch.skills?.includes('Transformers'));
  assert.ok(result.patch.skills?.includes('CUDA'));

  assert.equal(result.patch.journey?.length, 1);
  assert.equal(result.patch.journey?.[0].title, 'M.Sc. in Machine Learning');
  assert.equal(result.patch.journey?.[0].organization, 'ETH Zurich');
  assert.equal(result.patch.journey?.[0].period, '2021 - 2023');
});

test('Junior / New Grad resume: case-sensitive Go, React Native vs React, Remote location, Markdown project link', () => {
  const juniorResume = `
Alex Rivera
Junior Backend & Mobile Developer
Remote | alex.rivera@devmail.io | https://github.com/alexrivera-dev

Objective
Eager to go build reliable APIs and cross-platform mobile apps for developer tools.

Skills & Tools
Go, Rust, Python, React Native, Docker, PostgreSQL

Open Source Projects
[PulseCLI](https://github.com/alexrivera-dev/pulsecli)
- Terminal telemetry monitor written in Go and Docker.
`;

  const result = parseCVText(juniorResume);

  assert.equal(result.patch.location, 'Remote');
  assert.ok(result.patch.skills?.includes('Go'));
  assert.ok(result.patch.skills?.includes('React Native'));
  // Ensure "React Native" did not also emit a duplicate "React" when React itself is absent
  assert.equal(result.patch.skills?.includes('React'), false);

  assert.equal(result.patch.projects?.length, 1);
  assert.equal(result.patch.projects?.[0].name, 'PulseCLI');
  assert.equal(result.patch.projects?.[0].url, 'https://github.com/alexrivera-dev/pulsecli');
});

test('Two-column PDF reconstruction preserves full-width header before left and right columns', () => {
  const pageWidth = 600;
  const tokens: PdfToken[] = [
    // Full-width top header (y = 760, 740)
    { x: 40, y: 760, w: 120, str: 'Elena Rostova' },
    { x: 40, y: 740, w: 180, str: 'Systems Engineer' },
    // Left column (x ~ 40..200)
    { x: 40, y: 690, w: 70, str: 'Skills' },
    { x: 40, y: 672, w: 110, str: 'Rust, C++, Linux' },
    { x: 40, y: 650, w: 70, str: 'Education' },
    { x: 40, y: 632, w: 130, str: 'B.Sc. Computer Science' },
    { x: 40, y: 614, w: 120, str: 'TU Munich | 2020' },
    { x: 40, y: 596, w: 90, str: 'Berlin, DE' },
    // Right column (x ~ 330..520)
    { x: 330, y: 690, w: 90, str: 'Experience' },
    { x: 330, y: 672, w: 150, str: 'Kernel Engineer @ SUSE' },
    { x: 330, y: 654, w: 110, str: '2021 - Present' },
    { x: 330, y: 636, w: 170, str: '- Built eBPF telemetry.' },
    { x: 330, y: 618, w: 80, str: 'Projects' },
    { x: 330, y: 600, w: 120, str: 'TraceBPF' },
  ];

  const text = reconstructPdfPageText(tokens, pageWidth);
  const idxHeader = text.indexOf('Elena Rostova');
  const idxLeft = text.indexOf('Rust, C++, Linux');
  const idxRight = text.indexOf('Kernel Engineer @ SUSE');

  assert.ok(idxHeader !== -1 && idxLeft !== -1 && idxRight !== -1);
  assert.ok(idxHeader < idxLeft, 'Top header should precede left column');
  assert.ok(idxLeft < idxRight, 'Left column should precede right column');
});

test('mergeAiAndLocalPatches preserves deterministic local links/email and deduplicates skills', () => {
  const local = parseCVText(`
Samira Khan
samira@domain.org | https://github.com/samirakhan
Skills: TypeScript, React, PostgreSQL
`);

  const merged = mergeAiAndLocalPatches(local, {
    patch: {
      name: 'Samira Khan',
      skills: ['typescript', 'Docker', 'PostgreSQL', 'GraphQL'],
    },
    extractedSummary: ['name', '4 skills'],
  });

  assert.equal(merged.source, 'ai');
  assert.equal(merged.patch.email, 'samira@domain.org');
  assert.equal(merged.patch.username, 'samirakhan');
  assert.deepEqual(merged.patch.skills, [
    'typescript',
    'Docker',
    'PostgreSQL',
    'GraphQL',
    'React',
  ]);
});
