// NEON VELOCITY — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

// Pseudo-3D road geometry. One segment is 200 world units long; the camera
// sits cameraHeight above the road, playerZ ahead of the camera.
export const ROAD = {
  segmentLength: 200,
  roadWidth: 2200,
  cameraHeight: 1080,
  cameraDepth: 0.84,
  drawDistance: 180,
  rumbleLength: 3,
  lanes: 3,
  fogDensity: 5,
};

export const CAR = {
  // World units: the player's lateral position is measured in road half-widths.
  width: 0.42,
  length: 0.9,
  maxSpeed: 12000,
  accel: 6200,
  brake: 15000,
  decel: 2600,
  offRoadDecel: 7200,
  offRoadLimit: 1.25,
  steer: 2.6,
  centrifugal: 0.32,
  boostMultiplier: 1.35,
  boostSeconds: 2.2,
  maxNitro: 3,
  bumpSlow: 0.55,
};

export const RACE = {
  laps: 3,
  rivals: 5,
  // Countdown seconds before the lights go green.
  countdown: 3,
  // How far ahead of the player the grid starts (world units).
  gridGap: 5200,
  gridSpacing: 2600,
};

export const STEP = 1 / 60;

export const BEST_KEY = 'neon-velocity.best';

// Three tracks that play differently: gentle sunset sweepers, tight neon-city
// S-curves, and a steep mountain pass with hard braking zones.
export const TRACKS = [
  {
    id: 'sunset',
    name: 'SUNSET STRIP',
    tag: 'Gentle sweepers · sunset coast',
    difficulty: 'EASY',
    skyTop: '#1b0f3a',
    skyBottom: '#ff7a3c',
    sun: '#ffd166',
    groundLight: '#3a2b52',
    groundDark: '#33254a',
    roadLight: '#4a4458',
    roadDark: '#444054',
    rumbleLight: '#ff5d8f',
    rumbleDark: '#f5f0e6',
    lane: '#e8e6f0',
    fog: '#2a1740',
    sections: [
      [180, 0, 0], [120, 2, 0], [150, 0, 0], [105, -2, 8], [135, 0, -8],
      [90, 4, 0], [120, 0, 0], [105, -4, 10], [165, 0, -10], [120, 2, 0],
      [150, 0, 0], [90, -3, 0], [135, 0, 6], [120, 3, -6], [180, 0, 0],
    ],
  },
  {
    id: 'neoncity',
    name: 'NEON CITY',
    tag: 'Tight S-curves · downtown night',
    difficulty: 'MEDIUM',
    skyTop: '#050514',
    skyBottom: '#0e2a4a',
    sun: '#37e6ff',
    groundLight: '#101827',
    groundDark: '#0c1420',
    roadLight: '#3c3f4d',
    roadDark: '#383b48',
    rumbleLight: '#37e6ff',
    rumbleDark: '#ff2e88',
    lane: '#9be8ff',
    fog: '#081120',
    sections: [
      [135, 0, 0], [90, 3, 0], [75, -4, 0], [105, 0, 6], [75, 5, 0],
      [90, -5, -6], [120, 0, 0], [75, 4, 8], [75, -3, 0], [105, 0, -8],
      [90, 6, 0], [75, -6, 0], [135, 0, 0], [90, 3, 6], [150, 0, -6],
    ],
  },
  {
    id: 'volcano',
    name: 'VOLCANO PASS',
    tag: 'Hairpins + hills · brake late, win big',
    difficulty: 'HARD',
    skyTop: '#14060a',
    skyBottom: '#5a1620',
    sun: '#ff4d2e',
    groundLight: '#241016',
    groundDark: '#1d0d12',
    roadLight: '#453a40',
    roadDark: '#3f343a',
    rumbleLight: '#ffb02e',
    rumbleDark: '#e8e2d4',
    lane: '#ffd9a0',
    fog: '#200a10',
    sections: [
      [120, 0, 0], [75, 4, 12], [60, -6, 0], [90, 0, -14], [68, 6, 0],
      [60, -6, 14], [105, 0, 0], [68, 5, -10], [68, -5, 10], [90, 0, 0],
      [60, 6, 0], [60, -6, -12], [120, 0, 12], [75, 4, 0], [135, 0, 0],
    ],
  },
];

// The five rivals: distinct silhouettes, colours and pace. Base pace is a
// fraction of the player's top speed; the world rubber-bands around it.
export const RIVALS = [
  { name: 'VEX', color: '#ff3b30', roof: '#7a1010', pace: 0.92, aggression: 0.9 },
  { name: 'NOVA', color: '#ffcc00', roof: '#7a5c00', pace: 0.90, aggression: 0.7 },
  { name: 'ORION', color: '#34c759', roof: '#0f5c28', pace: 0.88, aggression: 0.8 },
  { name: 'LYRA', color: '#bf5af2', roof: '#4a1a6e', pace: 0.86, aggression: 0.6 },
  { name: 'JOLT', color: '#ff9500', roof: '#6e3f00', pace: 0.84, aggression: 0.75 },
];

export const PLAYER_CAR = { color: '#00e5ff', roof: '#083344', name: 'YOU' };

export const PALETTE = {
  text: '#f2f5ff',
  muted: '#9aa3c0',
  gold: '#ffd166',
  panel: 'rgba(8, 10, 26, 0.82)',
  panelEdge: '#2c3554',
  danger: '#ff3b30',
  good: '#34c759',
  boost: '#00e5ff',
  hudShadow: 'rgba(0, 0, 0, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_DISPLAY = '"Arial Black", system-ui, sans-serif';
