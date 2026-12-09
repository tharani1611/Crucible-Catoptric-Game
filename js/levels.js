/* ==========================================================================
   CRUCIBLE CATOPTRIC — Hand-Crafted 5-Sector Campaign Level Definitions
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { Mirror, Switch, Receiver, SlagHazard } = NS;

  class LevelManager {
    constructor() {
      this.levels = [
        this.buildLevel1(),
        this.buildLevel2(),
        this.buildLevel3(),
        this.buildLevel4(),
        this.buildLevel5()
      ];
    }

    getLevelMeta(index) {
      return this.levels[index];
    }

    getCount() {
      return this.levels.length;
    }

    instantiateLevel(index) {
      const def = this.levels[index];
      return {
        id: def.id,
        name: def.name,
        difficulty: def.difficulty,
        diffClass: def.diffClass,
        description: def.description,
        hint: def.hint,
        maxLives: def.maxLives,
        parMoves: def.parMoves,
        parTime: def.parTime,
        hasCentralCore: Boolean(def.hasCentralCore),
        emitters: def.emitters.map((e) => ({ ...e })),
        mirrors: def.mirrors.map((m) => new Mirror(m)),
        switches: def.switches.map((s) => new Switch(s)),
        receivers: def.receivers.map((r) => new Receiver(r)),
        slags: def.slags.map((s) => new SlagHazard(s)),
        walls: def.walls.map((w) => ({ ...w })),
        gates: def.gates.map((g) => ({ ...g, openAnim: g.open ? 1 : 0 })),
        obstacles: def.obstacles.map((o) => ({
          ...o,
          baseX: o.x,
          baseY: o.y,
          animTime: o.phaseOffset || 0
        })),
        decorPipes: def.decorPipes ? def.decorPipes.map((p) => ({ ...p })) : []
      };
    }

    // LEVEL 1 — FIRST IGNITION (Easy | Tutorial)
    buildLevel1() {
      return {
        id: 1,
        name: 'FIRST IGNITION',
        difficulty: 'Easy',
        diffClass: 'diff-easy',
        description: 'Tutorial sector. Align the parabolic reflector to ignite the solar receiver.',
        hint: 'Click the mirror (or press SPACE) twice to aim the reflected sunbeam UP into Receiver R1.',
        maxLives: 3,
        parMoves: 2,
        parTime: 15,
        emitters: [
          { id: 'E1', x: 240, y: 440, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 680, y: 440, rotation: 135, kind: 'standard', size: 42 }
        ],
        switches: [],
        receivers: [
          { id: 'R1', x: 680, y: 170, radius: 30 }
        ],
        slags: [],
        walls: [
          { x: 680, y: 635, w: 170, h: 32, label: 'BAFFLE' },
          { x: 450, y: 210, w: 90, h: 46 },
          { x: 930, y: 440, w: 80, h: 120 }
        ],
        gates: [],
        obstacles: [],
        decorPipes: [
          { x1: 60, y1: 120, x2: 1220, y2: 120 },
          { x1: 60, y1: 600, x2: 1220, y2: 600 }
        ]
      };
    }

    // LEVEL 2 — ROTATING FORGE (Easy | Switches + Actuator Mirror + First Slag)
    buildLevel2() {
      return {
        id: 2,
        name: 'ROTATING FORGE',
        difficulty: 'Easy',
        diffClass: 'diff-easy',
        description: 'Actuator switches drive locked mirror mounts. Route clear of the overhead slag vat.',
        hint: 'Use Switch SW1 to rotate locked Mirror M2 to 45°, then aim Mirror M1 UP to hit R1.',
        maxLives: 3,
        parMoves: 3,
        parTime: 25,
        emitters: [
          { id: 'E1', x: 160, y: 500, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 480, y: 500, rotation: 135, kind: 'standard', size: 38 },
          { id: 'M2', x: 480, y: 220, rotation: 0, kind: 'switchLocked', controlledBySwitch: 'SW1', size: 38 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'SW1',
            x: 800,
            y: 480,
            isOn: false,
            rotateMirrors: [{ id: 'M2', delta: 45 }]
          }
        ],
        receivers: [
          { id: 'R1', x: 1020, y: 220, radius: 30 }
        ],
        slags: [
          { id: 'S1', x: 480, y: 105, w: 120, h: 60, mode: 'static', active: true }
        ],
        walls: [
          { x: 480, y: 635, w: 160, h: 30, label: 'BAFFLE' },
          { x: 760, y: 345, w: 130, h: 42 }
        ],
        gates: [],
        obstacles: [],
        decorPipes: [
          { x1: 80, y1: 350, x2: 1200, y2: 350 }
        ]
      };
    }

    // LEVEL 3 — SLAG CIRCUIT (Medium | Splitter + 2 Switches + 2 Receivers + Moving Slag)
    buildLevel3() {
      return {
        id: 3,
        name: 'SLAG CIRCUIT',
        difficulty: 'Medium',
        diffClass: 'diff-medium',
        description: 'Split the sunbeam across twin foundry branches and time the blast gate past moving slag.',
        hint: 'Aim Splitter M1 to 225°, solve M2 (via SW2) + M3 for R2, then open Gate G1 (SW1) when moving slag is clear!',
        maxLives: 3,
        parMoves: 7,
        parTime: 45,
        emitters: [
          { id: 'E1', x: 140, y: 360, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 480, y: 360, rotation: 135, kind: 'splitter', isSplitter: true, size: 38 },
          { id: 'M2', x: 480, y: 170, rotation: 315, kind: 'switchLocked', controlledBySwitch: 'SW2', size: 38 },
          { id: 'M3', x: 860, y: 170, rotation: 45, kind: 'standard', size: 38 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'GATE',
            x: 640,
            y: 520,
            isOn: false,
            toggleGates: ['G1']
          },
          {
            id: 'SW2',
            label: 'ROTOR',
            x: 260,
            y: 520,
            isOn: false,
            rotateMirrors: [{ id: 'M2', delta: 45 }]
          }
        ],
        receivers: [
          { id: 'R1', x: 1120, y: 360, radius: 28 },
          { id: 'R2', x: 860, y: 550, radius: 28 }
        ],
        slags: [
          { id: 'S_MOVE', x: 980, y: 220, endX: 980, endY: 500, w: 84, h: 66, mode: 'moving', movePeriod: 5.2, active: true },
          { id: 'S1', x: 285, y: 170, w: 98, h: 52, mode: 'static', active: true },
          { id: 'S2', x: 1050, y: 170, w: 98, h: 52, mode: 'static', active: true }
        ],
        walls: [
          { x: 480, y: 585, w: 140, h: 30, label: 'BAFFLE' },
          { x: 480, y: 78, w: 120, h: 28 },
          { x: 860, y: 78, w: 120, h: 28 }
        ],
        gates: [
          { id: 'G1', x: 640, y: 360, w: 28, h: 90, open: false }
        ],
        obstacles: []
      };
    }

    // LEVEL 4 — FURNACE NETWORK (Medium-Hard | Coupled Mirrors + 3 Switches + 3 Receivers + Multiple Paths)
    buildLevel4() {
      return {
        id: 4,
        name: 'FURNACE NETWORK',
        difficulty: 'Medium-Hard',
        diffClass: 'diff-medhard',
        description: 'Gear-coupled mirrors cascade together. Plan your rotation order and pick your route around timed slag.',
        hint: 'Gear cascade: M1 turns M3, M3 turns M4. Align M1->M3 first! Use SW2 to vent slag, SW1 for R1, and either M4 (timed) or M5 splitter (bypass) + SW3 for R2 & R3.',
        maxLives: 3,
        parMoves: 8,
        parTime: 65,
        emitters: [
          { id: 'E1', x: 115, y: 180, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 360, y: 180, rotation: 45, kind: 'standard', coupledTargets: ['M3'], coupledDelta: 45, size: 36 },
          { id: 'M2', x: 360, y: 480, rotation: 270, kind: 'splitter', isSplitter: true, switchLocked: true, controlledBySwitch: 'SW1', size: 36 },
          { id: 'M3', x: 700, y: 480, rotation: 90, kind: 'splitter', isSplitter: true, coupledTargets: ['M4'], coupledDelta: 45, size: 36 },
          { id: 'M4', x: 700, y: 180, rotation: 315, kind: 'standard', size: 36 },
          { id: 'M5', x: 960, y: 480, rotation: 90, kind: 'splitter', isSplitter: true, size: 36 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'DIVERT',
            x: 205,
            y: 560,
            isOn: false,
            rotateMirrors: [{ id: 'M2', delta: 45 }],
            toggleGates: ['G1']
          },
          {
            id: 'SW2',
            label: 'VENT',
            x: 530,
            y: 615,
            isOn: false,
            toggleHazards: ['S_SW']
          },
          {
            id: 'SW3',
            label: 'GATE',
            x: 805,
            y: 615,
            isOn: false,
            toggleGates: ['G2']
          }
        ],
        receivers: [
          { id: 'R1', x: 360, y: 645, radius: 26 },
          { id: 'R2', x: 960, y: 180, radius: 26 },
          { id: 'R3', x: 1165, y: 480, radius: 26 }
        ],
        slags: [
          { id: 'S_SW', x: 530, y: 480, w: 96, h: 54, mode: 'switch', active: true },
          { id: 'S_TIMED', x: 830, y: 180, w: 94, h: 54, mode: 'timed', dormantDuration: 4.5, activeDuration: 2.3, active: false },
          { id: 'S_MOVE', x: 875, y: 345, endX: 875, endY: 605, w: 72, h: 56, mode: 'moving', movePeriod: 5.6, active: true }
        ],
        walls: [
          { x: 700, y: 78, w: 110, h: 28, label: 'BAFFLE' },
          { x: 120, y: 480, w: 30, h: 110, label: 'BAFFLE' },
          { x: 530, y: 315, w: 120, h: 48 }
        ],
        gates: [
          { id: 'G1', x: 360, y: 565, w: 86, h: 24, open: false },
          { id: 'G2', x: 800, y: 480, w: 24, h: 86, open: false }
        ],
        obstacles: []
      };
    }

    // LEVEL 5 — CRUCIBLE CORE (Hard | 7 Mirrors, 4 Switches incl Timed, 4 Receivers, Moving Obstacles, Core Finale!)
    buildLevel5() {
      return {
        id: 5,
        name: 'CRUCIBLE CORE',
        difficulty: 'Hard',
        diffClass: 'diff-hard',
        description: 'The central smelting core awaits equilibrium. Combine coupled gears, timed relays, moving pistons, and four solar pylons.',
        hint: 'Align M1 (135°), M2 (315°), M3 (225°), M5 (45°), M7 (225°). Toggle SW1 (vent + M4), SW2 (Gate G2), SW4 (deploy M6 -> 135°), then time Timed Switch SW3!',
        maxLives: 4,
        parMoves: 14,
        parTime: 100,
        hasCentralCore: true,
        emitters: [
          { id: 'E1', x: 95, y: 360, angle: 0, enabled: true }
        ],
        mirrors: [
          { id: 'M1', x: 240, y: 360, rotation: 45, kind: 'splitter', isSplitter: true, size: 34 },
          { id: 'M2', x: 240, y: 580, rotation: 225, kind: 'standard', size: 34 },
          { id: 'M3', x: 480, y: 360, rotation: 135, kind: 'standard', coupledTargets: ['M5'], coupledDelta: 45, size: 34 },
          { id: 'M4', x: 560, y: 580, rotation: 90, kind: 'splitter', isSplitter: true, switchLocked: true, controlledBySwitch: 'SW1', size: 34 },
          { id: 'M5', x: 480, y: 225, rotation: 270, kind: 'splitter', isSplitter: true, size: 34 },
          { id: 'M6', x: 480, y: 125, rotation: 90, kind: 'standard', active: false, controlledBySwitch: 'SW4', size: 34 },
          { id: 'M7', x: 1060, y: 225, rotation: 135, kind: 'standard', size: 34 }
        ],
        switches: [
          {
            id: 'SW1',
            label: 'VENT+M4',
            x: 390,
            y: 660,
            isOn: false,
            rotateMirrors: [{ id: 'M4', delta: 45 }],
            toggleHazards: ['S_SW1']
          },
          {
            id: 'SW2',
            label: 'NORTH',
            x: 575,
            y: 295,
            isOn: false,
            toggleGates: ['G2']
          },
          {
            id: 'SW3',
            label: 'SURGE',
            x: 680,
            y: 660,
            isOn: false,
            timedDuration: 12.0,
            toggleGates: ['G1']
          },
          {
            id: 'SW4',
            label: 'DEPLOY',
            x: 615,
            y: 125,
            isOn: false,
            toggleMirrorsActive: ['M6']
          }
        ],
        receivers: [
          { id: 'R1', x: 170, y: 125, radius: 26 },
          { id: 'R2', x: 560, y: 662, radius: 25 },
          { id: 'R3', x: 1060, y: 110, radius: 26 },
          { id: 'R4', x: 1155, y: 580, radius: 26 }
        ],
        slags: [
          { id: 'S_SW1', x: 390, y: 580, w: 94, h: 48, mode: 'switch', active: true },
          { id: 'S_TIMED1', x: 325, y: 125, w: 96, h: 48, mode: 'timed', dormantDuration: 6.5, activeDuration: 2.2, active: false },
          { id: 'S_MOVE1', x: 925, y: 455, endX: 925, endY: 655, w: 72, h: 52, mode: 'moving', movePeriod: 6.2, active: true },
          { id: 'S_TRAP1', x: 1060, y: 395, w: 86, h: 56, mode: 'static', active: true },
          { id: 'S_TRAP2', x: 1185, y: 225, w: 76, h: 56, mode: 'static', active: true }
        ],
        walls: [
          { x: 640, y: 360, radius: 56, shape: 'circle', label: 'CORE' },
          { x: 105, y: 580, w: 28, h: 96, label: 'BAFFLE' },
          { x: 480, y: 472, w: 96, h: 28, label: 'BAFFLE' },
          { x: 480, y: 48, w: 110, h: 24, label: 'BAFFLE' }
        ],
        gates: [
          { id: 'G1', x: 680, y: 580, w: 24, h: 80, open: false },
          { id: 'G2', x: 575, y: 225, w: 24, h: 80, open: false }
        ],
        obstacles: [
          { id: 'OBS1', x: 790, y: 465, endX: 790, endY: 575, w: 34, h: 58, period: 5.4, phaseOffset: 0 },
          { id: 'OBS2', x: 790, y: 130, endX: 790, endY: 220, w: 34, h: 58, period: 5.8, phaseOffset: 1.5 }
        ]
      };
    }
  }

  NS.LevelManager = LevelManager;
})();
