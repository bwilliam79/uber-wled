import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  deleteController, importSchedules, rebootController, type Controller
} from '../../api/client';
import type { LiveStatusEntry } from '../../api/live';
import { useLiveWsPixels } from '../../api/liveWsPixels';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { LiveOutputStrip } from '../../components/ui/LiveOutputStrip';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { swatchesForEntry } from '../../lib/liveOutputSwatches';
import { humanizeUptime, signalBars } from './format';
import './devices.css';

export interface InfoTabProps {
  controller: Controller;
  live: LiveStatusEntry | undefined;
  onRemoved: () => void;
}

export function InfoTab({ controller, live, onRemoved }: InfoTabProps) {
  const info = live?.info;
  // Prefer the live device-reported name over the frozen (often mDNS)
  // stored name — same reasoning as DeviceCard/DeviceDetail/Home.
  const displayName = info?.name || controller.name;
  const litHosts = useMemo(
    () => (live?.reachable && live.state?.on ? [controller.host] : []),
    [live?.reachable, live?.state?.on, controller.host]
  );
  const livePixelsByHost = useLiveWsPixels(litHosts);
  const livePixels = livePixelsByHost.get(controller.host);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [showPeek, setShowPeek] = useState(false);
  const [confirmReboot, setConfirmReboot] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);

  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const version = !info
    ? 'Unknown'
    : info.vid === undefined
      ? info.ver
      : `${info.ver} (build ${info.vid})`;
  const facts: [string, string][] = [
    ['IP address', info?.ip ?? controller.host],
    ['MAC', info?.mac ?? 'Unknown'],
    ['Version', version],
    ['Architecture', info?.arch ?? 'Unknown'],
    ['Uptime', info?.uptime !== undefined ? humanizeUptime(info.uptime) : 'Unknown'],
    ['WiFi signal', info?.wifi
      ? `${info.wifi.signal}% (${signalBars(info.wifi.signal)}/4 bars), channel ${info.wifi.channel}`
      : 'Unknown'],
    ['BSSID', info?.wifi?.bssid ?? 'Unknown'],
    ['FPS', info?.leds.fps !== undefined ? String(info.leds.fps) : 'Unknown'],
    ['Free heap', info?.freeheap !== undefined ? `${Math.round(info.freeheap / 1024)} KiB` : 'Unknown'],
    ['Filesystem', info?.fs ? `${info.fs.u} / ${info.fs.t} KiB` : 'Unknown'],
    ['LEDs', info ? `${info.leds.count}${info.leds.rgbw ? ' RGBW' : ''}` : 'Unknown'],
    ['Usermods', info?.u && Object.keys(info.u).length > 0 ? Object.keys(info.u).join(', ') : 'none']
  ];

  async function handleReboot() {
    setBusy(true);
    try {
      await rebootController(controller.id);
      setConfirmReboot(false);
      toast.show({
        title: 'Rebooting',
        description: `${displayName} is restarting. It drops offline for a few seconds.`,
        variant: 'info'
      });
    } catch {
      toast.show({ title: 'Reboot failed', variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setBusy(true);
    try {
      await deleteController(controller.id);
      await queryClient.invalidateQueries({ queryKey: ['controllers'] });
      onRemoved();
    } finally {
      setBusy(false);
    }
  }

  async function handleImportSchedules() {
    setImporting(true);
    try {
      const res = await importSchedules(controller.id, false);
      toast.show({
        title: 'Schedules imported',
        description: `Imported ${res.imported.length}, skipped ${res.skipped.length}.`,
        variant: 'success'
      });
    } catch {
      toast.show({ title: 'Schedule import failed', variant: 'error' });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="info-tab">
      {live !== undefined && !live.reachable && <Chip variant="danger">Offline</Chip>}
      <Card>
        <h3>Live output</h3>
        <p className="info-live-hint">Updates in real time from the control plane's live feed.</p>
        <LiveOutputStrip swatches={swatchesForEntry(live, livePixels)} />
        <div className="info-live-native">
          {showPeek ? (
            <iframe
              className="info-liveview"
              src={`http://${controller.host}/liveview`}
              title={`Live output of ${displayName}`}
            />
          ) : (
            // Opt-in: embeds the device's own native /liveview page. (The
            // strip above gets its real-time colors from the same live-view
            // WebSocket this native page uses internally — /json/live, an
            // unrelated HTTP polling endpoint, returns 501 on this firmware,
            // but that's not what either live view actually relies on.)
            <Button variant="secondary" onClick={() => setShowPeek(true)}>
              Open native live view
            </Button>
          )}
        </div>
      </Card>
      <Card>
        <h3>Device facts</h3>
        <dl className="facts-grid">
          {facts.filter(([label]) => ['IP address', 'Version', 'Architecture', 'LEDs'].includes(label)).map(([label, value]) => (
            <div className="fact" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          className="device-card-details"
          aria-expanded={diagnosticsOpen}
          onClick={() => setDiagnosticsOpen((open) => !open)}
        >
          Diagnostics
        </button>
        {diagnosticsOpen && (
          <dl className="facts-grid">
            {facts.filter(([label]) => !['IP address', 'Version', 'Architecture', 'LEDs'].includes(label)).map(([label, value]) => (
              <div className="fact" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
      <Card>
        <h3>Actions</h3>
        <div className="info-actions-row">
          <a href={`http://${controller.host}`} target="_blank" rel="noreferrer">Open native UI</a>
          <Button variant="secondary" onClick={handleImportSchedules} disabled={importing}>
            {importing ? 'Importing…' : 'Import schedules'}
          </Button>
        </div>
        <div className="info-danger">
          <Button variant="danger" onClick={() => setConfirmReboot(true)}>Reboot</Button>
          <Button variant="danger" onClick={() => setConfirmRemove(true)}>Remove controller</Button>
        </div>
      </Card>
      <Modal open={confirmReboot} onClose={() => setConfirmReboot(false)} title="Reboot device"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmReboot(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleReboot} disabled={busy}>Confirm reboot</Button>
          </>
        }>
        <p>Reboot “{displayName}”? Lights turn off until it restarts (a few seconds).</p>
      </Modal>
      <Modal open={confirmRemove} onClose={() => setConfirmRemove(false)} title="Remove controller"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRemove(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleRemove} disabled={busy}>Remove</Button>
          </>
        }>
        <p>
          Remove “{displayName}” from uber-wled? The device itself is not changed; groups,
          strips, and schedules that reference it will stop matching.
        </p>
      </Modal>
    </div>
  );
}
