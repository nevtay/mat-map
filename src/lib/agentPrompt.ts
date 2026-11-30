import { CATEGORIES } from '@/config/categories';

/** A small, valid example in the authoring format, embedded in the prompt (and tested to import). */
export const AGENT_EXAMPLE = {
  name: 'Closed guard chain',
  steps: [
    { key: 'closed-guard', title: 'Closed guard', category: 'guard', notes: 'Feet locked high. Control sleeve and collar.' },
    { key: 'break-posture', title: 'Break posture', category: 'transition' },
    { key: 'armbar', title: 'Armbar', category: 'sub', notes: 'Angle out first, pinch knees.' },
    { key: 'triangle', title: 'Triangle', category: 'sub' },
  ],
  connections: [
    { from: 'closed-guard', to: 'break-posture', trigger: 'they posture' },
    { from: 'break-posture', to: 'armbar', trigger: 'arm crosses centre' },
    { from: 'break-posture', to: 'triangle', trigger: 'one arm inside' },
    { from: 'armbar', to: 'triangle', trigger: 'they pull the arm out' },
  ],
};

/** Last line of the prompt; the user replaces it with what they want mapped. */
export const AGENT_PROMPT_PLACEHOLDER = '[Describe the game plan, or paste a transcript or notes here.]';

/** The app's address without any hash or query, e.g. https://you.github.io/mat-map/ */
export function appUrlFrom(loc: Pick<Location, 'origin' | 'pathname'>): string {
  return loc.origin + loc.pathname;
}

/** Self-contained instructions a user pastes into their own agent so it can build a map and an import link. */
export function buildAgentPrompt(appUrl: string): string {
  const categories = CATEGORIES.map((c) => (c.id === c.name.toLowerCase() ? c.id : `${c.id} (${c.name})`)).join(', ');
  return `You are helping me build a BJJ game plan in Mat Map, a mind-map app at ${appUrl}

Mat Map has no API. You give me the map as an import link, and opening the link adds it to my maps.

## 1. Write the map as JSON

${JSON.stringify(AGENT_EXAMPLE, null, 2)}

Rules:
- "steps": each needs a unique "key" (your own short id, e.g. "closed-guard") and a "title" (shown on the card).
- "category" is one of: ${categories}. Defaults to position.
- "notes" (optional): details, grips, cues, common mistakes. Keep the useful specifics.
- "links" (optional): a list of URLs (videos, pages) to attach to a step.
- "connections": "from" and "to" are step keys. "to" can be a list of keys. "trigger" is what my partner does that sends me down that branch, e.g. "they posture".
- Don't give x/y coordinates. The app lays the map out automatically.
- A step can't connect to itself, and each from → to pair may appear only once. Loops are fine.
- JSON Schema: ${appUrl}map.schema.json

## 2. Turn it into a link

If you can run code, build the link with Python and give me the result:

import base64, json, zlib
m = { ... }  # the map
c = zlib.compressobj(9, zlib.DEFLATED, -15)
data = c.compress(json.dumps(m).encode()) + c.flush()
print("${appUrl}#mapz=" + base64.urlsafe_b64encode(data).decode().rstrip("="))

If you can't run code, don't try to encode it by hand. Give me the JSON in a code block instead, and I'll paste it into Your maps → Import map.

## 3. What I want mapped

${AGENT_PROMPT_PLACEHOLDER}`;
}
