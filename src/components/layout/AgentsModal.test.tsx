import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '@/App';
import { renderWithProviders } from '@/test/renderWithProviders';

const openAgents = async () => {
  renderWithProviders(<App />);
  await screen.findByLabelText('Map name');
  await userEvent.click(screen.getByRole('button', { name: 'For agents' }));
  return screen.getByRole('dialog', { name: 'For agents' });
};

describe('For agents dialog', () => {
  it('shows a prompt that points at this site', async () => {
    const dialog = await openAgents();
    const prompt = within(dialog).getByLabelText('Prompt') as HTMLTextAreaElement;
    expect(prompt.value).toContain(`${window.location.origin}${window.location.pathname}#mapz=`);
    expect(prompt).toHaveAttribute('readonly');
  });

  it('copies the prompt', async () => {
    const user = userEvent.setup();
    const dialog = await openAgents();
    const writeText = jest.spyOn(navigator.clipboard, 'writeText');
    await user.click(within(dialog).getByRole('button', { name: 'Copy prompt' }));
    expect(writeText).toHaveBeenCalledWith((within(dialog).getByLabelText('Prompt') as HTMLTextAreaElement).value);
    expect(await screen.findByRole('status')).toHaveTextContent('Prompt copied');
  });

  it('closes', async () => {
    const dialog = await openAgents();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'For agents' })).not.toBeInTheDocument();
  });
});
