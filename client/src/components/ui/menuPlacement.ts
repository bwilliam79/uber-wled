/** Where an open More menu should sit relative to its trigger. */

export interface MenuPlacement {
  up: boolean;
  left: boolean;
}

/**
 * Flip only when the menu would leave the visible scrollport.
 * A following row is not a floor: the open row paints above it.
 * Space above the trigger is measured from the scrollport, not the viewport,
 * so a row near the top does not open into the clipped area over the bar.
 */
export function menuPlacement(
  trigger: { top: number; bottom: number; left: number },
  menu: { height: number; width: number },
  bounds: { top: number; bottom: number; left: number }
): MenuPlacement {
  const gap = 8;
  const spaceBelow = bounds.bottom - trigger.bottom;
  const spaceAbove = trigger.top - bounds.top;
  const needsFlip = spaceBelow < menu.height + gap;
  const up = needsFlip && spaceAbove >= menu.height + gap;
  const spaceLeft = trigger.left - bounds.left;
  const left = needsFlip && !up && spaceLeft >= menu.width + gap;
  return { up, left };
}

/** Nearest ancestor that clips overflow, or the viewport. */
export function visibleScrollBounds(start: HTMLElement): { top: number; bottom: number; left: number; right: number } {
  let node: HTMLElement | null = start.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    const clips = (value: string) => value === 'auto' || value === 'scroll' || value === 'hidden';
    if (clips(style.overflowY) || clips(style.overflowX)) {
      const rect = node.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
    }
    node = node.parentElement;
  }
  return { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
}
