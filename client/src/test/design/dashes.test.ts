import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'test' ? [] : files(path);
    return path.endsWith('.ts') || path.endsWith('.tsx') ? [path] : [];
  });
}

/** Drop block comments and line comments, keeping http:// intact. */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('user-visible copy', () => {
  it('does not use an em dash in client source strings', () => {
    const root = join(process.cwd(), 'src');
    const hits: string[] = [];
    for (const path of files(root)) {
      const stripped = stripComments(readFileSync(path, 'utf8'));
      stripped.split('\n').forEach((line, index) => {
        if (line.includes('\u2014')) hits.push(`${path}:${index + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
