import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const moduleUrl = import.meta.url;
const tokens = readFileSync(new URL('../../design/tokens.css', moduleUrl), 'utf-8');
const glass = readFileSync(new URL('../../design/glass.css', moduleUrl), 'utf-8');

describe('liquid glass tokens (dark only)', () => {
  it.each([
    ['--glass-tint', 'rgba(11, 15, 20, 0.80)'],
    ['--glass-tint-control', 'rgba(11, 15, 20, 0.45)'],
    ['--glass-blur', 'blur(24px)'],
    ['--glass-saturate', 'saturate(150%)'],
    ['--glass-muted', '#B4B9C2'],
    ['--glass-ink', '#F4F4F5'],
    ['--glass-on-green', '#052E16'],
    ['--glass-focus', '0 0 0 2px #0B0F14, 0 0 0 4px #FFFFFF']
  ])('defines %s: %s', (name, value) => {
    expect(tokens).toContain(`${name}: ${value};`);
  });

  it('keeps the 0.80 panel tint and the raised muted ink', () => {
    expect(tokens).toContain('--glass-tint: rgba(11, 15, 20, 0.80);');
    expect(tokens).toContain('--glass-muted: #B4B9C2;');
  });

  it('does not put glass tokens on the light theme', () => {
    const lightStart = tokens.search(/^\[data-theme="light"\]/m);
    expect(lightStart).toBeGreaterThan(0);
    const lightBlock = tokens.slice(lightStart);
    expect(lightBlock).not.toContain('--glass-tint');
    expect(lightBlock).not.toContain('bg-wled-bokeh');
    expect(lightBlock).not.toContain('#B4B9C2');
  });
});

describe('liquid glass rules stay off the light theme', () => {
  it('scopes backdrop blur and the wallpaper away from [data-theme="light"]', () => {
    const withoutComments = glass.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = withoutComments.split('}');
    const touched = blocks.filter((block) => /backdrop-filter|bg-wled-bokeh/.test(block));
    expect(touched.length).toBeGreaterThan(0);
    for (const block of touched) {
      expect(block).toContain(':root:not([data-theme="light"])');
    }
  });
});
