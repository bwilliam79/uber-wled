import { describe, expect, it } from 'vitest';
import { menuPlacement } from '../../../components/ui/menuPlacement';

const menu = { height: 48, width: 200 };

describe('menuPlacement', () => {
  it('stays below when the scrollport has room, even if the next row is close', () => {
    const placed = menuPlacement(
      { top: 300, bottom: 336, left: 700 },
      menu,
      { top: 80, bottom: 1000, left: 82 }
    );
    expect(placed).toEqual({ up: false, left: false });
  });

  it('flips upward only when the scrollport has room above and none below', () => {
    const placed = menuPlacement(
      { top: 900, bottom: 936, left: 700 },
      menu,
      { top: 80, bottom: 960, left: 82 }
    );
    expect(placed).toEqual({ up: true, left: false });
  });

  it('does not flip upward into the clipped area above the scrollport', () => {
    const placed = menuPlacement(
      { top: 100, bottom: 136, left: 700 },
      menu,
      { top: 80, bottom: 160, left: 82 }
    );
    expect(placed.up).toBe(false);
  });

  it('flips left when neither vertical side of the scrollport fits', () => {
    const placed = menuPlacement(
      { top: 100, bottom: 136, left: 400 },
      menu,
      { top: 80, bottom: 160, left: 82 }
    );
    expect(placed).toEqual({ up: false, left: true });
  });
});
