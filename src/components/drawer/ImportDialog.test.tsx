import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '@/App';
import { SAVE_DEBOUNCE_MS } from '@/config/constants';
import { toBase64Url } from '@/lib/importLink';
import { MemoryAdapter, renderWithProviders } from '@/test/renderWithProviders';

const map = {
  name: 'Half guard plan',
  steps: [
    { key: 'hg', title: 'Half guard', category: 'guard' },
    { key: 'ks', title: 'Knee shield', category: 'Guard' },
    { key: 'sweep', title: 'Old school sweep', category: 'sweep' },
  ],
  connections: [
    { from: 'hg', to: 'ks', trigger: 'they flatten me' },
    { from: 'hg', to: 'sweep', trigger: 'they post the far hand' },
  ],
};

const renderApp = async (adapter = new MemoryAdapter()) => {
  const utils = renderWithProviders(<App />, { adapter });
  await screen.findByLabelText('Map name');
  return utils;
};

const openImport = async () => {
  await renderApp();
  await userEvent.click(screen.getByRole('button', { name: 'Your maps' }));
  await userEvent.click(screen.getByRole('button', { name: 'Import map' }));
  return screen.getByRole('dialog', { name: 'Import map' });
};

afterEach(() => window.history.replaceState(null, '', '/'));

describe('Import map dialog', () => {
  it('imports pasted authoring JSON as a new, opened map', async () => {
    const dialog = await openImport();
    fireEvent.change(within(dialog).getByLabelText('Map JSON'), { target: { value: JSON.stringify(map) } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Import' }));

    expect(screen.queryByRole('dialog', { name: 'Import map' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Map name')).toHaveValue('Half guard plan');
    expect(screen.getByRole('button', { name: 'Knee shield' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Imported “Half guard plan”');
  });

  it('reads a chosen .json file', async () => {
    const dialog = await openImport();
    const file = new File([JSON.stringify(map)], 'plan.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: async () => JSON.stringify(map) });
    await userEvent.upload(within(dialog).getByLabelText('Or choose a file'), file);
    await waitFor(() => expect(within(dialog).getByLabelText('Map JSON')).toHaveValue(JSON.stringify(map)));
  });

  it('lists every problem and keeps the dialog open', async () => {
    const dialog = await openImport();
    const bad = { ...map, connections: [{ from: 'hg', to: 'armbarr' }], steps: [...map.steps, { key: 'x', title: 'X', category: 'choke' }] };
    fireEvent.change(within(dialog).getByLabelText('Map JSON'), { target: { value: JSON.stringify(bad) } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Import' }));

    const alert = within(dialog).getByRole('alert');
    expect(alert).toHaveTextContent('Fix these 2 problems');
    expect(alert).toHaveTextContent('connections[0].to: "armbarr" is not a step key.');
    expect(alert).toHaveTextContent('steps[3].category: "choke" is not a step type.');
    expect(screen.getByLabelText('Map name')).toHaveValue('Closed guard chain (example)');
  });
});

describe('Import links', () => {
  it('imports and saves the map in a #map= link, then clears the address bar', async () => {
    jest.useFakeTimers();
    window.history.replaceState(null, '', `/mat-map/#map=${toBase64Url(JSON.stringify(map))}`);
    const { adapter } = await renderApp();

    expect(await screen.findByRole('button', { name: 'Old school sweep' })).toBeInTheDocument();
    expect(screen.getByLabelText('Map name')).toHaveValue('Half guard plan');
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/mat-map/');

    await act(async () => {
      jest.advanceTimersByTime(SAVE_DEBOUNCE_MS + 50);
    });
    const saved = [...(adapter as MemoryAdapter).saved.values()].find((m) => m.name === 'Half guard plan');
    expect(saved?.nodes).toHaveLength(3);
    expect(saved?.edges.map((e) => e.label)).toEqual(['they flatten me', 'they post the far hand']);
    jest.useRealTimers();
  });

  it('opens the dialog with the errors when the linked map is invalid', async () => {
    window.history.replaceState(null, '', `/#map=${toBase64Url(JSON.stringify({ steps: [{ key: 'a' }] }))}`);
    await renderApp();
    const dialog = await screen.findByRole('dialog', { name: 'Import map' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('steps[0].title: required.');
    expect(within(dialog).getByLabelText('Map JSON')).toHaveValue('{"steps":[{"key":"a"}]}');
  });
});
