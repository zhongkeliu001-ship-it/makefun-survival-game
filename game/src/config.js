// Castaway Isle — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
// The island is an ellipse; the grassy interior is a smaller ellipse inside it.
export const ISLAND = { cx: 640, cy: 380, rx: 570, ry: 300 };
export const MEADOW = { cx: 640, cy: 380, rx: 430, ry: 215 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn), in seconds of play. */
export const DAY_LENGTH = 150;
/** Fraction of the day that is daylight (0 = dawn, DAY_END = dusk). */
export const DAY_END = 0.58;
/** Survive until the dawn of this day and the rescue boat comes. */
export const RESCUE_DAY = 6;

export const PLAYER = {
  radius: 16,
  speed: 200,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrain: 0.28, // hunger per second
  hungerDrainNight: 0.4,
  starveDamage: 2.5, // health per second while hunger is 0
  attackRange: 78,
  attackArc: 1.1, // radians either side of facing
  attackCooldown: 0.45,
  gatherRange: 84,
  gatherCooldown: 0.55,
};

export const WOLF = {
  radius: 15,
  speed: 132,
  speedPerDay: 7,
  maxSpeed: 175,
  damage: 9,
  attackCooldown: 1.1,
  health: 2, // axe hits to kill
  // Wolves will not step inside a lit campfire's glow.
  fireKeepOut: 165,
  torchKeepOut: 95,
};

export const RESOURCE = {
  palmWood: 3, // chops of wood a palm holds before it is a stump
  palmCoconutChance: 0.5,
  rockStone: 3,
  bushBerries: 3,
  fishSpot: 2,
  regrowSeconds: 55,
  fishRespawnSeconds: 22,
};

export const FOOD = {
  berry: 12,
  coconut: 20,
  fish: 14,
  cooked: 34,
  meat: 16,
};

export const BUILD = {
  campfire: { wood: 3, stone: 2, name: 'Campfire', key: 'campfire' },
  shelter: { wood: 5, stone: 0, name: 'Shelter', key: 'shelter' },
  torch: { wood: 2, stone: 0, name: 'Torch', key: 'torch' },
};
export const BUILD_ORDER = ['campfire', 'shelter', 'torch'];

export const SCORE = {
  perDay: 100,
  perGather: 2,
  perBuild: 25,
  perWolf: 30,
  perCook: 5,
};

export const PALETTE = {
  backdrop: '#0a1420',
  waterDeep: '#14506e',
  waterShallow: '#2a7d9e',
  sand: '#e0c078',
  sandWet: '#c9a85e',
  grass: '#5da24a',
  grassDark: '#4a8a3c',
  jungle: '#2f6b2a',
  palmTrunk: '#8a5a2b',
  palmLeaf: '#2e8b3d',
  palmLeafDark: '#227030',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berry: '#c0392b',
  coconut: '#7a4a21',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  shelterWood: '#a0713f',
  shelterLeaf: '#3f7d33',
  playerSkin: '#e8b88a',
  playerShirt: '#d94f3d',
  playerHat: '#f2d06b',
  wolf: '#5d5a66',
  wolfDark: '#3f3d47',
  wolfEye: '#ff5a3c',
  fish: '#7fc4d8',
  panel: '#1d2733',
  panelEdge: '#3a4a5c',
  text: '#f2f0e4',
  muted: '#b9c2c9',
  health: '#e5484d',
  hunger: '#f2a93b',
  night: '#060a18',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'castaway-isle.best';
