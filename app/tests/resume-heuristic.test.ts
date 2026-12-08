import { describe, expect, it } from 'vitest';
import { heuristicParseResume } from '@/lib/resume-heuristic';

const SAMPLE = [
  'Ada Lovelace',
  'ada@example.com',
  '+44 20 7946 0958',
  'https://github.com/ada',
  'Skills: Python, TypeScript, React, PostgreSQL, Docker, Kubernetes',
  'Experience',
  'Analyst at Analytical Engines, 1843 - 1852',
].join('\n');

describe('heuristicParseResume', () => {
  it('lifts contact facts that are present in the text', () => {
    const parsed = heuristicParseResume(SAMPLE);
    expect(parsed.name).toBe('Ada Lovelace');
    expect(parsed.email).toBe('ada@example.com');
    expect(parsed.phone).toContain('7946');
    expect(parsed.links).toEqual(['https://github.com/ada']);
  });

  it('detects skills case-insensitively and keeps them sorted', () => {
    const parsed = heuristicParseResume(SAMPLE);
    expect(parsed.skills).toEqual(expect.arrayContaining(['python', 'typescript', 'react']));
    expect(parsed.skills).toEqual([...parsed.skills].sort());
  });

  it('never invents experience, education or projects', () => {
    const parsed = heuristicParseResume(SAMPLE);
    expect(parsed.experience).toEqual([]);
    expect(parsed.education).toEqual([]);
    expect(parsed.projects).toEqual([]);
    expect(parsed.summary).toBeNull();
  });

  it('does not treat a line with digits as the candidate name', () => {
    const parsed = heuristicParseResume('2024 Resume\nada@example.com');
    expect(parsed.name).toBeNull();
  });

  it('returns empty collections for unreadable text', () => {
    const parsed = heuristicParseResume('   ');
    expect(parsed.name).toBeNull();
    expect(parsed.email).toBeNull();
    expect(parsed.skills).toEqual([]);
  });
});
