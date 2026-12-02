// The race rules and state, with no drawing and no browser in it: the player
// car, five AI rivals, laps, nitro, collisions and positions. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens.
// The same code runs headless under Node for the autopilot probe.
import { CAR, RACE, RIVALS, ROAD, STEP, TRACKS } from './config.js';
import { clamp } from './random.js';
import { buildTrack, clampLateral } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_BUMP = 4;
export const EVENT_PICKUP = 8;
export const EVENT_BOOST = 16;
export const EVENT_COUNT = 32;
export const EVENT_GO = 64;

// A rival's pace is a fraction of the player's top speed; the rubber band
// keeps the field close for a whole race instead of spreading out.
function rivalTargetSpeed(rival, playerDistance, lap) {
  const gap = playerDistance - rival.distance;
  let band = 1;
  if (gap > 9000) band = 1.12;
  else if (gap > 4000) band = 1.06;
  else if (gap < -9000) band = 0.93;
  else if (gap < -4000) band = 0.97;
  const lapBonus = 1 + (lap - 1) * 0.02;
  return CAR.maxSpeed * rival.def.pace * lapBonus * band;
}

export function createRace(trackIndex, seed) {
  let track = buildTrack(trackIndex, seed);
  const state = {
    trackIndex,
    track,
    phase: 'countdown',
    countdown: RACE.countdown + 0.4,
    lastCount: RACE.countdown + 1,
    time: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: Infinity,
    finished: false,
    finishTime: 0,
    position: RACE.rivals + 1,
    player: {
      distance: 0,
      x: 0,
      speed: 0,
      nitro: 1,
      boostTime: 0,
      offRoad: false,
      skidding: false,
      scraping: false,
      finished: false,
      finishTime: 0,
    },
    rivals: [],
    collected: new Set(),
    bumpCooldown: 0,
    flash: '',
    flashTime: 0,
  };

  function reset(newTrackIndex) {
    if (newTrackIndex !== undefined && newTrackIndex !== state.trackIndex) {
      state.trackIndex = newTrackIndex;
      track = buildTrack(newTrackIndex, seed);
      state.track = track;
    }
    state.phase = 'countdown';
    state.countdown = RACE.countdown + 0.4;
    state.lastCount = RACE.countdown + 1;
    state.time = 0;
    state.lap = 1;
    state.lapStart = 0;
    state.lapTimes = [];
    state.bestLap = Infinity;
    state.finished = false;
    state.finishTime = 0;
    state.position = RACE.rivals + 1;
    const player = state.player;
    player.distance = 0;
    player.x = 0;
    player.speed = 0;
    player.nitro = 1;
    player.boostTime = 0;
    player.offRoad = false;
    player.skidding = false;
    player.scraping = false;
    player.finished = false;
    player.finishTime = 0;
    state.rivals = RIVALS.map((def, i) => ({
      def,
      distance: RACE.gridGap + i * RACE.gridSpacing,
      x: -0.6 + i * 0.3,
      baseOffset: -0.6 + i * 0.3,
      speed: 0,
      lap: 1,
      finished: false,
      finishTime: 0,
      wander: i * 1.7,
    }));
    state.collected = new Set();
    state.bumpCooldown = 0;
    state.flash = '';
    state.flashTime = 0;
  }

  function progressOf(car) {
    return car.finished ? 1e9 - car.finishTime : car.distance;
  }

  function updatePosition() {
    const mine = progressOf(state.player);
    let place = 1;
    for (const rival of state.rivals) if (progressOf(rival) > mine) place += 1;
    state.position = place;
  }

  function stepPlayer(dt, controls) {
    const player = state.player;
    const segment = track.findSegment(player.distance + ROAD.cameraHeight * ROAD.cameraDepth);
    const speedRatio = player.speed / CAR.maxSpeed;

    if (controls.throttle) player.speed += CAR.accel * dt;
    else if (controls.brake) player.speed -= CAR.brake * dt;
    else player.speed -= CAR.decel * dt;
    if (player.boostTime > 0) player.boostTime -= dt;

    // Off the road the car is slow, never stuck: the dirt drags it down to a
    // crawl (45% of top speed) but no further, so it can always drive back.
    player.offRoad = Math.abs(player.x) > 1;
    const offRoadCruise = CAR.maxSpeed * 0.45;
    if (player.offRoad && player.speed > offRoadCruise) player.speed -= CAR.offRoadDecel * dt;
    const topSpeed = CAR.maxSpeed * (player.boostTime > 0 ? CAR.boostMultiplier : 1)
      * (player.offRoad ? 0.45 : 1);
    player.speed = clamp(player.speed, 0, topSpeed);

    // Steering bites harder the faster the car goes; curves push it outward.
    // A floor on steering authority keeps a slow car steerable.
    const steer = controls.steer || 0;
    const steerAuthority = Math.max(speedRatio, 0.25);
    player.x += dt * CAR.steer * steerAuthority * steer;
    player.x -= dt * speedRatio * segment.curve * CAR.centrifugal;
    player.x = clampLateral(player.x);
    player.skidding = Math.abs(steer) > 0.5 && speedRatio > 0.55;
    player.scraping = Math.abs(player.x) > CAR.offRoadLimit;

    player.distance += player.speed * dt;
    return segment;
  }

  function stepRivals(dt) {
    const player = state.player;
    for (const rival of state.rivals) {
      if (rival.finished) {
        rival.speed = Math.max(0, rival.speed - CAR.decel * dt);
      } else {
        const target = rivalTargetSpeed(rival, player.distance, rival.lap);
        rival.braking = rival.speed > target + 400;
        if (rival.speed < target) rival.speed += CAR.accel * 0.9 * dt;
        else rival.speed -= CAR.brake * 0.6 * dt;
        rival.speed = clamp(rival.speed, 0, CAR.maxSpeed);
      }
      // Wander across the road; drift back toward the racing line on curves.
      const segment = track.findSegment(rival.distance);
      const targetX = rival.baseOffset + Math.sin(state.time * 0.35 + rival.wander) * 0.25
        - segment.curve * 0.08;
      rival.x += clamp(targetX - rival.x, -dt * 1.2, dt * 1.2);
      rival.distance += rival.speed * dt;
      const lap = Math.floor(rival.distance / track.trackLength) + 1;
      if (lap > rival.lap) {
        rival.lap = lap;
        if (lap > RACE.laps && !rival.finished) {
          rival.finished = true;
          rival.finishTime = state.time;
        }
      }
    }
  }

  function checkCollisions() {
    const player = state.player;
    if (state.bumpCooldown > 0) return 0;
    for (const rival of state.rivals) {
      const dz = rival.distance - player.distance;
      if (Math.abs(dz) < 620 && Math.abs(rival.x - player.x) < CAR.width) {
        player.speed *= CAR.bumpSlow;
        player.x += (player.x < rival.x ? -1 : 1) * 0.22;
        player.x = clampLateral(player.x);
        state.bumpCooldown = 0.6;
        return EVENT_BUMP;
      }
    }
    return 0;
  }

  function checkPickup() {
    const player = state.player;
    const z = player.distance + ROAD.cameraHeight * ROAD.cameraDepth;
    const segment = track.findSegment(z);
    if (segment.nitro === null || state.collected.has(segment.index)) return 0;
    if (Math.abs(player.x - segment.nitro) > 0.4) return 0;
    state.collected.add(segment.index);
    if (player.nitro < CAR.maxNitro) player.nitro += 1;
    return EVENT_PICKUP;
  }

  /**
   * One fixed step. `controls` is { steer: -1|0|1, throttle, brake, nitro }.
   * Returns bit flags of what happened this step.
   */
  function step(dt, controls) {
    let events = 0;
    if (state.flashTime > 0) state.flashTime -= dt;
    if (state.bumpCooldown > 0) state.bumpCooldown -= dt;

    if (state.phase === 'countdown') {
      state.countdown -= dt;
      const count = Math.ceil(state.countdown);
      if (count !== state.lastCount && count > 0) {
        state.lastCount = count;
        events |= EVENT_COUNT;
      }
      if (state.countdown <= 0) {
        state.phase = 'race';
        events |= EVENT_GO;
      }
      return events;
    }
    if (state.phase !== 'race') return events;

    state.time += dt;
    stepPlayer(dt, controls);
    stepRivals(dt);
    events |= checkCollisions();
    events |= checkPickup();

    if (controls.nitro && state.player.nitro > 0 && state.player.boostTime <= 0) {
      state.player.nitro -= 1;
      state.player.boostTime = CAR.boostSeconds;
      events |= EVENT_BOOST;
    }

    const lap = Math.floor(state.player.distance / track.trackLength) + 1;
    if (lap > state.lap) {
      const lapTime = state.time - state.lapStart;
      state.lapTimes.push(lapTime);
      if (lapTime < state.bestLap) state.bestLap = lapTime;
      state.lapStart = state.time;
      state.lap = lap;
      events |= EVENT_LAP;
      if (lap > RACE.laps && !state.finished) {
        state.finished = true;
        state.finishTime = state.time;
        state.player.finished = true;
        state.player.finishTime = state.time;
        state.phase = 'finished';
        events |= EVENT_FINISH;
      } else if (lap === RACE.laps) {
        state.flash = 'FINAL LAP';
        state.flashTime = 2.2;
      } else {
        state.flash = `LAP ${lap}`;
        state.flashTime = 1.8;
      }
    }
    updatePosition();
    return events;
  }

  reset(trackIndex);
  return {
    state,
    reset,
    step,
    trackName() {
      return TRACKS[state.trackIndex].name;
    },
    // Speed shown on the HUD, in km/h: top speed reads ~320.
    speedKmh() {
      return Math.round((state.player.speed / CAR.maxSpeed) * 320);
    },
  };
}

// Re-exported for the headless probe and the screenshot autopilot.
export { STEP };
