import { useState } from 'react';
import { Modal } from '@/components/layout/Modal';
import { NeuButton } from '@/components/ui/NeuButton';
import { useImport } from '@/hooks/useImport';

/** Paste or pick a JSON file (authoring format or a saved map) and add it as a new map. */
export function ImportDialog({
  initialText = '',
  initialErrors = [],
  onClose,
}: {
  initialText?: string;
  initialErrors?: string[];
  onClose: () => void;
}) {
  const runImport = useImport();
  const [text, setText] = useState(initialText);
  const [errors, setErrors] = useState<string[]>(initialErrors);

  const submit = () => {
    const res = runImport(text);
    if (res.ok) onClose();
    else setErrors(res.errors);
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setText(await file.text());
    setErrors([]);
  };

  return (
    <Modal label="Import map" onClose={onClose}>
      <div className="flex max-h-full w-full max-w-lg flex-col rounded-[28px] bg-base p-5 shadow-nm-lg">
        <p className="label">Import</p>
        <h2 className="display text-2xl font-extrabold uppercase">Import a map</h2>
        <p className="mt-2 text-sm text-ink2">
          Paste JSON with <code>steps</code> and <code>connections</code>, or a saved map. It’s added as a new map.
        </p>

        <label htmlFor="import-json" className="label mt-4 block">
          Map JSON
        </label>
        <textarea
          id="import-json"
          rows={10}
          value={text}
          spellCheck={false}
          placeholder={'{ "name": "…", "steps": [ … ], "connections": [ … ] }'}
          onChange={(e) => setText(e.target.value)}
          className="scroll-thin mt-2 min-h-0 w-full flex-1 resize-y rounded-2xl bg-transparent px-4 py-3 font-mono text-[13px] leading-relaxed shadow-nm-in-sm outline-none placeholder:text-ink3 focus:shadow-nm-in"
        />

        <label htmlFor="import-file" className="label mt-4 block">
          Or choose a file
        </label>
        <input
          id="import-file"
          type="file"
          accept=".json,application/json"
          onChange={(e) => void pickFile(e.target.files?.[0])}
          className="mt-2 block w-full text-sm text-ink2 file:mr-3 file:rounded-full file:border-0 file:bg-base file:px-4 file:py-2 file:text-sm file:font-semibold file:text-ink file:shadow-nm-sm"
        />

        {errors.length > 0 && (
          <div role="alert" className="scroll-thin mt-4 max-h-40 overflow-y-auto rounded-2xl px-4 py-3 text-sm text-danger shadow-nm-in-sm">
            <p className="font-semibold">Fix {errors.length === 1 ? 'this' : `these ${errors.length} problems`} and try again:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <NeuButton variant="pill" className="px-4 py-2 text-sm" onClick={onClose}>
            Cancel
          </NeuButton>
          <NeuButton variant="primary" className="px-5 py-2 text-sm" onClick={submit} disabled={!text.trim()}>
            Import
          </NeuButton>
        </div>
      </div>
    </Modal>
  );
}
