import { useMemo, useRef, useState } from 'react';
import { applyControl, type Controller } from '../api/client';
import type { LiveStatusEntry } from '../api/live';
import { LockGlyph, PowerGlyph } from './glyphs';
import { useToast } from './ui/Toast';
import { useTheme } from '../theme/ThemeProvider';

/** Sun/moon glyphs inline (match the prototype); the app icon set has no sun/moon. */
function SunGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.5 5.5l1.1 1.1M17.4 17.4l1.1 1.1M18.5 5.5l-1.1 1.1M6.6 17.4l-1.1 1.1" />
    </svg>
  );
}

function MoonGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 13a6 6 0 1 1-7-9 5 5 0 0 0 7 9z" />
    </svg>
  );
}

export function MasterBar({
  title,
  subtitle,
  controllers,
  live
}: {
  title: string;
  subtitle?: string;
  controllers: Controller[];
  live: ReadonlyMap<string, LiveStatusEntry>;
}) {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  async function turnAllOff() {
    if (busyRef.current || controllers.length === 0) return;
    busyRef.current = true;
    setBusy(true);
    const targets = controllers
      .filter((c) => {
        const entry = live.get(c.id);
        return !(entry !== undefined && !entry.reachable);
      })
      .map((c) => ({ kind: 'controller' as const, controllerId: c.id }));
    if (targets.length === 0) {
      toast.show({ title: 'All devices are offline, nothing to turn off', variant: 'info' });
      busyRef.current = false;
      setBusy(false);
      return;
    }
    try {
      const { results } = await applyControl(targets, { on: false });
      const failed = results.filter((r) => !r.ok).length;
      if (failed === 0) {
        toast.show({ title: 'Turned everything off', variant: 'success' });
      } else {
        toast.show({
          title: `Could not turn off ${failed} of ${results.length} devices`,
          variant: 'error'
        });
      }
    } catch {
      toast.show({ title: 'Failed to turn off', variant: 'error' });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const onCount = useMemo(
    () => controllers.filter((c) => live.get(c.id)?.state?.on).length,
    [controllers, live]
  );
  // A controller is "offline" once its live entry has arrived and is unreachable
  // (an entry that hasn't loaded yet is unknown, not offline).
  const offlineCount = useMemo(
    () => controllers.filter((c) => { const e = live.get(c.id); return e !== undefined && !e.reachable; }).length,
    [controllers, live]
  );

  // The pill is a plain fleet power read-out ("N on" / "All off"); active sync
  // groups now surface as their own cards on the Devices page, not here.
  const statusText = onCount > 0 ? `${onCount} on` : 'All off';
  const statusActive = onCount > 0;
  // Start expanded once. Leave `open` uncontrolled so a phone collapse
  // survives the next live-status render.
  const fleetStatusSeeded = useRef(false);

  return (
    <header className="master-bar">
      <div className="master-bar-titles">
        <div className="master-bar-title">{title}</div>
        {subtitle && <div className="master-bar-sub">{subtitle}</div>}
      </div>
      <div className="master-bar-spacer" />

      <details
        className="fleet-status"
        ref={(node) => {
          if (node && !fleetStatusSeeded.current) {
            node.open = true;
            fleetStatusSeeded.current = true;
          }
        }}
      >
        <summary className="fleet-status-summary">Fleet status</summary>
        <div className="fleet-status-body">
          <div className="master-bar-status" title={`${onCount} controller(s) on`}>
            <span className={`master-bar-status-dot${statusActive ? ' pulse' : ''}`} />
            <span className="master-bar-status-text">{statusText}</span>
          </div>
          {offlineCount > 0 && (
            <div className="master-bar-offline" title={`${offlineCount} controller(s) offline`}>
              <span className="master-bar-offline-dot" />
              <span>{offlineCount} offline</span>
            </div>
          )}
        </div>
      </details>

      <button
        type="button"
        className="all-off-btn"
        aria-label="Turn all devices off"
        disabled={controllers.length === 0 || busy}
        onClick={() => { void turnAllOff(); }}
      >
        {controllers.length === 0 || busy ? <LockGlyph className="all-off-icon" /> : <PowerGlyph className="all-off-icon" />}
        <span className="all-off-label">All off</span>
      </button>

      <div className="theme-toggle" role="group" aria-label="Theme">
        <button
          type="button"
          className={`theme-toggle-btn${theme === 'light' ? ' active' : ''}`}
          aria-label="Light theme"
          aria-pressed={theme === 'light'}
          onClick={() => setTheme('light')}
        >
          <SunGlyph />
        </button>
        <button
          type="button"
          className={`theme-toggle-btn${theme === 'dark' ? ' active' : ''}`}
          aria-label="Dark theme"
          aria-pressed={theme === 'dark'}
          onClick={() => setTheme('dark')}
        >
          <MoonGlyph />
        </button>
      </div>
    </header>
  );
}
