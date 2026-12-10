import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const moduleUrl = import.meta.url;
const tokens = readFileSync(new URL('../../design/tokens.css', moduleUrl), 'utf-8');
const glass = readFileSync(new URL('../../design/glass.css', moduleUrl), 'utf-8');
const ui = readFileSync(new URL('../../components/ui/ui.css', moduleUrl), 'utf-8');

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

  it('gives every outer glass panel a stacking context without setting position', () => {
    const withoutComments = glass.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = withoutComments.split('}');
    const outer = blocks.find((block) =>
      /backdrop-filter\s*:/.test(block)
      && !/backdrop-filter\s*:\s*none/.test(block)
      && block.includes('.sidebar')
      && block.includes('.bottom-nav')
      && block.includes('.ui-more-menu')
    );
    expect(outer).toBeTruthy();
    expect(outer).toContain('isolation: isolate');
    expect(outer).not.toMatch(/position\s*:/);
  });

  it('does not set position relative on the phone dock or the More menu', () => {
    const withoutComments = glass.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = withoutComments.split('}');
    const relative = blocks.filter((block) => /position:\s*relative/.test(block));
    expect(relative.length).toBeGreaterThan(0);
    for (const block of relative) {
      expect(block).not.toContain('.bottom-nav');
      expect(block).not.toContain('.ui-more-menu');
    }
  });

  it('does not stack backdrop blur on nested panels or each schedule row', () => {
    const withoutComments = glass.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = withoutComments.split('}');
    const blurring = blocks.filter((block) =>
      /backdrop-filter\s*:/.test(block) && !/backdrop-filter\s*:\s*none/.test(block)
    );
    expect(blurring.length).toBeGreaterThan(0);
    for (const block of blurring) {
      expect(block).not.toContain('.schedule-row');
    }
    const nestedFlat = blocks.find((block) =>
      /backdrop-filter\s*:\s*none/.test(block)
      && block.includes('.info-tab .result-panel')
      && block.includes('.info-tab .empty-state')
      && block.includes('.settings-pane .empty-state')
      && block.includes('.schedule-list .empty-state')
    );
    expect(nestedFlat).toBeTruthy();
    const rowFlat = blocks.find((block) =>
      block.includes('.schedule-list .schedule-row') && /backdrop-filter\s*:\s*none/.test(block)
    );
    expect(rowFlat).toBeTruthy();
  });

  it('paints a disabled primary as muted glass, not a dim green fill', () => {
    const withoutComments = glass.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = withoutComments.split('}');
    const rule = blocks.find((block) => block.includes('.ui-btn-primary:disabled'));
    expect(rule).toBeTruthy();
    expect(rule).toContain(':root:not([data-theme="light"])');
    expect(rule).toContain('background: var(--glass-tint)');
    expect(rule).toContain('color: var(--glass-muted)');
    expect(rule).toContain('cursor: not-allowed');
    expect(rule).toContain('opacity: 1');
  });

  it('keeps the More menu opaque at the panel tint and above the rows', () => {
    const withoutComments = glass.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = withoutComments.split('}');
    const rule = blocks.find((block) =>
      block.includes('.ui-more-menu')
      && /backdrop-filter\s*:\s*none/.test(block)
      && block.includes('z-index: 40')
    );
    expect(rule).toBeTruthy();
    expect(rule).toContain(':root:not([data-theme="light"])');
    expect(rule).toMatch(/backdrop-filter\s*:\s*none/);
    expect(rule).toMatch(/-webkit-backdrop-filter\s*:\s*none/);
    expect(rule).toMatch(/background:\s*#0B0F14/);
    expect(rule).not.toMatch(/rgba\(/);
    expect(rule).not.toContain('var(--glass-tint)');
    expect(rule).not.toMatch(/blur\(/);
    expect(rule).toContain('isolation: isolate');
    expect(rule).not.toMatch(/position\s*:/);
  });

  it('lets diode dots shrink to the tray instead of clipping at 14px', () => {
    const diode = ui.slice(ui.indexOf('.ui-live-strip-diode .ui-live-diode'));
    const rule = diode.slice(0, diode.indexOf('}'));
    expect(rule).toContain('max-width: 14px');
    expect(rule).toContain('min-width: 0');
    expect(rule).toContain('flex: 1 1 0');
    expect(rule).not.toContain('flex: 0 0 14px');
    expect(rule).not.toContain('min-width: 14px');
  });
});
