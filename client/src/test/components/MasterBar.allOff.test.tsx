import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { applyControl, type Controller } from '../../api/client';
import type { LiveStatusEntry } from '../../api/live';
import { MasterBar } from '../../components/MasterBar';
import { ToastProvider } from '../../components/ui/Toast';
import { ThemeProvider } from '../../theme/ThemeProvider';

vi.mock('../../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/client')>();
  return { ...actual, applyControl: vi.fn() };
});

const controllers: Controller[] = [
  { id: 'c1', name: 'Controller A', host: '192.0.2.10', source: 'manual', stale: false, pinnedAssetPattern: null },
  { id: 'c2', name: 'Controller B', host: '198.51.100.20', source: 'manual', stale: false, pinnedAssetPattern: null }
];

function live(): Map<string, LiveStatusEntry> {
  return new Map();
}

function renderBar(list: Controller[] = controllers, entries: Map<string, LiveStatusEntry> = live()) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <MasterBar title="Devices" subtitle="controllers on the network" controllers={list} live={entries} />
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('MasterBar All off', () => {
  beforeEach(() => {
    vi.mocked(applyControl).mockReset();
    vi.mocked(applyControl).mockResolvedValue({ results: [] });
  });

  it('exposes All off as the accessible name, including when the label is icon-only', () => {
    renderBar();
    const button = screen.getByRole('button', { name: 'All off' });
    expect(button.getAttribute('aria-label')).toBe('All off');
    expect(button.querySelector('.all-off-label')?.textContent).toBe('All off');
  });

  it('calls applyControl for every controller with on false', async () => {
    vi.mocked(applyControl).mockResolvedValue({
      results: [
        { controllerId: 'c1', wledSegId: null, ok: true },
        { controllerId: 'c2', wledSegId: null, ok: true }
      ]
    });
    renderBar();
    fireEvent.click(screen.getByRole('button', { name: 'All off' }));
    expect(applyControl).toHaveBeenCalledWith(
      [
        { kind: 'controller', controllerId: 'c1' },
        { kind: 'controller', controllerId: 'c2' }
      ],
      { on: false }
    );
    expect(await screen.findByText('Turned everything off')).toBeTruthy();
  });

  it('toasts the failed count when some results are not ok', async () => {
    vi.mocked(applyControl).mockResolvedValue({
      results: [
        { controllerId: 'c1', wledSegId: null, ok: true },
        { controllerId: 'c2', wledSegId: null, ok: false, error: 'timeout' }
      ]
    });
    renderBar();
    fireEvent.click(screen.getByRole('button', { name: 'All off' }));
    expect(await screen.findByText('Could not turn off 1 of 2 devices')).toBeTruthy();
  });

  it('is disabled when there are no controllers', () => {
    renderBar([]);
    expect((screen.getByRole('button', { name: 'All off' }) as HTMLButtonElement).disabled).toBe(true);
    expect(applyControl).not.toHaveBeenCalled();
  });

  it('skips controllers already known to be offline', async () => {
    vi.mocked(applyControl).mockResolvedValue({
      results: [{ controllerId: 'c1', wledSegId: null, ok: true }]
    });
    const entries = new Map<string, LiveStatusEntry>([
      ['c2', { reachable: false }]
    ]);
    renderBar(controllers, entries);
    fireEvent.click(screen.getByRole('button', { name: 'All off' }));
    expect(applyControl).toHaveBeenCalledWith(
      [{ kind: 'controller', controllerId: 'c1' }],
      { on: false }
    );
    expect(await screen.findByText('Turned everything off')).toBeTruthy();
  });

  it('says nothing was turned off when every controller is already offline', async () => {
    const entries = new Map<string, LiveStatusEntry>([
      ['c1', { reachable: false }],
      ['c2', { reachable: false }]
    ]);
    renderBar(controllers, entries);
    fireEvent.click(screen.getByRole('button', { name: 'All off' }));
    expect(applyControl).not.toHaveBeenCalled();
    expect(await screen.findByText('All devices are offline, nothing to turn off')).toBeTruthy();
    expect(screen.queryByText('Turned everything off')).toBeNull();
  });

  it('toasts when the request throws', async () => {
    vi.mocked(applyControl).mockRejectedValue(new Error('network down'));
    renderBar();
    fireEvent.click(screen.getByRole('button', { name: 'All off' }));
    expect(await screen.findByText('Failed to turn off')).toBeTruthy();
  });

  it('sends one request when clicked again while the first is in flight', async () => {
    let resolveRequest: (value: { results: [] }) => void = () => {};
    vi.mocked(applyControl).mockImplementation(
      () => new Promise((resolve) => { resolveRequest = resolve; })
    );
    renderBar();
    const button = screen.getByRole('button', { name: 'All off' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(applyControl).toHaveBeenCalledTimes(1);
    resolveRequest({ results: [] });
    expect(await screen.findByText('Turned everything off')).toBeTruthy();
  });
});
