import { useMemo, useRef } from 'react';
import { NeuButton } from '@/components/ui/NeuButton';
import { appUrlFrom, buildAgentPrompt } from '@/lib/agentPrompt';
import { useToast } from '@/state/ToastContext';
import { Modal } from './Modal';

/** Explains how an AI agent can build maps, with a ready-to-copy prompt pointing at this site. */
export function AgentsModal({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const prompt = useMemo(() => buildAgentPrompt(appUrlFrom(window.location)), []);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      toast('Prompt copied');
    } catch {
      promptRef.current?.select();
      toast('Press Ctrl+C (⌘C) to copy');
    }
  };

  return (
    <Modal label="For agents" onClose={onClose}>
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-[28px] bg-base p-5 shadow-nm-lg">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label">For agents</p>
            <h2 className="display text-2xl font-extrabold uppercase">Build maps with AI</h2>
          </div>
          <NeuButton className="h-9 w-9 shrink-0 rounded-xl" onClick={onClose} aria-label="Close">
            ✕
          </NeuButton>
        </div>

        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink2">
          <li>Copy the prompt below into Claude or another AI assistant.</li>
          <li>Replace the last line with your game plan, notes or a video transcript.</li>
          <li>
            It replies with a link. Open it and the map is added to <strong className="text-ink">Your maps</strong>. If it gives you JSON
            instead, paste it into <strong className="text-ink">Your maps → Import map</strong>.
          </li>
        </ol>

        <label htmlFor="agent-prompt" className="label mt-4 block">
          Prompt
        </label>
        <textarea
          id="agent-prompt"
          ref={promptRef}
          readOnly
          rows={12}
          value={prompt}
          onFocus={(e) => e.currentTarget.select()}
          className="scroll-thin mt-2 min-h-0 w-full flex-1 resize-none rounded-2xl bg-transparent px-4 py-3 font-mono text-[12px] leading-relaxed text-ink2 shadow-nm-in-sm outline-none focus:shadow-nm-in"
        />

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-ink3">Works best with an assistant that can run code, so it can build the link.</p>
          <NeuButton variant="primary" className="px-5 py-2 text-sm" onClick={() => void copy()}>
            Copy prompt
          </NeuButton>
        </div>
      </div>
    </Modal>
  );
}
