import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { DeviceCard } from '../../sections/devices/DeviceCard';
import { renderDevices, stubFetchRoutes } from './helpers';
import { CONTROLLERS, FIRMWARE_OK, LIVE_INFO, LIVE_STATE, liveEntry } from './fixtures';

afterEach(() => vi.unstubAllGlobals());

const NO_UPDATE = { ...FIRMWARE_OK, updateAvailable: false };

describe('DeviceCard', () => {
  // Updated on purpose for 2.23.0: host · px and FPS stay on the card face.
  // Details still opens. The Devices strip uses round diodes, so a segment
  // that is on before a live-pixel frame arrives draws dark diodes.
  it('shows name, mono host·px, online status, fps, power switch and the live strip', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    renderDevices(<DeviceCard controller={CONTROLLERS[0]} live={liveEntry()}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByText('Cabinet Lights')).toBeTruthy();
    expect(screen.getByText('Online')).toBeTruthy();
    expect(screen.getByText('203.0.113.86 · 48 px')).toBeTruthy();
    expect(screen.getByText('42 FPS')).toBeTruthy();
    const details = screen.getByRole('button', { name: 'Details' });
    expect(details.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('true');
    const detailsBody = document.querySelector('.device-card-details-body');
    expect(detailsBody).toBeTruthy();
    expect(detailsBody?.textContent).toContain('16.0.0');
    expect(detailsBody?.textContent).not.toContain('203.0.113.86');
    expect(detailsBody?.textContent).not.toMatch(/px|FPS/);
    const powerSwitch = screen.getByRole('switch', { name: 'Power for Cabinet Lights' });
    expect(powerSwitch.getAttribute('aria-checked')).toBe('true');
    const strip = screen.getByRole('img', { name: 'Live output' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(strip.className).toContain('ui-live-strip-diode');
    expect(strip.children).toHaveLength(2);
    const dot = strip.querySelector('.ui-live-diode') as HTMLElement;
    expect(dot.style.backgroundColor).toBe('rgb(42, 46, 52)');
  });

  it('uses round diodes on the tray in light glass too', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    renderDevices(<DeviceCard controller={CONTROLLERS[0]} live={liveEntry()}
      onControl={vi.fn()} onOpen={vi.fn()} />, undefined, 'light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(screen.getByRole('img', { name: 'Live output' }).className).toContain('ui-live-strip-diode');
  });

  it('shows Firmware unknown in Details when the version has not arrived', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    renderDevices(<DeviceCard controller={CONTROLLERS[0]} live={undefined}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(document.querySelector('.device-card-details-body')?.textContent).toBe('Firmware unknown');
  });

  it('keeps the brightness percent at full ink when the device is off', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    renderDevices(<DeviceCard controller={CONTROLLERS[0]}
      live={liveEntry({ state: { ...LIVE_STATE, on: false, bri: 255 } })}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    const pct = screen.getByText('100%');
    expect(pct.className).not.toMatch(/dim/);
    expect(pct.getAttribute('style') ?? '').not.toMatch(/opacity/i);
    expect(document.querySelector('.device-card-sun')?.className).toContain('is-dimmed');
    expect(document.querySelector('.device-card-slider')?.className).toContain('is-dimmed');
  });

  it('shows a Live badge (with source in the tooltip) when driven by realtime data', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    renderDevices(<DeviceCard controller={CONTROLLERS[0]}
      live={liveEntry({ info: { ...LIVE_INFO, live: true, lip: '203.0.113.50' } })}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    const badge = screen.getByText('Live');
    expect(badge).toBeTruthy();
    expect(badge.getAttribute('title')).toMatch(/203\.0\.113\.50/);
  });

  it('shows the update chip from the firmware query', async () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': FIRMWARE_OK });
    renderDevices(<DeviceCard controller={CONTROLLERS[0]} live={liveEntry()}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    expect(await screen.findByText('Update')).toBeTruthy();
  });

  it('an unreachable live entry renders Offline and hides the power chip', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    renderDevices(<DeviceCard controller={CONTROLLERS[0]}
      live={{ reachable: false }} onControl={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByText('Offline')).toBeTruthy();
    expect(screen.queryByText('On')).toBeNull();
    expect(screen.queryByText('Off')).toBeNull();
    expect(screen.getByTestId('live-swatch-c:unreachable').className).toContain('ui-live-swatch-unreachable');
  });

  it('a stale controller without live data shows the Stale chip and a pending swatch', () => {
    stubFetchRoutes({ 'GET /api/controllers/c2/firmware': NO_UPDATE });
    renderDevices(<DeviceCard controller={CONTROLLERS[1]} live={undefined}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByText('Stale')).toBeTruthy();
    expect(screen.getByTestId('live-swatch-c:pending').className).toContain('ui-live-swatch-pending');
  });

  it('the Control button reports the controller id', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    const onControl = vi.fn();
    renderDevices(<DeviceCard controller={CONTROLLERS[0]} live={liveEntry()}
      onControl={onControl} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Control Cabinet Lights' }));
    expect(onControl).toHaveBeenCalledWith('c1');
  });

  it('the name opens the detail page', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    const onOpen = vi.fn();
    renderDevices(<DeviceCard controller={CONTROLLERS[0]} live={liveEntry()}
      onControl={vi.fn()} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Cabinet Lights' }));
    expect(onOpen).toHaveBeenCalledWith('c1');
  });

  it('prefers the live device-reported name over the stored (often mDNS-derived) controller name', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    const mdnsNamedController = { ...CONTROLLERS[0], name: 'cabinet-lights' };
    renderDevices(<DeviceCard controller={mdnsNamedController}
      live={liveEntry({ info: { name: 'Cabinet Lights', ver: '16.0.0', leds: { count: 48, rgbw: true, cct: 0, seglc: [1, 1] } } })}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByText('Cabinet Lights')).toBeTruthy();
    expect(screen.queryByText('cabinet-lights')).toBeNull();
  });

  it('falls back to the stored controller name when there is no live info yet', () => {
    stubFetchRoutes({ 'GET /api/controllers/c1/firmware': NO_UPDATE });
    const mdnsNamedController = { ...CONTROLLERS[0], name: 'cabinet-lights' };
    renderDevices(<DeviceCard controller={mdnsNamedController} live={undefined}
      onControl={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByText('cabinet-lights')).toBeTruthy();
  });
});
