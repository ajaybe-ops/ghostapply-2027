import type { ParsedResume } from '@ghostapply/shared';

/**
 * Conservative, dependency-free resume extraction.
 *
 * This is the browser/Node twin of `worker/app/ai/resume_parser.py`. It runs
 * when the Python worker is not deployed (for example on a Vercel-only setup)
 * so onboarding still works. It only lifts facts that are literally present in
 * the text — no experience, education or projects are invented. The worker, when
 * reachable, adds an LLM pass and a much richer structure.
 */

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}/g;
const LINK_RE = /https?:\/\/[^\s)>,]+/g;

const COMMON_SKILLS = [
  'python',
  'javascript',
  'typescript',
  'react',
  'next.js',
  'node.js',
  'sql',
  'postgresql',
  'mysql',
  'mongodb',
  'redis',
  'docker',
  'kubernetes',
  'aws',
  'gcp',
  'azure',
  'terraform',
  'linux',
  'git',
  'graphql',
  'rest',
  'fastapi',
  'django',
  'flask',
  'java',
  'spring',
  'kotlin',
  'swift',
  'go',
  'rust',
  'c++',
  'c#',
  '.net',
  'php',
  'ruby',
  'rails',
  'vue',
  'angular',
  'svelte',
  'tailwind',
  'html',
  'css',
  'figma',
  'pandas',
  'numpy',
  'pytorch',
  'tensorflow',
  'scikit-learn',
  'machine learning',
  'deep learning',
  'nlp',
  'llm',
  'langchain',
  'rag',
  'airflow',
  'spark',
  'kafka',
  'dbt',
  'snowflake',
  'bigquery',
  'tableau',
  'power bi',
  'excel',
  'ci/cd',
  'github actions',
  'jenkins',
  'playwright',
  'selenium',
  'pytest',
  'vitest',
  'jest',
  'cypress',
  'agile',
  'scrum',
  'product management',
  'data analysis',
  'data engineering',
  'devops',
];

const SHORT_SKILLS = new Set(['go', 'c#', 'c++', 'r']);

function dedupe(values: string[], limit: number): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const value of values) {
    const key = value.trim();
    if (!key || seen.has(key.toLowerCase())) continue;
    seen.add(key.toLowerCase());
    output.push(key);
    if (output.length >= limit) break;
  }
  return output;
}

export function heuristicParseResume(text: string): ParsedResume {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let name: string | null = null;
  const first = lines[0];
  if (first && !first.includes('@') && first.length <= 80 && !/\d{3}/.test(first)) {
    name = first;
  }

  const emails = text.match(EMAIL_RE) ?? [];
  const phones = (text.match(PHONE_RE) ?? []).filter(
    (phone) => phone.replace(/\D/g, '').length >= 7,
  );
  const links = dedupe(text.match(LINK_RE) ?? [], 6);

  const lowered = text.toLowerCase();
  const skills = COMMON_SKILLS.filter((skill) => lowered.includes(skill))
    .filter((skill) => skill.length > 2 || SHORT_SKILLS.has(skill))
    .sort();

  return {
    name,
    email: emails[0]?.toLowerCase() ?? null,
    phone: phones[0]?.trim() ?? null,
    location: null,
    links,
    summary: null,
    skills: dedupe(skills, 40),
    experience: [],
    education: [],
    projects: [],
  };
}
