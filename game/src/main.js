// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// countdown, play, paused and race over.
//
// ?seed=N fixes the track decorations and rival behaviour. ?shot=title|race|
// boost|over (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CAR, RACE, STEP, TRACKS } from './config.js';
import {
  EVENT_BOOST, EVENT_BUMP, EVENT_COUNT, EVENT_FINISH, EVENT_GO, EVENT_LAP,
  EVENT_PICKUP, createRace,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_NITRO, ACTION_PAUSE, ACTION_RESTART,
  createInput,
} from './input.js';
import {
  SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

function readBestTimes() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return TRACKS.map((track) => (typeof parsed[track.id] === 'number' ? parsed[track.id] : null));
  } catch {
    return TRACKS.map(() => null);
  }
}

function saveBestTime(trackIndex, seconds) {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const id = TRACKS[trackIndex].id;
    if (typeof parsed[id] !== 'number' || seconds < parsed[id]) {
      parsed[id] = seconds;
      window.localStorage.setItem(BEST_KEY, JSON.stringify(parsed));
    }
  } catch { /* best times are a nicety, never fatal */ }
}

function runShot(name) {
  const race = createRace(0, seed);
  const scene = stageShot(name, race);
  window.__race = race;
  const ui = {
    trackIndex: race.state.trackIndex,
    bestTimes: readBestTimes(),
    speedKmh: race.speedKmh(),
    steer: 0,
    braking: false,
  };
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let trackIndex = 0;
  let bestTimes = readBestTimes();
  let race = createRace(trackIndex, seed);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let trackCards = [];
  window.__race = race;

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each lap.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race.reset(trackIndex);
    window.__race = race;
    accumulator = 0;
    screen = SCREEN_COUNTDOWN;
    announce(`${TRACKS[trackIndex].name}. 3 laps. Get ready.`);
  }

  function endRace() {
    screen = SCREEN_OVER;
    saveBestTime(trackIndex, race.state.finishTime);
    bestTimes = readBestTimes();
    audio.fanfare();
    announce(`Race over. Finished ${race.state.position} of ${RACE.rivals + 1}. Time ${race.state.finishTime.toFixed(2)} seconds.`);
  }

  function handleEvents(events) {
    if (events & EVENT_COUNT) audio.countBeep(false);
    if (events & EVENT_GO) audio.countBeep(true);
    if (events & EVENT_LAP) {
      audio.checkpoint();
      announce(`Lap ${race.state.lap} of ${RACE.laps}.`);
    }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_BOOST) audio.boost();
    if (events & EVENT_BUMP) {
      audio.bump();
      announce('Contact with a rival.');
    }
    if (events & EVENT_FINISH) endRace();
  }

  // Convert a click in client pixels to logical 1280x720 coordinates.
  function toLogical(clientX, clientY) {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    const offsetX = (window.innerWidth - 1280 * scale) / 2;
    const offsetY = (window.innerHeight - 720 * scale) / 2;
    return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One take of the one-shot presses per frame; every branch below reads
    // this same value, so a press is never lost and never counted twice.
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      announce(audio.isMuted() ? 'Muted.' : 'Sound on.');
    }

    if (screen === SCREEN_TITLE) {
      const picked = input.takeTrackPick();
      if (picked >= 0 && picked < TRACKS.length) trackIndex = picked;
      const click = input.takeClick();
      if (click) {
        const logical = toLogical(click.x, click.y);
        for (const card of trackCards) {
          if (logical.x >= card.x && logical.x <= card.x + card.w && logical.y >= card.y && logical.y <= card.y + card.h) {
            trackIndex = card.index;
          }
        }
      }
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        startRace();
      }
      accumulator = 0;
    } else if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (actions & ACTION_RESTART) {
        startRace();
      }
      accumulator = 0;
    } else if (screen === SCREEN_OVER) {
      const picked = input.takeTrackPick();
      if (picked >= 0 && picked < TRACKS.length) {
        trackIndex = picked;
        startRace();
      } else if (actions & (ACTION_CONFIRM | ACTION_RESTART)) {
        audio.unlock();
        startRace();
      }
      accumulator = 0;
    } else if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      accumulator = 0;
    } else {
      // Auto-accelerate: the car always drives; the player steers, brakes
      // and boosts. A nitro press applies to the first step of this frame.
      let nitro = Boolean(actions & ACTION_NITRO);
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        const controls = {
          steer: input.steer(),
          throttle: true,
          brake: input.brake(),
          nitro,
        };
        nitro = false;
        const events = race.step(STEP, controls);
        handleEvents(events);
        if (race.state.phase === 'race' && screen === SCREEN_COUNTDOWN) screen = SCREEN_PLAY;
        accumulator -= STEP;
        if (race.state.phase === 'finished') {
          accumulator = 0;
          break;
        }
      }
    }

    const ui = {
      trackIndex,
      bestTimes,
      speedKmh: race.speedKmh(),
      steer: input.steer(),
      braking: input.brake(),
    };
    renderer.draw(race.state, screen, ui);
    // The title screen's track cards are drawn by the renderer; remember
    // their rectangles so clicks on them pick a track.
    if (ui.trackCards) trackCards = ui.trackCards;
    audio.drive(
      race.state.player.speed / CAR.maxSpeed,
      race.state.player.boostTime > 0,
      race.state.player.skidding,
      screen === SCREEN_PLAY,
    );
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_PLAY || screen === SCREEN_COUNTDOWN)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Velocity. Pick a track, then press Space to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
