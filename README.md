# CRUCIBLE CATOPTRIC

> **"Master the Light. Control the Heat."**

## Overview

**Crucible Catoptric** is a 2D sci-fi industrial light-reflection and thermal-balance puzzle game built exclusively as a **frontend-only browser application** using **HTML5**, **CSS3**, **Vanilla JavaScript**, and the **HTML5 Canvas API**. Set inside an abandoned futuristic solar smelting hall (*Sector 07 // Solar Smelting Array*), you manipulate optical mirrors, crystal beam splitters, mechanical switches, and blast gates while avoiding molten cooling slag hazards to restore equilibrium to the central Crucible Core.

No backend server, database, or external runtime framework is required—the entire simulation, Web Audio synthesizer, particle engine, and `localStorage` persistence run directly in the browser.

---

## Game Objectives

- Route active sunbeams from solar emitters onto every **Solar Receiver** orb simultaneously until array energy reaches **100%**.
- Avoid letting an active sunbeam linger on glowing **Cooling Slag Crusts** (thermal contact over `0.55s` triggers a thermal surge costing 1 life; losing all lives causes System Failure).
- Complete all **5 foundry sectors** with minimal moves, fast clear times, and intact lives to earn up to **3 Stars** per level (**15 Stars** total) and restore the **Crucible Core**.

---

## Gameplay & Catoptric Mechanics

- **Parabolic Mirrors (`45°` Steps)**: Mirrors have a reflective front dish and an armored back housing. Beams hitting the front surface reflect according to the law of reflection (`r = d - 2(d · n)n`); beams hitting the armored back are absorbed cleanly.
- **Crystal Beam Splitters**: Half-silvered prismatic mirrors that both reflect a beam by `90°` (or `45°` geometry) and transmit a second beam straight through to power parallel branches.
- **Actuator-Locked & Deployable Mirrors**: Some mirror mounts cannot be rotated directly and are driven by linked foundry switches or deployed from floor sockets when switched online.
- **Gear-Coupled Mirrors**: Rotating a master gear-coupled mirror automatically rotates its linked partner mirror(s) in the same or coupled step direction.
- **Mechanical & Timed Switches**: Toggle switches control locked mirrors, deployable mirrors, blast gates, and switch-vented slag grates. **Timed switches** display a countdown ring and automatically revert when expired.
- **Cooling Slag Hazards**: Includes **Static**, **Switch-Vented**, **Timed-Cycle** (with pre-heating warning), and **Rail-Moving** molten slag crusts, alongside non-lethal moving industrial pistons that block beams.

---

## Technologies Used

- **HTML5** (semantic landmarks, ARIA live regions, inline SVG favicon)
- **CSS3** (custom properties, responsive CSS Grid/Flexbox, reduced-motion media support)
- **Vanilla JavaScript (ES6+)** (classic `<script defer>` modules compatible with both `file://` and `http://`)
- **HTML5 Canvas 2D API** (DPR-scaled rendering, offscreen floor caching, additive particle glow)
- **Web Audio API** (procedural SFX and ambient synthesizer drone)
- **Browser `localStorage` API** (client-side campaign & preference persistence)

**Architecture Note:** Crucible Catoptric is strictly **frontend-only** and does **not** use or require any backend server, REST/GraphQL API, or database.

---

## Project Folder Structure

```text
Crucible Catoptric/
├── index.html                  # App shell, screens, HUD, and modal dialogs
├── style.css                   # Industrial foundry theme, HUD, modals, responsive & a11y CSS
├── script.js                   # Application bootstrap entry point
├── js/
│   ├── constants.js            # Logical dimensions, game states, palette constants
│   ├── math.js                 # Angle helpers, ray intersections, drawRoundedRect fallback
│   ├── storage.js              # localStorage persistence, validation & record tracking
│   ├── audio.js                # Procedural Web Audio synthesizer & music drone
│   ├── particles.js            # Embers, glitter stars, impact sparks & shockwave rings
│   ├── beam.js                 # Multi-bounce & splitter ray-tracer with loop deduplication
│   ├── player.js               # Player state and star/score efficiency calculator
│   ├── levels.js               # 5 hand-crafted sector puzzle definitions
│   ├── ui.js                   # Screen/modal transitions, HUD telemetry & focus sync
│   ├── game.js                 # Main loop, input controller, floor cache & canvas rendering
│   └── entities/
│       ├── mirror.js           # Parabolic, splitter, switch-locked, and gear-coupled mirrors
│       ├── switch.js           # Mechanical & timed actuator switches
│       ├── receiver.js         # Solar collector orbs with charge rings
│       └── slag.js             # Static, moving, timed, and switch-vented slag hazards
├── tests/
│   ├── test.html               # Browser test runner UI
│   ├── test-suite.js           # Zero-dependency assertion & runner harness
│   ├── math.test.js            # Math & analytic ray-intersection tests
│   ├── entities.test.js        # Mirror, Switch, Receiver, and SlagHazard tests
│   ├── beam.test.js            # Reflection, splitting, gate, and deduplication tests
│   ├── levels-solver.test.js   # End-to-end solver tests for all 5 campaign levels
│   └── storage-score.test.js   # Storage sanitization and star/score tests
└── README.md                   # Project documentation
```

---

## Features

- **5 Hand-Crafted Puzzle Sectors** escalating from basic reflection to gear-coupled multi-branch reactor networks.
- **Analytic Multi-Bounce & Splitter Ray-Tracer** with directional energy chevrons, traveling photon motes, and loop-protection deduplication.
- **Zero-Asset Procedural Audio** via the Web Audio API (rotations, switch relays, optical chimes, slag alarms, and ambient synth drone).
- **Interactive HUD & Accessibility**: Par move/time targets, selected-object telemetry chip, on-demand hint button (`H`), quick mute (`M`), touch/pointer footer controls, Optical Alignment Guides toggle, and Reduced Motion mode (`prefers-reduced-motion` aware).
- **Hover Inspection Tooltips** for receivers, blast gates, and slag hazard timers.
- **Automated Browser Test Suite** (`tests/test.html`) verifying ray geometry, entities, solver paths for all 5 levels, and `localStorage` sanitization.
- **Local Progress Persistence** storing unlocked sectors, best scores, best clear times, star ratings, and preferences in `localStorage`.

---

## Controls

### Mouse & Touch
- **Left Click Mirror**: Rotate mirror `+45°`
- **Right Click Mirror**: Rotate mirror `-45°`
- **Left Click Switch**: Toggle mechanical or timed switch
- **Footer Quick-Action Buttons**: `◀ PREV`, `↺ −45°`, `↻ +45° / ACTIVATE`, `NEXT ▶` for single-click or touch play

### Keyboard
- **Arrow Keys / WASD**: Navigate selectable mirrors/switches spatially (or menu buttons)
- **TAB / Shift + TAB**: Cycle through interactive objects sequentially
- **SPACE / E / ENTER**: Rotate selected mirror `+45°` or toggle selected switch
- **Q** (or **Shift + SPACE**): Rotate selected mirror `-45°`
- **H**: Display sector hint in the status strip
- **M**: Quick-mute / unmute foundry audio
- **R**: Restart current level
- **ESC / P**: Pause / Resume / Back to Main Menu

---

## Levels & Scoring

Each sector awards **1 to 3 Stars** based on remaining lives, move efficiency vs. `PAR` moves, and completion time vs. `PAR` time:

1. **LEVEL 1 — FIRST IGNITION** (*Easy*, Par: 2 moves / `00:15`): Tutorial introducing mirror rotation, reflection direction, and receiver activation.
2. **LEVEL 2 — ROTATING FORGE** (*Easy*, Par: 3 moves / `00:25`): Introduces mechanical switches controlling actuator-locked mirrors and cooling slag hazards.
3. **LEVEL 3 — SLAG CIRCUIT** (*Medium*, Par: 7 moves / `00:45`): Adds crystal beam-splitter mirrors, twin receivers, blast gates, and moving slag hazards.
4. **LEVEL 4 — FURNACE NETWORK** (*Medium-Hard*, Par: 8 moves / `01:05`): Adds gear-coupled mirrors that turn partner mirrors, switch-vented hazards, timed slag cycles, and multiple valid reflection paths.
5. **LEVEL 5 — CRUCIBLE CORE** (*Hard*, Par: 14 moves / `01:40`): Central reactor puzzle combining 7 mirrors, 4 switches (including a timed surge switch), deployable mirrors, moving obstacles, moving/timed/static slag, and the **"CRUCIBLE CORE RESTORED"** finale.

---

## How to Run Locally

Crucible Catoptric is **100% frontend-only**—no build tools, package managers, databases, or backend servers are required:

1. Clone or download this repository.
2. Open `index.html` directly in any modern browser (Chrome, Edge, Firefox, or Safari).
   - Classic `<script defer>` tags are used instead of ES module imports so the game runs cleanly even over the `file://` protocol.
   - Optionally, you may serve the folder with any static HTTP file server and open `index.html`.
3. Progress, best scores, best times, stars, and preferences persist automatically in browser `localStorage`.

---

## Running Browser Tests

1. Open `tests/test.html` in a browser (directly via `file://` or a static preview).
2. The zero-dependency test runner executes 23 automated checks covering:
   - Angle normalization and analytic ray-segment/circle/rect intersections
   - Mirror, Switch, Receiver, and SlagHazard entity behavior
   - Ray reflection, crystal splitting, blast-gate blocking, and splitter deduplication
   - End-to-end solver verification for all 5 campaign levels
   - `localStorage` sanitization and score/star efficiency calculations

---

## Future Improvements

- Optional chromatic dispersion prisms that split solar beams into wavelength-tuned receiver channels.
- Custom browser-only sector sandbox / level editor exporting shareable JSON codes via `localStorage` or URL hash.
- Additional bonus foundry sectors unlocked after restoring the Crucible Core.
