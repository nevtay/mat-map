import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '@/App';
import { AGENT_PROMPT_PLACEHOLDER } from '@/lib/agentPrompt';
import { renderWithProviders } from '@/test/renderWithProviders';

const openAgents = async (user = userEvent.setup()) => {
  renderWithProviders(<App />);
  await screen.findByLabelText('Map name');
  await user.click(screen.getByRole('button', { name: 'For agents' }));
  const dialog = screen.getByRole('dialog', { name: 'For agents' });
  return { dialog, prompt: within(dialog).getByLabelText('Prompt') as HTMLTextAreaElement };
};

describe('For agents dialog', () => {
  it('shows a prompt that points at this site', async () => {
    const { prompt } = await openAgents();
    expect(prompt.value).toContain(`${window.location.origin}${window.location.pathname}#mapz=`);
  });

  it('opens with the placeholder selected, so pasting replaces it', async () => {
    const user = userEvent.setup();
    const { prompt } = await openAgents(user);
    expect(prompt).toHaveFocus();
    expect(prompt.value.slice(prompt.selectionStart, prompt.selectionEnd)).toBe(AGENT_PROMPT_PLACEHOLDER);

    await user.paste('Knee post closed guard opening, Danaher');
    expect(prompt.value).not.toContain(AGENT_PROMPT_PLACEHOLDER);
    expect(prompt.value.endsWith('## 3. What I want mapped\n\nKnee post closed guard opening, Danaher')).toBe(true);
  });

  it('copies the edited prompt', async () => {
    const user = userEvent.setup();
    const { dialog, prompt } = await openAgents(user);
    await user.paste('Half guard sweeps');
    const writeText = jest.spyOn(navigator.clipboard, 'writeText');
    await user.click(within(dialog).getByRole('button', { name: 'Copy prompt' }));
    expect(writeText).toHaveBeenCalledWith(prompt.value);
    expect(writeText.mock.calls[0][0]).toContain('Half guard sweeps');
    expect(await screen.findByRole('status')).toHaveTextContent('Prompt copied');
  });

  it('resets edits back to the original prompt', async () => {
    const user = userEvent.setup();
    const { dialog, prompt } = await openAgents(user);
    expect(within(dialog).queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
    await user.paste('Something');
    await user.click(within(dialog).getByRole('button', { name: 'Reset' }));
    expect(prompt.value.endsWith(AGENT_PROMPT_PLACEHOLDER)).toBe(true);
    expect(within(dialog).queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
  });

  it('closes', async () => {
    const user = userEvent.setup();
    const { dialog } = await openAgents(user);
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'For agents' })).not.toBeInTheDocument();
  });
});
