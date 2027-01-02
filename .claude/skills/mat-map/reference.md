# Outline format

`build.mjs` rejects unknown fields, so typos don't get lost.

```json
{
  "name": "Closed guard basics",
  "source": {
    "url": "https://www.youtube.com/watch?v=VIDEO_ID",
    "title": "Video title"
  },
  "steps": [
    {
      "id": "closed-guard",
      "title": "Closed guard",
      "type": "guard",
      "notes": "Feet locked high on the back.\nControl a sleeve and the collar.",
      "at": "0:22"
    },
    { "id": "hip-bump", "title": "Hip bump sweep", "type": "sweep" },
    { "id": "mount", "title": "Mount", "type": "position" }
  ],
  "connections": [
    { "from": "closed-guard", "to": "hip-bump", "when": "they posture up" },
    { "from": "hip-bump", "to": "mount" }
  ]
}
```

| Field                | Required | Notes                                                            |
| -------------------- | -------- | ---------------------------------------------------------------- |
| `name`               | yes      | Map name, up to 120 characters                                   |
| `source`             | no       | The video the steps come from. Needed if any step uses `at`      |
| `steps[].id`         | yes      | Short, unique, readable. The app replaces it on import           |
| `steps[].title`      | yes      | Aim for under 25 characters so it fits the card                  |
| `steps[].type`       | yes      | See below                                                        |
| `steps[].notes`      | no       | Plain text, `\n` for new lines. Markdown is not rendered         |
| `steps[].at`         | no       | `"12:34"`, `"1:02:03"` or seconds. Adds a link to that moment    |
| `steps[].links`      | no       | More links: `[{ "url": "https://…", "name": "…" }]`              |
| `connections[].from` | yes      | A step id                                                        |
| `connections[].to`   | yes      | One step id. For several destinations, add a connection for each |
| `connections[].when` | no       | The partner's reaction, under about 40 characters                |

Two steps can be connected only once in each direction. Combine the reactions if there are two ("they post or base out"). Loops back to an earlier step are fine.

Timed links work for YouTube and Vimeo. Other sites get the plain link, with the time in its name.

## Step types

The list lives in `src/config/categories.ts`.

| `type`       | Use for                                                           |
| ------------ | ----------------------------------------------------------------- |
| `position`   | Somewhere you hold: mount, side control, back, standing           |
| `guard`      | Any guard you play or face: closed, half, De La Riva              |
| `pass`       | Getting past the guard                                            |
| `sweep`      | Bottom to top                                                     |
| `sub`        | Submissions                                                       |
| `escape`     | Getting out of a bad position or submission                       |
| `takedown`   | Standing to the ground                                            |
| `transition` | Everything in between: grip breaks, posture breaks, moving across |
