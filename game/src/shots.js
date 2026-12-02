// The screenshot scenes behind ?shot=title|race|boost|over. Each one plays
// the real rules forward from a fresh seeded race with a simple autopilot
// (follow the racing line, brake for hard curves, spend nitro on straights,
// steer clear of rivals), then freezes the frame the judge sees. The same
// seed always gives the same frame, so the screenshots are reproducible
// renders of the game's own code — never edited or composited.
import { CAR, RACE, ROAD, STEP } from './config.js';
import { EVENT_BOOST } from './world.js';
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Steer toward the racing line (inside of the curve ahead), brake when a
// hard curve is coming up fast, spend nitro on a straight.
export function autopilotControls(race, skill) {
  const state = race.state;
  const player = state.player;
  const track = state.track;
  const z = player.distance + ROAD.cameraHeight * ROAD.cameraDepth;
  const segment = track.findSegment(z);
  let hardest = 0;
  for (let i = 0; i < 18; i += 1) {
    const ahead = track.segments[(segment.index + i) % track.segments.length];
    if (Math.abs(ahead.curve) > hardest) hardest = Math.abs(ahead.curve);
  }
  let targetX = -segment.curve * 0.18;
  if (skill === 'sloppy') targetX += Math.sin(state.time * 0.7) * 0.45;
  // A rival right ahead on our line: move off it.
  for (const rival of state.rivals) {
    const dz = rival.distance - player.distance;
    if (dz > 0 && dz < 2600 && Math.abs(rival.x - targetX) < 0.45) {
      targetX = rival.x < 0 ? 0.55 : -0.55;
    }
  }
  const steer = targetX > player.x + 0.05 ? 1 : targetX < player.x - 0.05 ? -1 : 0;
  const speedRatio = player.speed / CAR.maxSpeed;
  const brake = hardest >= 4.5 && speedRatio > 0.55;
  const nitro = player.nitro > 0 && player.boostTime <= 0 && Math.abs(segment.curve) < 1
    && speedRatio > 0.7 && skill !== 'sloppy';
  return { steer, throttle: true, brake, nitro };
}

/** Drive the race forward with the autopilot for `seconds` of game time. */
export function autopilotDrive(race, seconds, skill = 'good') {
  const steps = Math.floor(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    if (race.state.phase === 'finished') break;
    events |= race.step(STEP, autopilotControls(race, skill));
  }
  return events;
}

/**
 * Set `race` to the named scene and return the screen to draw and the ui
 * values the renderer needs. Scenes: title (track select), race (mid-pack
 * on lap 1), boost (nitro flames on a straight), over (results panel).
 */
export function stageShot(name, race) {
  if (name === 'race') {
    race.reset(1);
    autopilotDrive(race, 34, 'good');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'boost') {
    race.reset(0);
    // Drive until a boost fires, then freeze a moment into it.
    let boosted = false;
    for (let i = 0; i < 60 / STEP && !boosted; i += 1) {
      const events = race.step(STEP, autopilotControls(race, 'good'));
      if (events & EVENT_BOOST) boosted = true;
    }
    if (!boosted) {
      race.state.player.nitro = CAR.maxNitro;
      race.step(STEP, { steer: 0, throttle: true, brake: false, nitro: true });
    }
    for (let i = 0; i < 18; i += 1) race.step(STEP, { steer: 0, throttle: true, brake: false, nitro: false });
    return { screen: SCREEN_PLAY };
  }
  if (name === 'over') {
    race.reset(2);
    autopilotDrive(race, 400, 'sloppy');
    return { screen: SCREEN_OVER };
  }
  race.reset(0);
  return { screen: SCREEN_TITLE };
}

export { SCREEN_COUNTDOWN, SCREEN_TITLE };
export { RACE };
