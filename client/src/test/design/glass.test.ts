import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const moduleUrl = import.meta.url;
const tokens = readFileSync(new URL('../../design/tokens.css', moduleUrl), 'utf-8');
const glass = readFileSync(new URL('../../design/glass.css', moduleUrl), 'utf-8');
const ui = readFileSync(new URL('../../components/ui/ui.css', moduleUrl), 'utf-8');
const devices = readFileSync(new URL('../../sections/devices/devices.css', moduleUrl), 'utf-8');

function cssBlocks(source: string): string[] {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').split('}');
}

function lightTokenBlock(source: string): string {
  const lightStart = source.search(/^\[data-theme="light"\]/m);
  return source.slice(lightStart);
}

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

  it('keeps the dark glass ink and tint on the dark theme', () => {
    const lightStart = tokens.search(/^\[data-theme="light"\]/m);
    const darkBlock = tokens.slice(0, lightStart);
    expect(darkBlock).toContain('--glass-tint: rgba(11, 15, 20, 0.80);');
    expect(darkBlock).toContain('--glass-muted: #B4B9C2;');
    expect(darkBlock).toContain('--glass-menu: #0B0F14;');
  });
});

describe('light glass tokens', () => {
  it('defines the light glass material under [data-theme="light"]', () => {
    const light = lightTokenBlock(tokens);
    expect(light.startsWith('[data-theme="light"]')).toBe(true);
    for (const line of [
      '--glass-base: #FFFFFF;',
      '--glass-tint: rgba(255, 255, 255, 0.84);',
      '--glass-tint-control: rgba(255, 255, 255, 0.62);',
      '--glass-blur: blur(24px);',
      '--glass-blur-control: blur(18px);',
      '--glass-saturate: saturate(170%);',
      '--glass-ink: #14171C;',
      '--glass-muted: #4B5260;',
      '--glass-green-text: #166534;',
      '--glass-green-fill: #22C55E;',
      '--glass-green-strong: #15803D;',
      '--glass-on-green: #052E16;',
      '--glass-fault: #DC2626;',
      '--glass-fault-text: #B42318;',
      '--glass-warning-text: #854D0E;',
      '--glass-focus: 0 0 0 2px #FFFFFF, 0 0 0 4px #0B3B22;',
      '--glass-fallback: #F7F8FA;'
    ]) {
      expect(light).toContain(line);
    }
    expect(light).not.toContain('#B4B9C2');
    expect(light).not.toContain('rgba(11, 15, 20, 0.80)');
  });
});

describe('liquid glass structure is shared', () => {
  it('frosts the same outer panels in both themes', () => {
    const blocks = cssBlocks(glass);
    const outer = blocks.find((block) =>
      /backdrop-filter\s*:/.test(block)
      && !/backdrop-filter\s*:\s*none/.test(block)
      && block.includes('.sidebar')
      && block.includes('.device-card')
      && block.includes('.settings-nav')
      && block.includes('.settings-pane')
      && block.includes('.empty-state')
    );
    expect(outer).toBeTruthy();
    expect(outer).not.toContain(':root:not([data-theme="light"])');
    expect(outer).toContain('background: var(--glass-tint)');
    expect(outer).toContain('backdrop-filter: var(--glass-blur) var(--glass-saturate)');
  });

  it('paints a light wallpaper from the same bokeh asset', () => {
    const blocks = cssBlocks(glass);
    const wall = blocks.find((block) =>
      block.includes('[data-theme="light"] .app-shell::before') && block.includes('bg-wled-bokeh')
    );
    expect(wall).toBeTruthy();
    expect(wall).toContain('filter: invert(1) saturate(170%)');
    expect(wall).toContain('opacity: 0.62');
    expect(wall).not.toContain('backdrop-filter');
  });

  it('falls back to an opaque light surface when transparency is reduced', () => {
    expect(glass).toContain('[data-theme="light"] .device-card');
    expect(glass).toContain('background: #F7F8FA');
    expect(glass).toContain('background: #F3F4F6');
    expect(glass).toContain('background: rgba(255, 255, 255, 0.94)');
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
    const blocks = cssBlocks(glass);
    const rule = blocks.find((block) => block.includes('.ui-btn-primary:disabled'));
    expect(rule).toBeTruthy();
    expect(rule).not.toContain(':root:not([data-theme="light"])');
    expect(rule).toContain('background: var(--glass-tint)');
    expect(rule).toContain('color: var(--glass-muted)');
    expect(rule).toContain('cursor: not-allowed');
    expect(rule).toContain('opacity: 1');
  });

  it('keeps the More menu opaque and above the rows', () => {
    const blocks = cssBlocks(glass);
    const rule = blocks.find((block) =>
      block.includes('.ui-more-menu')
      && /backdrop-filter\s*:\s*none/.test(block)
      && block.includes('z-index: 40')
    );
    expect(rule).toBeTruthy();
    expect(rule).not.toContain(':root:not([data-theme="light"])');
    expect(rule).toMatch(/backdrop-filter\s*:\s*none/);
    expect(rule).toMatch(/-webkit-backdrop-filter\s*:\s*none/);
    expect(rule).toContain('background: var(--glass-menu)');
    expect(rule).not.toContain('var(--glass-tint)');
    expect(rule).not.toMatch(/blur\(/);
    expect(rule).toContain('isolation: isolate');
    expect(rule).not.toMatch(/position\s*:/);
    const lightStart = tokens.search(/^\[data-theme="light"\]/m);
    expect(tokens.slice(0, lightStart)).toContain('--glass-menu: #0B0F14;');
    expect(lightTokenBlock(tokens)).toContain('--glass-menu: #F7F8FA;');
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

describe('unified compact cards', () => {
  it('drops the dark desktop viewport stretch', () => {
    expect(glass).not.toContain('minmax(280px, 1fr)');
    expect(glass).not.toContain('min-height: 280px');
    expect(glass).not.toContain('100svh');
    expect(glass).not.toContain('grid-auto-rows');
    expect(glass).not.toContain('justify-content: space-between');
    expect(glass).not.toContain('padding: 28px');
    expect(glass).not.toContain('height: 64px');
    expect(glass).not.toContain('font-size: 20px');
  });

  it('shares compact card metrics with no theme gate', () => {
    const blocks = cssBlocks(glass);
    const card = blocks.find((block) =>
      /\.device-card \{/.test(block) && block.includes('justify-content: flex-start')
    );
    expect(card).toBeTruthy();
    expect(card).not.toContain(':root:not([data-theme="light"])');
    expect(card).toContain('gap: 14px');
    expect(card).toContain('border-radius: 15px');

    const pad = blocks.find((block) => block.includes('.ui-card') && block.includes('padding: 18px'));
    expect(pad).toBeTruthy();
    expect(pad).not.toContain(':root:not([data-theme="light"])');
    expect(pad).toContain('.device-card');

    const name = blocks.find((block) =>
      block.includes('.device-card-name') && block.includes('font-size: 15px') && block.includes('line-height: 20px')
    );
    expect(name).toBeTruthy();
    expect(name).not.toContain(':root:not([data-theme="light"])');

    const bri = blocks.find((block) =>
      block.includes('.device-card-bri') && block.includes('font-size: 11px') && block.includes('width: 34px')
    );
    expect(bri).toBeTruthy();
    expect(bri).not.toContain(':root:not([data-theme="light"])');

    const grid = blocks.find((block) => block.includes('.devices-grid') && block.includes('gap: 18px'));
    expect(grid).toBeTruthy();
    expect(grid).not.toContain(':root:not([data-theme="light"])');

    const open = blocks.find((block) =>
      block.includes('.device-card-open')
      && block.includes('height: 36px')
      && block.includes('padding: 0 16px')
      && block.includes('border-radius: 999px')
    );
    expect(open).toBeTruthy();
    expect(open).not.toContain(':root:not([data-theme="light"])');

    const details = blocks.find((block) =>
      block.includes('.device-card-details') && block.includes('min-height: 36px')
    );
    expect(details).toBeTruthy();
    expect(details).not.toContain(':root:not([data-theme="light"])');

    const detailsTouch = blocks.find((block) =>
      block.includes('max-width: 899px') && block.includes('.device-card-details') && block.includes('min-height: 44px')
    );
    expect(detailsTouch).toBeTruthy();
  });

  it('darkens Control on press while a light card is hovered', () => {
    const blocks = cssBlocks(glass);
    const pressed = blocks.find((block) =>
      block.includes('[data-theme="light"] .device-card:hover .device-card-open:active')
      && block.includes('filter: brightness(0.94)')
      && block.includes('transform: scale(0.97)')
    );
    expect(pressed).toBeTruthy();
    const hover = blocks.find((block) =>
      block.includes('[data-theme="light"] .device-card:hover .device-card-open')
      && block.includes('filter: brightness(1.06)')
      && !block.includes(':active')
    );
    expect(hover).toBeTruthy();
  });

  it('uses a 34px diode tray and caps card diodes at 12px', () => {
    const tray = cssBlocks(devices).find((block) =>
      block.includes('.device-card-strip-well') && block.includes('height: 34px')
    );
    expect(tray).toBeTruthy();
    expect(tray).toContain('border-radius: 9px');
    const phone = devices.lastIndexOf('height: 26px');
    const desk = devices.indexOf('height: 34px');
    expect(phone).toBeGreaterThan(desk);

    const cap = cssBlocks(glass).find((block) =>
      block.includes('.device-card .ui-live-diode')
      && block.includes('max-width: 12px')
      && block.includes('max-height: 12px')
    );
    expect(cap).toBeTruthy();
    expect(cap).not.toContain(':root:not([data-theme="light"])');
  });
});
