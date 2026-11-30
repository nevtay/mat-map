# Creating Mat Map maps from an agent

Mat Map is a BJJ mind-map app at **https://nevtay.github.io/mat-map/**. It has no server: maps live in the user's browser. To give a user a map, write it as JSON in the format below, turn it into an **import link**, and send them the link. Opening it adds the map to their library and shows it.

## 1. Write the map

```json
{
  "name": "Closed guard chain",
  "steps": [
    { "key": "closed-guard", "title": "Closed guard", "category": "guard", "notes": "Feet locked high. Control sleeve + collar." },
    { "key": "break-posture", "title": "Break posture", "category": "transition" },
    { "key": "armbar", "title": "Armbar", "category": "submission", "links": ["https://youtu.be/example"] },
    { "key": "triangle", "title": "Triangle", "category": "submission" }
  ],
  "connections": [
    { "from": "closed-guard", "to": "break-posture", "trigger": "they posture" },
    { "from": "break-posture", "to": "armbar", "trigger": "arm crosses centre" },
    { "from": "break-posture", "to": "triangle", "trigger": "one arm inside" }
  ]
}
```

| Field | Required | Notes |
| --- | --- | --- |
| `name` | no | Defaults to "Imported map". |
| `steps[].key` | yes | Your own id, unique in the map. Connections use it. |
| `steps[].title` | yes | Text on the card. |
| `steps[].category` | no | One of `position`, `guard`, `pass` (Guard pass), `sweep`, `sub` (Submission), `escape`, `takedown`, `transition`. The id or the name works, in any case. Defaults to `position`. |
| `steps[].notes` | no | Free text. |
| `steps[].links` | no | URLs to attach (videos, images, PDFs, pages). |
| `steps[].x`, `y` | no | Leave them out. The app lays steps out left to right by depth. |
| `connections[].from` | yes | A step key. |
| `connections[].to` | yes | A step key, or a list of keys. |
| `connections[].trigger` | no | What the partner does that sends you down this branch. |

A step can't connect to itself, and each from → to pair may appear once. Cycles are fine (e.g. armbar → triangle → armbar).

JSON Schema: https://nevtay.github.io/mat-map/map.schema.json. A full example is in [`example-map.json`](example-map.json).

## 2. Turn it into a link

Use any one of these:

**Plain (simplest):** `https://nevtay.github.io/mat-map/#map=` + the map JSON as base64url. Standard base64 also works.

```python
import base64, json
link = "https://nevtay.github.io/mat-map/#map=" + base64.urlsafe_b64encode(json.dumps(m).encode()).decode().rstrip("=")
```

```js
const link = 'https://nevtay.github.io/mat-map/#map=' + Buffer.from(JSON.stringify(m)).toString('base64url');
```

**Compressed (for big maps, about 2–3× shorter):** `#mapz=` + base64url of raw-deflate (no zlib header).

```python
import base64, json, zlib
c = zlib.compressobj(9, zlib.DEFLATED, -15)
data = c.compress(json.dumps(m).encode()) + c.flush()
link = "https://nevtay.github.io/mat-map/#mapz=" + base64.urlsafe_b64encode(data).decode().rstrip("=")
```

**Hosted file:** `https://nevtay.github.io/mat-map/?src=<url-encoded URL of the JSON>`. The host must allow cross-origin requests. GitHub raw files and gists do.

**From this repo:** `npm run import-link -- map.json [--compress] [--base http://localhost:5173/mat-map/]`.

## 3. Hand over the link

Give the user the link. When they open it, the map is added as a new map and saved in their browser, and the link is removed from the address bar. If the map is invalid, the Import dialog opens and lists each problem, e.g. `connections[0].to: "armbarr" is not a step key.`

Users can also paste the JSON straight into **Your maps → Import map**. That dialog accepts this format, a saved map, or a whole `matmap.maps.v1` localStorage dump.
