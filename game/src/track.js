// The track: a loop of road segments built from sections of curve and hill,
// with roadside sprites (lamps, billboards, chevrons, nitro canisters) placed
// along it. Pure data — no drawing and no browser in here.
import { ROAD, TRACKS } from './config.js';
import { clamp, createRandom, easeInOut, pick } from './random.js';

const BILLBOARDS = [
  'NEON VELOCITY', 'TURBO COLA', 'VOLT ENERGY', 'APEX TYRES',
  'NITRO-X', 'LUMEN GP', 'DRIFT KING', 'PULSE FM 88',
];

// One segment of road. p1/p2 hold world, camera and screen projections;
// sprites and cars are attached by the world and the renderer.
function makeSegment(index, curve, y) {
  const z = index * ROAD.segmentLength;
  return {
    index,
    curve,
    sprites: [],
    cars: [],
    nitro: null,
    p1: { world: { x: 0, y, z }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0, scale: 0 } },
    p2: { world: { x: 0, y, z: z + ROAD.segmentLength }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0, scale: 0 } },
    clip: 0,
    fog: 0,
    color: 'light',
  };
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

// One section: eases into its curve and hill, holds, then eases back out.
function addSection(segments, len, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * 200;
  const startCurve = segments.length === 0 ? 0 : segments[segments.length - 1].curve;
  const enter = Math.max(1, Math.floor(len / 4));
  const hold = Math.max(1, Math.floor(len / 2));
  const leave = Math.max(1, len - enter - hold);
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n += 1) {
    const t = n / enter;
    segments.push(makeSegment(segments.length, easeInOut(startCurve, curve, t), easeInOut(startY, endY, n / total)));
  }
  for (let n = 0; n < hold; n += 1) {
    segments.push(makeSegment(segments.length, curve, easeInOut(startY, endY, (enter + n) / total)));
  }
  for (let n = 0; n < leave; n += 1) {
    const t = n / leave;
    segments.push(makeSegment(segments.length, easeInOut(curve, 0, t), easeInOut(startY, endY, (enter + hold + n) / total)));
  }
}

function decorate(segments, track, random) {
  const roadside = track.id === 'sunset' ? 'palm' : track.id === 'neoncity' ? 'tower' : 'rock';
  let billboard = 0;
  for (let n = 0; n < segments.length; n += 1) {
    const segment = segments[n];
    segment.color = Math.floor(n / ROAD.rumbleLength) % 2 === 0 ? 'light' : 'dark';
    // Lamps alternate sides down the whole lap.
    if (n % 10 === 5) {
      segment.sprites.push({ type: 'lamp', offset: n % 20 === 5 ? -1.7 : 1.7 });
    }
    // Roadside dressing, kept clear of the HUD's top-centre band in spirit:
    // they sit at the road edge, never on the racing line.
    if (n % 7 === 3) {
      const side = random() < 0.5 ? -1 : 1;
      segment.sprites.push({ type: roadside, offset: side * (2.1 + random() * 1.6) });
    }
    // A billboard at the start of each section.
    if (n % 97 === 0 && n > 0) {
      segment.sprites.push({ type: 'billboard', offset: (billboard % 2 === 0 ? -1 : 1) * 3.4, text: BILLBOARDS[billboard % BILLBOARDS.length] });
      billboard += 1;
    }
    // Chevron warnings on the outside of hard curves.
    if (Math.abs(segment.curve) >= 4 && n % 9 === 0) {
      segment.sprites.push({ type: 'chevron', offset: (segment.curve > 0 ? 1 : -1) * 1.9, flip: segment.curve < 0 });
    }
    // Nitro canisters sit on the road: a reason to pick a line.
    if (n % 311 === 150 && n > 100) {
      segment.nitro = pick(random, [-0.55, 0, 0.55]);
    }
  }
  // Start/finish gantry on segment 0, spanning the road.
  segments[0].sprites.push({ type: 'gantry', offset: 0 });
}

export function buildTrack(trackIndex, seed) {
  const track = TRACKS[trackIndex];
  const random = createRandom(seed + trackIndex * 7919);
  const segments = [];
  for (const [len, curve, hill] of track.sections) addSection(segments, len, curve, hill);
  decorate(segments, track, random);
  const trackLength = segments.length * ROAD.segmentLength;
  return {
    def: track,
    segments,
    trackLength,
    findSegment(z) {
      return segments[Math.floor(z / ROAD.segmentLength) % segments.length];
    },
  };
}

// The player's lateral position is stored in road half-widths: -1 is the left
// edge, 1 the right edge. This converts it to world x on a segment.
export function roadX(segment, lateral) {
  return segment.p1.world.x + lateral * ROAD.roadWidth;
}

export function clampLateral(x) {
  return clamp(x, -2.4, 2.4);
}
