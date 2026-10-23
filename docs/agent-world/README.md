# Agent World (3D)

Isometric 3D view of Agent Studio. It shows only agents and services returned by `GET /api/ai/agents`. Runtime agents at a known desk are clones of baked workers from the office model. The original worker instances stay hidden, and configured roles stay dormant robots in the standby bay.

Route: `/app/agents` (`AgentStudioPage`). The header tab **Agent World** is the default view; **Agent Canvas** is the 2D graph and is out of scope here.

## What is on screen

| Layer | Source |
| --- | --- |
| Office interior | `frontend/public/models/open-plan-office.glb` |
| Employees | Clones of four baked workers from the office GLB, one per runtime agent at a desk. Procedural robots remain for standby and when a worker node is missing |
| Provider label | Service names from the same API, placed at the server rack |
| Fallback lab | Procedural rooms in `LabScene.jsx` when the GLB cannot load |

A provider or service is not an employee. Only runtime agents from the inventory are placed at desks.

## Data rules

`AgentStudioProvider` loads `fetchAgentInventory()` (`frontend/src/lib/agentService.js`) and stores `agents`, `services`, and `execution`. The scene does not invent status, history, or motion.

- `agent.runtime === 'active'` and a known station id (`router`, `chat`, `image`, `video`) → desk in the office, or a room in the lab.
- `agent.runtime === 'configured'` → standby. Shown as dormant (“Configured · not invoked”).
- Any other runtime agent with no known station → standby, after the configured roles.
- `agent.children` draws walkways in the lab only. The office has no walkways.
- `execution.liveStatus` is the only live-feed signal. The backend currently reports no live status, so the legend reads **No live status feed**. Status is never simulated.

Empty inventory, load error, and WebGL failure each replace the canvas with a readable panel. The agent list and inspector stay mounted.

## Scene choice

`AgentWorld` tries the office first (`officeMode = !officeError`).

1. GLB loads and contains every name in `OFFICE_ANCHORS` → `OfficeScene`.
2. Missing root, missing anchor, parse error, or WebGL error inside the office canvas → `officeError` is set and `LabScene` mounts.
3. WebGL fails at the outer boundary → “3D view unavailable”. **Try again** clears both errors.

The office canvas has its own error boundary. On failure it calls `useGLTF.clear` so a later mount retries the file. While the browser tab is hidden, both canvases set `frameloop="never"`.

Overlay chrome (both scenes):

- Top left: “Isometric office” or “Isometric lab”, plus orbit / pan / zoom hints from the `sm` breakpoint up.
- Top right (lab only): “Office model unavailable” and **Retry**.
- Bottom left: status legend (one chip per state present) and the live-feed dot.
- Bottom right: **Reset view** increments `resetToken`, which snaps the camera back to the fitted isometric frame.

## Office placement

Coordinates are glTF metres, +Y up, taken from `docs/agent-world/model-glb-inventory.json`. Each runtime agent is a clone of one existing worker group, placed on the floor at the verified point. The clone's yaw is `0` so the authored forward (+Z) faces the desk; the baked pose is not edited. Geometry is cloned and the cached GLTF is not mutated. The chair stays, because the seated workers were modeled sitting in it. That chair is removed only when the worker node is missing and the procedural robot (facing `FACE_CAMERA`) is used instead.

| Agent id | Desk node | Worker | Position `[x, y, z]` | Chair kept |
| --- | --- | --- | --- | --- |
| `router` | `192-desk-standing` | `092-worker-presenting` | `[5.4, 0, -1.3]` | none |
| `chat` | `121-desk-bench-two` | `125-worker-seated-typing` | `[-1.7, 0, -1.2]` | `124-task-chair` |
| `image` | `144-desk-bench-two` | `148-worker-seated-typing` | `[1.9, 0, -1.2]` | `147-task-chair` |
| `video` | `194-desk-l-shaped` | `123-worker-seated-typing` | `[6.6, 0, 1.45]` | `195-mesh-chair` |

Standby zone (open floor between the kitchenette and the desk pods):

- Origin `[-2.2, 0, -3.0]`, up to 5 columns, spacing `1.3`, row step `1.1`.
- Title **Standby Bay** when any unplaced runtime agent is present, otherwise **Standby · not invoked**. Compact zoom uses **Standby**.

Server corner: node `100-server-rack` at about `[-3.4, 0, -5.4]`. The label sits at `[-3.4, 2.35, -5.4]` and lists `Providers · {service names}`. Compact zoom uses **Providers**.

Always hidden, by name: `/^\d+-(worker-|ceiling-)/`. Hiding every original worker avoids a second copy of the four employees and leaves the other poses (coffee, phone, carrying a box, the remaining typists) out of the scene — those nodes are not agents. The boardroom ceiling would block the isometric camera.

`OFFICE_ROBOT_SCALE` is `1` (robot fallback only; worker clones stay at the asset scale of 1). Camera fit uses the office bounds, and at least the presenting worker's top `1.86`. Shadows use percentage-closer filtering at 2048², skipped when the canvas is under 640×360. Worker materials are the GLB materials, shared with the cache, and are not recolored. Status is a floor ring and a small lamp; selection adds an accent ring. Neither mark moves the pose. Configured agents are not given a worker, so a typing or presenting pose is never used for “not invoked”.

## Lab fallback

Fixed 3×2 grid. Cell pitch is `ROOM_SIZE (5) + ROOM_GAP (0.7)`. Row 0 is the back row (−z). Floor height `FLOOR_Y` is `0.36`. Scene top used for framing is `2.9`.

| Cell `[col, row]` | Contents |
| --- | --- |
| `[-1, 0]` | `chat` — Chat Hub |
| `[0, 0]` | `router` — Central Command |
| `[1, 0]` | `image` — Creative Studio |
| `[0, 1]` | `video` — Video Studio |
| `[-1, 1]` | Standby bay (only if someone is waiting) |
| `[1, 1]` | Server room — one rack per service |

Walkways are L-shaped and exist only for a real `parent.children` link between two placed rooms. A doorway is cut on each wall the walkway crosses. The desk shifts right and narrows when the back wall has a doorway.

Furniture follows `agent.type`:

| Type | Extra prop |
| --- | --- |
| `router` | Patch rack; plant when the canvas is not compact |
| `image` | Easel |
| `video` | Camera rig |
| `chat` | Lounge seat |
| anything else | Cabinet plus the shared workstation |

Lab robots use scale `1.55`. Bench robots stand on charging pads. Server rack color comes from `PROVIDER_ACCENTS`: AGNES `#5fe0d0`, PUTER `#b58bff`, otherwise `#5fb8ff`.

## Robot

Shared by the lab, the office standby bay, and any office desk whose worker clone is missing. Built from the lab kit (`labKit.js`): rounded-box body and head, capsule arms, shared materials. No idle animation. An unknown or offline agent never looks like it is working. Office employees skip this body and render the baked worker instead; the label, hit target, and `selectAgent(agent.id)` path are the same.

`robotStateOf(agent)`:

| Condition | Kind | Glyph | Lamp | Eyes |
| --- | --- | --- | --- | --- |
| `runtime === 'configured'` | dormant | `–` | `#3b4252` | off |
| `status` `active` or `working` | active | `●` | `#4ade80` | bright (room accent) |
| `status` `idle` | idle | `○` | `#e5c46a` | neutral |
| `status` `offline` or `disconnected` | offline | `×` | `#7a2f3a` | off |
| any other status | unknown | `?` | `#8b95aa` | neutral |

Active arms tilt `0.38` rad; other states tilt `0.08`. Hover lifts the body `0.05`. Selection or hover draws a floor ring in the room accent. The chest plate and ear bolts use the room accent so the robot reads as that agent.

Room accents (`sceneTheme.js`):

| Id | Accent |
| --- | --- |
| `router` | `#5fb8ff` |
| `chat` | `#7aa2ff` |
| `image` | `#b58bff` |
| `video` | `#5fe0d0` |
| unknown id | router accent |
| standby | `#9aa3b5` |

Labels are HTML (`drei` `<Html>`), portaled to the canvas parent so drei does not remount them. Priority:

- Hover, focus, or selection: full name plus status line.
- Otherwise a room robot shows its name; a bench robot shows its type.
- Zoom below `24` (`compact` tier): labels hide. The antenna lamp still shows status. Hover, focus, or selection brings the label back.

Clicking the invisible hit cylinder or the label calls `selectAgent(agent.id)`, which drives the shared inspector. The office hint says “click an agent to inspect”.

## Camera

Orthographic. The canvas camera is driven directly; a second `makeDefault` camera is not added, because that remounts controls and drops the look-at point to the origin.

Default view vectors (also used to face robots and to lay out the lab bay in screen space):

- `VIEW_FORWARD` `[-0.236, -0.931, -0.277]`
- `VIEW_RIGHT` `[0.762, 0, -0.648]`
- `VIEW_UP` `[-0.604, 0.364, -0.709]`
- `FACE_CAMERA` = `atan2(-forward.x, -forward.z)`

`computeFit` projects bounds into that view, pads the frame (extra 26px on top for labels), and places the camera `60` units back along forward. Zoom is clamped to `0.35×`–`12×` the fitted zoom. Polar angle stays between `0.12` and `π/2 - 0.08` so the camera cannot go under the floor or straight overhead. Pan is clamped to the bounds plus 40% padding. Resize refits until the user orbits, pans, or zooms; **Reset view** refits again.

Controls: drag orbit, right-drag pan, scroll zoom-to-cursor, damping `0.12`. Clear color `#070b16`. DPR `[1, 1.5]`. `preserveDrawingBuffer` is on.

## Office asset

**Open Plan Office Floor (Pixel Modern Office)** from [3dassets.dev](https://3dassets.dev/assets/pixel-modern-office-open-plan-floor-49d1ec8d-starter-scene).

| | |
| --- | --- |
| Page | https://3dassets.dev/assets/pixel-modern-office-open-plan-floor-49d1ec8d-starter-scene |
| CDN | https://cdn.3dassets.dev/assets/27958/v1/model.glb |
| License | [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) (attribution not required) |
| Generator (in file) | `3dassets.dev ingest` |
| glTF | 2.0 |
| Size | 738028 bytes |
| SHA-256 | `189da3cf9a72772b63acbcc4dcf6467fef4edbc41f72a0086c579730da8c1c8c` |

Verified against the published asset API (`id` 27958): same byte size, mesh count (380), bounds, and extensions.

| Field | Value |
| --- | --- |
| Scene name | Open Plan Office Floor |
| Root node | `open-plan-floor` |
| Units | glTF metres, +Y up |
| Bounds min / max | `[-9.17, -0.06, -6.15]` / `[9.17, 2.8, 4.05]` |
| Size | `18.34 × 2.86 × 10.2` m |
| Nodes / meshes / materials | 846 / 380 / 8 |
| Top-level items / hierarchy depth | 227 / 2 |
| Animations / skins / cameras / lights | 0 / 0 / 0 / 0 |
| Extensions (used and required) | `KHR_mesh_quantization`, `EXT_texture_webp` |
| Texture | one 100-byte WebP named `pixel`; nearest filtering, repeat wrap |

Materials: charcoal, white, slate, oak, screen (emissive cyan), coral, sage, mustard.

The loader does not use Draco or Meshopt (`useGLTF` is called with both decoders off).

### Categories (name rules in `frontend/scripts/glbCategories.mjs`)

A category is a browsing aid. Whether a node is a person or furniture was confirmed in the dev viewer.

| Category | Count |
| --- | --- |
| floor | 45 |
| prop | 42 |
| it-equipment | 38 |
| wall-or-structure | 30 |
| seating | 27 |
| worker | 15 |
| desk-or-table | 12 |
| plant | 7 |
| ceiling | 6 |
| lighting | 4 |
| animal | 1 |

### Workers

15 separate top-level groups. **0 skins, 0 animation clips**, baked poses, no skeletons. They are not reusable characters. The office scene hides all 15 originals. Four are cloned onto runtime-agent desks: `092-worker-presenting` (router), `125-worker-seated-typing` (chat), `148-worker-seated-typing` (image), `123-worker-seated-typing` (video). If one of those groups is missing, that desk falls back to the procedural robot.

| Node | Pose | Position | Size (m) |
| --- | --- | --- | --- |
| `088-worker-seated-meeting` | seated meeting | `[4.9, 0, -4.95]` | `0.56 × 1.25 × 0.57` |
| `089-worker-seated-meeting` | seated meeting | `[6, 0, -3.05]` | `0.56 × 1.25 × 0.57` |
| `092-worker-presenting` | presenting | `[5.4, 0, -5.1]` | `0.63 × 1.86 × 0.27` |
| `118-worker-standing-coffee` | standing, coffee | `[-6.4, 0, -2.55]` | `0.56 × 1.75 × 0.46` |
| `123-worker-seated-typing` | seated typing | `[-3.1, 0, -1.2]` | `0.56 × 1.25 × 0.57` |
| `125-worker-seated-typing` | seated typing | `[-1.7, 0, -1.2]` | `0.56 × 1.25 × 0.57` |
| `133-worker-seated-typing` | seated typing | `[-3.1, 0, 1.2]` | `0.56 × 1.25 × 0.57` |
| `135-worker-seated-typing` | seated typing | `[-1.7, 0, 1.2]` | `0.56 × 1.25 × 0.57` |
| `146-worker-seated-typing` | seated typing | `[0.5, 0, -1.2]` | `0.56 × 1.25 × 0.57` |
| `148-worker-seated-typing` | seated typing | `[1.9, 0, -1.2]` | `0.56 × 1.25 × 0.57` |
| `156-worker-seated-typing` | seated typing | `[0.5, 0, 1.2]` | `0.56 × 1.25 × 0.57` |
| `158-worker-seated-typing` | seated typing | `[1.9, 0, 1.2]` | `0.56 × 1.25 × 0.57` |
| `187-worker-seated-typing` | seated typing | `[-3.2, 0, 1.8]` | `0.56 × 1.25 × 0.57` |
| `188-worker-on-phone` | on a phone | `[1.4, 0, 1.6]` | `0.60 × 1.75 × 0.43` |
| `208-worker-carrying-box` | carrying a box | `[6.2, 0, 3.4]` | `0.56 × 1.75 × 0.59` |

Visual check in `frontend/dev/glb-viewer.html` (2026-10-09):

- Selecting `092-worker-presenting` shows a standing figure (~0.63 × 1.86 × 0.27 m) with oak/charcoal/white/coral parts.
- Hiding the `worker` category removes those figures and leaves chairs, desks, and monitors in place — they are separate nodes, not fused into furniture.
- Poses still read as typing / presenting / on a call.

Separating a poseable character would need an external edit (for example Blender) of a different source mesh. Do not split this GLB in the app.

## Files

Do not modify the original GLB.

| Path | Role |
| --- | --- |
| `model.glb` | Original asset at the repo root. Leave it unchanged. |
| `frontend/public/models/open-plan-office.glb` | Byte-identical copy served to the browser. |
| `docs/agent-world/model-glb-inventory.json` | Full node inventory (positions, bounds, materials). No binary payloads. |
| `docs/agent-world/README.md` | This note. |
| `frontend/scripts/inspect-glb.mjs` | Read-only inspector. Uses the frontend `three` dependency. |
| `frontend/scripts/glbCategories.mjs` | Name → category rules. |
| `frontend/dev/glb-viewer.html` | Dev-only inspection viewer at `/dev/glb-viewer.html` while Vite is running. Not a production entry. |
| `frontend/src/pages/AgentStudioPage.jsx` | Studio shell. Lazy-loads Agent World. |
| `frontend/src/components/studio/AgentWorld.jsx` | Overlay, errors, office-vs-lab switch. |
| `frontend/src/components/studio/OfficeScene.jsx` | GLB scene, lighting, robots. |
| `frontend/src/components/studio/LabScene.jsx` | Procedural fallback. |
| `frontend/src/components/studio/officeLayout.js` | Desk map, standby, hidden names. |
| `frontend/src/components/studio/labLayout.js` | Grid, walkways, camera basis vectors. |
| `frontend/src/components/studio/sceneShell.jsx` | `IsoCameraRig`, `LabKitProvider`. |
| `frontend/src/components/studio/sceneTheme.js` | Room and provider colors. |
| `frontend/src/components/studio/Robot.jsx` | Procedural robot and labels. |
| `frontend/src/components/studio/robotStatus.js` | Status → color and glyph. |
| `frontend/src/components/studio/Room.jsx` | Lab rooms, furniture, titles. |
| `frontend/src/components/studio/labKit.js` | Shared geometries and materials. |

Stack: `three` ^0.186.1, `@react-three/fiber` ^9.8.1, `@react-three/drei` ^10.7.9. Both scenes and the canvas graph are lazy-loaded so those packages load only when the view opens.

Re-generate the inventory (does not write the GLB):

```bash
npm run inspect:glb --prefix frontend
```

That runs `node scripts/inspect-glb.mjs ../model.glb ../docs/agent-world/model-glb-inventory.json`.
