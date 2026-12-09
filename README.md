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

## How to Run

No build tools, package managers, or backend servers are required:

1. Open `index.html` directly in any modern browser (Chrome, Edge, Firefox, or Safari).
2. Progress, best scores, best times, stars, and settings are saved automatically in `localStorage`.

---

## Project Structure

```text
Crucible Catoptric/
│
├── index.html   # Menus, Level Select, Tutorial, Settings, HUD, and Modal Overlays
├── style.css    # Futuristic industrial foundry styling, responsive grid, glow & transitions
├── script.js    # Complete game engine, ray optics, audio synthesis, levels & persistence
└── README.md    # Project overview, mechanics, controls, and architecture notes
```

### JavaScript Architecture (`script.js`)
- `StorageManager`: `localStorage` persistence for level unlocks, completion stars, best scores, best times, and audio/visual settings.
- `AudioManager`: Zero-asset procedural sound effects and ambient foundry synthesizer drone using the Web Audio API.
- `ParticleSystem`: Ambient rising embers, beam sparks, slag eruption particles, and core restoration bursts.
- `Mirror`: 45° incremental parabolic reflectors (`0°`–`315°`), crystal beam splitters, actuator-locked mounts, floor-deployable mirrors, and gear-coupled mirror cascades.
- `Switch`: Mechanical toggles and timed pressure switches with visual ON/OFF indicators and power conduits.
- `Receiver`: Solar collector orbs with smooth charge gauges (`0%`–`100%`) and spinning turbine rings.
- `SlagHazard`: Static, switch-vented, timed-cycle, and rail-moving molten slag crusts with heat haze and thermal surge warnings.
- `LightBeam`: Analytic multi-bounce and beam-splitting ray-casting solver with animated golden-white energy motes.
- `Player`: Tracks lives, moves, elapsed time, active keyboard selection, and slag thermal contact timers.
- `LevelManager`: Defines all 5 progressive puzzle levels.
- `UIManager`: Manages screen/modal transitions, HUD updates, keyboard button navigation, and level cards.
- `Game`: Coordinates the `requestAnimationFrame` loop, responsive 16:9 canvas sizing, mouse/keyboard input, and win/loss sequences.

---

## Controls

### Mouse
- **Left Click Mirror**: Rotate mirror `+45°`
- **Right Click Mirror**: Rotate mirror `-45°`
- **Left Click Switch**: Toggle mechanical or timed switch

### Keyboard
- **Arrow Keys / WASD**: Navigate selectable mirrors/switches (or menu buttons)
- **SPACE**: Rotate selected mirror `+45°` or toggle selected switch
- **Q** (or **Shift + SPACE**): Rotate selected mirror `-45°`
- **R**: Restart current level
- **ESC**: Pause / Resume / Back to Main Menu
- **ENTER**: Confirm focused menu selection

---

## Levels

1. **LEVEL 1 — FIRST IGNITION** (*Easy*): Tutorial introducing mirror rotation, reflection direction, and receiver activation.
2. **LEVEL 2 — ROTATING FORGE** (*Easy*): Introduces mechanical switches controlling actuator-locked mirrors and cooling slag hazards.
3. **LEVEL 3 — SLAG CIRCUIT** (*Medium*): Adds crystal beam-splitter mirrors, twin receivers, blast gates, and moving slag hazards.
4. **LEVEL 4 — FURNACE NETWORK** (*Medium-Hard*): Adds gear-coupled mirrors that turn partner mirrors, switch-vented hazards, timed slag cycles, and multiple valid reflection paths.
5. **LEVEL 5 — CRUCIBLE CORE** (*Hard*): Large central reactor puzzle combining 7 mirrors, 4 switches (including a timed surge switch), deployable mirrors, moving obstacles, moving/timed/static slag, and a dramatic **"CRUCIBLE CORE RESTORED"** completion sequence.
