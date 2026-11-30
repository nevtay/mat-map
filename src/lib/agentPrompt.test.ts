import { CATEGORIES } from '@/config/categories';
import { AGENT_EXAMPLE, appUrlFrom, buildAgentPrompt } from './agentPrompt';
import { parseImport } from './importMap';

const url = 'https://example.github.io/mat-map/';

describe('buildAgentPrompt', () => {
  const prompt = buildAgentPrompt(url);

  it('embeds an example that imports cleanly', () => {
    const json = prompt.slice(prompt.indexOf('{'), prompt.indexOf('\n}\n') + 2);
    expect(JSON.parse(json)).toEqual(AGENT_EXAMPLE);
    const res = parseImport(json);
    expect(res.ok && res.warnings).toEqual([]);
  });

  it('points links and the schema at this site', () => {
    expect(prompt).toContain(`print("${url}#mapz="`);
    expect(prompt).toContain(`${url}map.schema.json`);
  });

  it('lists every step type', () => {
    for (const c of CATEGORIES) expect(prompt).toContain(c.id);
  });

  it('ends with a placeholder for the user', () => {
    expect(prompt.trim().endsWith('[Describe the game plan, or paste a transcript or notes here.]')).toBe(true);
  });
});

describe('appUrlFrom', () => {
  it('drops the hash and query', () => {
    expect(appUrlFrom(new URL('https://x.dev/mat-map/?src=a#map=b'))).toBe('https://x.dev/mat-map/');
  });
});
