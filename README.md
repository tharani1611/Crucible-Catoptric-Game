# CRUCIBLE CATOPTRIC

> **"Master the Light. Control the Heat."**

**Crucible Catoptric** is a 2D sci-fi industrial light-reflection puzzle game built exclusively with **HTML5**, **CSS3**, **Vanilla JavaScript**, and the **HTML5 Canvas API**. Set inside an abandoned futuristic smelting hall, you align parabolic mirrors, split sunbeams, operate mechanical and timed switches, and route around cooling molten-slag hazards to bring all solar receivers—and ultimately the central Crucible Core—back to full equilibrium.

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
