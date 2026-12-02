// Drawing only: the race state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. The road is a
// classic segment projection: each segment projects its two ends from the
// camera, nearer segments clip the ones behind them over hills, and sprites
// and rival cars paint far-to-near on top.
import { CAR, FONT, FONT_DISPLAY, PALETTE, RACE, ROAD, TRACKS, VIEW } from './config.js';
import { clamp, formatTime } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
const CAR_WORLD_W = ROAD.roadWidth * 0.52;

function rrect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function project(point, cameraX, cameraY, cameraZ) {
  point.camera.x = point.world.x - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = ROAD.cameraDepth / point.camera.z;
  point.screen.x = Math.round(VIEW.width / 2 + point.screen.scale * point.camera.x * (VIEW.width / 2));
  point.screen.y = Math.round(VIEW.height / 2 - point.screen.scale * point.camera.y * (VIEW.height / 2));
  point.screen.w = Math.round(point.screen.scale * ROAD.roadWidth * (VIEW.width / 2));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  let skyGrad = null;
  let skyKey = '';

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, font = FONT, bold = false) {
    const key = `${size}|${font}|${bold}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${font}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function poly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSky(track, distance) {
    const key = track.id;
    if (skyKey !== key) {
      skyKey = key;
      skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW.height * 0.62);
      skyGrad.addColorStop(0, track.skyTop);
      skyGrad.addColorStop(1, track.skyBottom);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height * 0.62);
    // Low sun / moon with a glow.
    const sunX = VIEW.width * 0.72;
    const sunY = VIEW.height * 0.26;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
    glow.addColorStop(0, track.sun);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
    ctx.fillStyle = track.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
    ctx.fill();
    // Skyline silhouette, drifting slowly with distance for parallax.
    const shift = (distance * 0.004) % 260;
    ctx.fillStyle = 'rgba(6, 8, 20, 0.85)';
    for (let i = -1; i < 7; i += 1) {
      const bx = i * 260 - shift;
      const bh = 60 + ((i * 53) % 90);
      ctx.fillRect(bx, VIEW.height * 0.62 - bh, 200, bh);
      // A few lit windows.
      ctx.fillStyle = track.id === 'neoncity' ? '#37e6ff' : '#ffd166';
      for (let w = 0; w < 5; w += 1) {
        if ((i * 7 + w * 3) % 3 === 0) ctx.fillRect(bx + 20 + w * 34, VIEW.height * 0.62 - bh + 18 + ((w * 29) % 40), 10, 12);
      }
      ctx.fillStyle = 'rgba(6, 8, 20, 0.85)';
    }
  }

  function renderSegment(segment, track) {
    const p1 = segment.p1.screen;
    const p2 = segment.p2.screen;
    const x1 = p1.x - p1.w;
    const x2 = p1.x + p1.w;
    const x3 = p2.x + p2.w;
    const x4 = p2.x - p2.w;
    const light = segment.color === 'light';
    // Ground.
    ctx.fillStyle = light ? track.groundLight : track.groundDark;
    ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);
    // Rumble strips.
    const r1 = p1.w / 5;
    const r2 = p2.w / 5;
    poly(x1 - r1, p1.y, x1, p1.y, x4, p2.y, x4 - r2, p2.y, light ? track.rumbleLight : track.rumbleDark);
    poly(x2 + r1, p1.y, x2, p1.y, x3, p2.y, x3 + r2, p2.y, light ? track.rumbleLight : track.rumbleDark);
    // Road.
    poly(x1, p1.y, x2, p1.y, x3, p2.y, x4, p2.y, light ? track.roadLight : track.roadDark);
    // Lane markers.
    if (light) {
      const laneW1 = (p1.w * 2) / 48;
      const laneW2 = (p2.w * 2) / 48;
      for (let lane = 1; lane < ROAD.lanes; lane += 1) {
        const lx1 = p1.x - p1.w + ((p1.w * 2 * lane) / ROAD.lanes);
        const lx2 = p2.x - p2.w + ((p2.w * 2 * lane) / ROAD.lanes);
        poly(lx1 - laneW1, p1.y, lx1 + laneW1, p1.y, lx2 + laneW2, p2.y, lx2 - laneW2, p2.y, track.lane);
      }
    }
    // The finish line: a checkered band across the road on segment 0.
    if (segment.index === 0) {
      const squares = 12;
      for (let s = 0; s < squares; s += 1) {
        const sx1 = x1 + ((x2 - x1) * s) / squares;
        const sx2 = x1 + ((x2 - x1) * (s + 1)) / squares;
        const sy1 = x4 + ((x3 - x4) * s) / squares;
        const sy2 = x4 + ((x3 - x4) * (s + 1)) / squares;
        poly(sx1, p1.y, sx2, p1.y, sy2, p2.y, sy1, p2.y, s % 2 === 0 ? '#f5f0e6' : '#111111');
      }
    }
    // Fog: far segments fade into the track's fog colour. segment.fog is 1
    // up close and ~0 at the draw distance, so the overlay alpha is 1 - fog.
    if (segment.fog < 0.99) {
      ctx.globalAlpha = 1 - segment.fog;
      ctx.fillStyle = track.fog;
      ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);
      ctx.globalAlpha = 1;
    }
  }

  function drawCarSprite(x, bottomY, w, color, roof, opts) {
    const h = w * 0.52;
    const name = opts.name || '';
    const brake = opts.brake || false;
    const boost = opts.boost || false;
    const isPlayer = opts.isPlayer || false;
    // Shadow + underglow.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, bottomY - h * 0.02, w * 0.52, h * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isPlayer) {
      const glow = ctx.createRadialGradient(x, bottomY, 4, x, bottomY, w * 0.7);
      glow.addColorStop(0, 'rgba(0,229,255,0.35)');
      glow.addColorStop(1, 'rgba(0,229,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - w * 0.7, bottomY - h * 0.4, w * 1.4, h * 0.5);
    }
    // Boost flames.
    if (boost) {
      const flick = 0.7 + Math.random() * 0.5;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.16, bottomY - h * 0.08);
      ctx.lineTo(x - w * 0.08, bottomY + h * 0.22 * flick);
      ctx.lineTo(x - w * 0.02, bottomY - h * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.02, bottomY - h * 0.08);
      ctx.lineTo(x + w * 0.1, bottomY + h * 0.2 * flick);
      ctx.lineTo(x + w * 0.16, bottomY - h * 0.08);
      ctx.closePath();
      ctx.fill();
    }
    // Wheels.
    ctx.fillStyle = '#0a0a0f';
    rrect(ctx, x - w * 0.52, bottomY - h * 0.3, w * 0.12, h * 0.3, w * 0.02);
    ctx.fill();
    rrect(ctx, x + w * 0.4, bottomY - h * 0.3, w * 0.12, h * 0.3, w * 0.02);
    ctx.fill();
    // Body.
    const bodyGrad = ctx.createLinearGradient(x, bottomY - h, x, bottomY);
    bodyGrad.addColorStop(0, color);
    bodyGrad.addColorStop(1, '#101018');
    ctx.fillStyle = bodyGrad;
    rrect(ctx, x - w * 0.5, bottomY - h * 0.62, w, h * 0.62, w * 0.06);
    ctx.fill();
    // Roof + rear window.
    ctx.fillStyle = roof;
    rrect(ctx, x - w * 0.3, bottomY - h * 0.98, w * 0.6, h * 0.4, w * 0.05);
    ctx.fill();
    ctx.fillStyle = '#0d1526';
    rrect(ctx, x - w * 0.24, bottomY - h * 0.92, w * 0.48, h * 0.26, w * 0.03);
    ctx.fill();
    // Spoiler.
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(x - w * 0.46, bottomY - h * 0.86, w * 0.92, h * 0.06);
    ctx.fillRect(x - w * 0.4, bottomY - h * 0.82, w * 0.05, h * 0.1);
    ctx.fillRect(x + w * 0.35, bottomY - h * 0.82, w * 0.05, h * 0.1);
    // Tail lights: bright red under braking.
    ctx.fillStyle = brake ? '#ff2e2e' : '#a11212';
    rrect(ctx, x - w * 0.44, bottomY - h * 0.34, w * 0.2, h * 0.09, w * 0.02);
    ctx.fill();
    rrect(ctx, x + w * 0.24, bottomY - h * 0.34, w * 0.2, h * 0.09, w * 0.02);
    ctx.fill();
    if (brake) {
      ctx.fillStyle = 'rgba(255,46,46,0.35)';
      ctx.beginPath();
      ctx.ellipse(x - w * 0.34, bottomY - h * 0.3, w * 0.16, h * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + w * 0.34, bottomY - h * 0.3, w * 0.16, h * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rival name tag.
    if (name) {
      ctx.font = `700 ${Math.max(11, w * 0.09)}px ${FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(name, x, bottomY - h * 1.08);
    }
  }

  function drawRoadsideSprite(sprite, segment, track, steerLean) {
    const p = segment.p1.screen;
    const scale = p.scale;
    const destX = p.x + scale * sprite.offset * ROAD.roadWidth * (VIEW.width / 2);
    const destY = p.y;
    if (sprite.type === 'lamp') {
      const h = 9000 * scale * (VIEW.width / 2) * 0.12;
      const w = Math.max(2, h * 0.06);
      ctx.strokeStyle = '#1c2438';
      ctx.lineWidth = Math.max(2, w);
      ctx.beginPath();
      ctx.moveTo(destX, destY);
      ctx.lineTo(destX, destY - h);
      ctx.stroke();
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc(destX, destY - h, Math.max(3, w * 1.1), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,230,109,0.18)';
      ctx.beginPath();
      ctx.arc(destX, destY - h, Math.max(6, w * 3.2), 0, Math.PI * 2);
      ctx.fill();
    } else if (sprite.type === 'billboard') {
      const w = 5200 * scale * (VIEW.width / 2) * 0.12;
      const h = w * 0.42;
      ctx.fillStyle = '#0c1020';
      ctx.fillRect(destX - w / 2, destY - h - w * 0.5, w, h);
      ctx.strokeStyle = '#37e6ff';
      ctx.lineWidth = Math.max(1.5, w * 0.02);
      ctx.strokeRect(destX - w / 2, destY - h - w * 0.5, w, h);
      ctx.fillStyle = '#37e6ff';
      ctx.font = `700 ${Math.max(8, w * 0.11)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(sprite.text, destX, destY - h * 0.55 - w * 0.5 + w * 0.05);
      ctx.fillStyle = '#1c2438';
      ctx.fillRect(destX - w * 0.02, destY - w * 0.5, w * 0.04, w * 0.5);
    } else if (sprite.type === 'chevron') {
      const s = 2600 * scale * (VIEW.width / 2) * 0.12;
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath();
      ctx.moveTo(destX - s * 0.4, destY - s * 1.5);
      ctx.lineTo(destX + s * 0.4, destY - s * 1.5);
      ctx.lineTo(destX + s * 0.4, destY - s * 0.5);
      ctx.lineTo(destX - s * 0.4, destY - s * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.font = `700 ${Math.max(8, s * 0.5)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(sprite.flip ? '<<<' : '>>>', destX, destY - s * 0.72);
    } else if (sprite.type === 'palm') {
      const h = 7000 * scale * (VIEW.width / 2) * 0.12;
      ctx.strokeStyle = '#0e1a12';
      ctx.lineWidth = Math.max(2, h * 0.05);
      ctx.beginPath();
      ctx.moveTo(destX, destY);
      ctx.quadraticCurveTo(destX + h * 0.1, destY - h * 0.6, destX + h * 0.05, destY - h);
      ctx.stroke();
      ctx.fillStyle = '#12351f';
      for (let f = 0; f < 5; f += 1) {
        const a = (-0.4 - f * 0.55) * Math.PI;
        ctx.beginPath();
        ctx.ellipse(destX + h * 0.05 + Math.cos(a) * h * 0.22, destY - h + Math.sin(a) * h * 0.12, h * 0.24, h * 0.07, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sprite.type === 'tower') {
      const h = 15000 * scale * (VIEW.width / 2) * 0.12;
      const w = h * 0.28;
      ctx.fillStyle = '#0a0f1e';
      ctx.fillRect(destX - w / 2, destY - h, w, h);
      ctx.fillStyle = '#37e6ff';
      for (let r = 0; r < 6; r += 1) {
        if ((r * 7 + sprite.offset * 13) % 3 === 0) ctx.fillRect(destX - w / 2 + w * 0.18, destY - h + r * (h / 7) + 4, w * 0.2, h * 0.07);
        if ((r * 5 + 2) % 4 === 0) ctx.fillRect(destX + w * 0.1, destY - h + r * (h / 7) + 4, w * 0.2, h * 0.07);
      }
    } else if (sprite.type === 'rock') {
      const h = 5000 * scale * (VIEW.width / 2) * 0.12;
      ctx.fillStyle = '#2a1218';
      ctx.beginPath();
      ctx.moveTo(destX - h * 0.5, destY);
      ctx.lineTo(destX - h * 0.1, destY - h);
      ctx.lineTo(destX + h * 0.3, destY - h * 0.6);
      ctx.lineTo(destX + h * 0.55, destY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4d2e';
      ctx.beginPath();
      ctx.moveTo(destX - h * 0.1, destY - h);
      ctx.lineTo(destX + h * 0.05, destY - h * 0.72);
      ctx.lineTo(destX + h * 0.18, destY - h);
      ctx.closePath();
      ctx.fill();
    } else if (sprite.type === 'gantry') {
      const h = 9000 * scale * (VIEW.width / 2) * 0.12;
      const halfW = p.w * 1.25;
      ctx.fillStyle = '#11141f';
      ctx.fillRect(p.x - halfW, p.y - h, halfW * 0.08, h);
      ctx.fillRect(p.x + halfW * 0.92, p.y - h, halfW * 0.08, h);
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(p.x - halfW, p.y - h, halfW * 2, h * 0.16);
      ctx.fillStyle = '#111111';
      const squares = 14;
      for (let s = 0; s < squares; s += 1) {
        if (s % 2 === 0) ctx.fillRect(p.x - halfW + ((halfW * 2 * s) / squares), p.y - h, (halfW * 2) / squares, h * 0.16);
      }
      ctx.fillStyle = '#00e5ff';
      ctx.font = `700 ${Math.max(9, h * 0.09)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('NEON VELOCITY', p.x, p.y - h * 0.28);
    }
    void steerLean;
  }

  function drawNitroCanister(segment, x) {
    const p = segment.p1.screen;
    const scale = p.scale;
    const destX = p.x + scale * x * ROAD.roadWidth * (VIEW.width / 2);
    const size = 1500 * scale * (VIEW.width / 2) * 0.12;
    if (size < 3) return;
    const bob = Math.sin(Date.now() / 300 + segment.index) * size * 0.08;
    const destY = p.y - size * 0.5 + bob;
    ctx.fillStyle = 'rgba(0,229,255,0.25)';
    ctx.beginPath();
    ctx.arc(destX, destY, size * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#00e5ff';
    rrect(ctx, destX - size * 0.32, destY - size * 0.55, size * 0.64, size * 1.1, size * 0.12);
    ctx.fill();
    ctx.fillStyle = '#083344';
    ctx.fillRect(destX - size * 0.32, destY - size * 0.1, size * 0.64, size * 0.2);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(7, size * 0.5)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('N', destX, destY + size * 0.42);
  }

  // Cars on the road this frame, attached to their segments by the renderer
  // itself (the world only tracks distances). Cleared again next frame.
  let carSegments = [];
  function attachCars(state) {
    for (const segment of carSegments) segment.cars.length = 0;
    carSegments = [];
    const track = state.track;
    for (const rival of state.rivals) {
      const segment = track.findSegment(rival.distance);
      segment.cars.push(rival);
      carSegments.push(segment);
    }
  }

  function drawRoad(state, steerLean) {
    const track = state.track;
    const player = state.player;
    attachCars(state);
    const segments = track.segments;
    const baseSegment = track.findSegment(player.distance + ROAD.cameraHeight * ROAD.cameraDepth);
    const basePercent = ((player.distance + ROAD.cameraHeight * ROAD.cameraDepth) % ROAD.segmentLength) / ROAD.segmentLength;
    const playerSegment = track.findSegment(player.distance);
    const playerX = player.x * ROAD.roadWidth;
    const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * basePercent;
    let maxy = VIEW.height;
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);
    const startIndex = baseSegment.index;

    for (let n = 0; n < ROAD.drawDistance; n += 1) {
      const segment = segments[(startIndex + n) % segments.length];
      const looped = segment.index < startIndex;
      segment.fog = Math.exp(-ROAD.fogDensity * (n / ROAD.drawDistance) * (n / ROAD.drawDistance));
      segment.clip = maxy;
      // The camera sits at the player's position within the current lap; a
      // segment that wrapped past the start line is measured from one lap
      // later, so its world z stays ahead of the camera on every lap.
      const lapPosition = (player.distance + ROAD.cameraHeight * ROAD.cameraDepth) % track.trackLength;
      const cameraZ = lapPosition - (looped ? track.trackLength : 0);
      project(segment.p1, playerX - x, ROAD.cameraHeight + playerY, cameraZ);
      project(segment.p2, playerX - x - dx, ROAD.cameraHeight + playerY, cameraZ);
      x += dx;
      dx += segment.curve;
      if (segment.p1.camera.z <= ROAD.cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW.width, maxy);
      ctx.clip();
      renderSegment(segment, track.def);
      ctx.restore();
      maxy = segment.p1.screen.y;
    }

    // Sprites and cars, far to near.
    for (let n = ROAD.drawDistance - 1; n > 0; n -= 1) {
      const segment = segments[(startIndex + n) % segments.length];
      const p1 = segment.p1.screen;
      if (segment.p1.camera.z <= ROAD.cameraDepth || p1.y >= segment.clip) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW.width, segment.clip);
      ctx.clip();
      for (const sprite of segment.sprites) drawRoadsideSprite(sprite, segment, track.def, steerLean);
      if (segment.nitro !== null && !state.collected.has(segment.index)) drawNitroCanister(segment, segment.nitro);
      for (const car of segment.cars) {
        const carX = p1.x + p1.scale * car.x * ROAD.roadWidth * (VIEW.width / 2);
        const carW = p1.scale * CAR_WORLD_W * (VIEW.width / 2);
        if (carW < 4) continue;
        drawCarSprite(carX, p1.y, carW, car.def.color, car.def.roof, { name: car.def.name, brake: car.braking });
      }
      ctx.restore();
    }
  }

  function drawPlayerCar(state, steer, braking) {
    const player = state.player;
    const w = 300 + (player.speed / CAR.maxSpeed) * 26;
    const lean = steer * 14;
    const bounce = Math.sin(Date.now() / 90) * (player.speed / CAR.maxSpeed) * 1.5;
    const x = VIEW.width / 2 + lean;
    const y = VIEW.height - 8 + bounce;
    drawCarSprite(x, y, w, '#00e5ff', '#083344', {
      isPlayer: true,
      brake: braking,
      boost: player.boostTime > 0,
    });
  }

  function drawSpeedLines(state) {
    const player = state.player;
    if (player.boostTime <= 0 && player.speed / CAR.maxSpeed < 0.75) return;
    const alpha = player.boostTime > 0 ? 0.5 : 0.22;
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i += 1) {
      const side = i % 2 === 0 ? 0 : 1;
      const y = 60 + ((i * 97 + Date.now() / 6) % 600);
      const len = 40 + (i % 5) * 22;
      const x = side === 0 ? 30 + (i % 4) * 46 : VIEW.width - 30 - (i % 4) * 46;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (side === 0 ? -len : len) * 0.4, y + len * 0.28);
      ctx.stroke();
    }
  }

  function drawHud(state, ui) {
    const player = state.player;
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap + time.
    ctx.fillStyle = PALETTE.hudShadow;
    ctx.fillRect(16, 14, 250, 84);
    text(`LAP ${Math.min(state.lap, RACE.laps)}/${RACE.laps}`, 30, 46, 30, PALETTE.text, 'left', FONT_DISPLAY, true);
    text(`TIME ${formatTime(state.time)}`, 30, 78, 20, PALETTE.muted, 'left');
    text(state.bestLap === Infinity ? 'BEST --:--.--' : `BEST ${formatTime(state.bestLap)}`, 30, 96, 16, PALETTE.muted, 'left');
    // Top-centre: position.
    text(ORDINAL[state.position - 1] || `${state.position}th`, VIEW.width / 2, 62, 52, state.position === 1 ? PALETTE.gold : PALETTE.text, 'center', FONT_DISPLAY, true);
    text(`of ${RACE.rivals + 1}`, VIEW.width / 2, 92, 16, PALETTE.muted, 'center');
    // Top-right: speed + nitro.
    ctx.fillStyle = PALETTE.hudShadow;
    ctx.fillRect(VIEW.width - 266, 14, 250, 84);
    text(`${ui.speedKmh}`, VIEW.width - 30, 58, 44, PALETTE.text, 'right', FONT_DISPLAY, true);
    text('km/h', VIEW.width - 32, 84, 16, PALETTE.muted, 'right');
    for (let i = 0; i < CAR.maxNitro; i += 1) {
      ctx.fillStyle = i < player.nitro ? PALETTE.boost : 'rgba(255,255,255,0.18)';
      rrect(ctx, VIEW.width - 250 + i * 34, 66, 28, 14, 4);
      ctx.fill();
    }
    text('NITRO [SHIFT]', VIEW.width - 250, 58, 13, PALETTE.muted, 'left');
    // Top-centre, under the position: race progress with every car's dot.
    // (It lives here, not at the bottom, so it never covers the player's car.)
    const barX = VIEW.width / 2 - 220;
    const barY = 116;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rrect(ctx, barX - 10, barY - 12, 460, 26, 13);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(barX, barY, 440, 3);
    const progress = (car) => {
      const lap = car.finished ? RACE.laps : Math.min(car.lap, RACE.laps);
      const inLap = ((car.distance % state.track.trackLength) + state.track.trackLength) % state.track.trackLength;
      return ((lap - 1) + inLap / state.track.trackLength) / RACE.laps;
    };
    for (const rival of state.rivals) {
      ctx.fillStyle = rival.def.color;
      ctx.beginPath();
      ctx.arc(barX + progress(rival) * 440, barY + 1, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(barX + progress(player) * 440, barY + 1, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(barX + progress(player) * 440, barY + 1, 11, 0, Math.PI * 2);
    ctx.stroke();
    // Off-road warning.
    if (player.offRoad && !state.finished) {
      text('OFF ROAD — SLOWING', VIEW.width / 2, VIEW.height - 64, 22, '#ffb02e', 'center', FONT, true);
    }
    // Flash text (LAP 2, FINAL LAP).
    if (state.flashTime > 0 && state.flash) {
      ctx.globalAlpha = clamp(state.flashTime, 0, 1);
      text(state.flash, VIEW.width / 2, VIEW.height * 0.38, 64, PALETTE.gold, 'center', FONT_DISPLAY, true);
      ctx.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 36 + 70;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    rrect(ctx, x, y, width, height, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(title, VIEW.width / 2, y + 74, 46, accent || PALETTE.text, 'center', FONT_DISPLAY, true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 126 + i * 36, 21, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 30, 22, PALETTE.gold, 'center');
  }

  function drawTitle(state, ui) {
    const track = TRACKS[ui.trackIndex];
    drawSky(track, state.player.distance);
    ctx.fillStyle = track.groundDark;
    ctx.fillRect(0, VIEW.height * 0.62, VIEW.width, VIEW.height * 0.38);
    text('NEON', VIEW.width / 2, 132, 84, '#00e5ff', 'center', FONT_DISPLAY, true);
    text('VELOCITY', VIEW.width / 2, 208, 84, '#ff2e88', 'center', FONT_DISPLAY, true);
    text('3 laps · 5 rivals · nitro on the road — brake late, win big', VIEW.width / 2, 246, 20, PALETTE.muted, 'center');
    // Track cards.
    const cardW = 300;
    const gap = 28;
    const total = cardW * 3 + gap * 2;
    const startX = (VIEW.width - total) / 2;
    ui.trackCards = [];
    for (let i = 0; i < TRACKS.length; i += 1) {
      const t = TRACKS[i];
      const cx = startX + i * (cardW + gap);
      const cy = 300;
      const selected = i === ui.trackIndex;
      ctx.fillStyle = selected ? 'rgba(0,229,255,0.16)' : PALETTE.panel;
      rrect(ctx, cx, cy, cardW, 190, 14);
      ctx.fill();
      ctx.strokeStyle = selected ? '#00e5ff' : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 3 : 2;
      ctx.stroke();
      text(`${i + 1}`, cx + 18, cy + 40, 20, PALETTE.muted, 'left', FONT_DISPLAY, true);
      text(t.name, cx + 18, cy + 78, 27, PALETTE.text, 'left', FONT_DISPLAY, true);
      text(t.tag, cx + 18, cy + 108, 16, PALETTE.muted, 'left');
      text(t.difficulty, cx + 18, cy + 140, 16, t.difficulty === 'HARD' ? '#ff3b30' : t.difficulty === 'MEDIUM' ? '#ffb02e' : '#34c759', 'left', FONT, true);
      const best = ui.bestTimes[i];
      text(best ? `BEST ${formatTime(best)}` : 'NO TIME YET', cx + 18, cy + 168, 15, PALETTE.muted, 'left');
      ui.trackCards.push({ x: cx, y: cy, w: cardW, h: 190, index: i });
    }
    text('Pick a track: click a card or press 1 · 2 · 3 — then SPACE to race', VIEW.width / 2, 540, 20, PALETTE.text, 'center');
    text('Steer ← → or A D · Accelerate ↑ / W (auto) · Brake ↓ / S · Nitro SHIFT · Pause P · Mute M', VIEW.width / 2, 574, 17, PALETTE.muted, 'center');
    text('Grab the glowing N canisters for nitro. Stay on the road — the dirt is slow.', VIEW.width / 2, 602, 17, PALETTE.muted, 'center');
  }

  function drawCountdown(state, ui) {
    const count = Math.ceil(state.countdown);
    text(count > 0 ? String(count) : 'GO!', VIEW.width / 2, VIEW.height * 0.42, 150, count > 0 ? '#ff3b30' : PALETTE.good, 'center', FONT_DISPLAY, true);
    text(`${TRACKS[ui.trackIndex].name} · ${RACE.laps} laps · you start ${ORDINAL[RACE.rivals]}`, VIEW.width / 2, VIEW.height * 0.42 + 56, 22, PALETTE.text, 'center');
  }

  function drawOver(state, ui) {
    const pos = state.position;
    const lines = [
      `Finished ${ORDINAL[pos - 1]} of ${RACE.rivals + 1} on ${TRACKS[ui.trackIndex].name}`,
      `Total time ${formatTime(state.finishTime)} · Best lap ${formatTime(state.bestLap)}`,
      state.lapTimes.map((t, i) => `Lap ${i + 1} ${formatTime(t)}`).join('   '),
      pos === 1 ? 'You won the race. The city is yours tonight.' : pos <= 3 ? 'On the podium. One cleaner lap and it is yours.' : 'Beat the field next time — brake later into the hairpins.',
    ];
    drawPanel(pos === 1 ? 'YOU WIN!' : 'RACE OVER', lines, 'Press R or SPACE to race again · 1/2/3 to switch track', pos === 1 ? PALETTE.gold : PALETTE.text);
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen. */
  function draw(state, screen, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050514';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const track = state.track.def;
    if (screen === SCREEN_TITLE) {
      drawTitle(state, ui);
      return;
    }
    drawSky(track, state.player.distance);
    drawRoad(state, ui.steer || 0);
    drawPlayerCar(state, ui.steer || 0, ui.braking || false);
    drawSpeedLines(state);
    if (screen === SCREEN_COUNTDOWN) {
      drawHud(state, ui);
      drawCountdown(state, ui);
    } else if (screen === SCREEN_PLAY) {
      drawHud(state, ui);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, ui);
      drawPanel('PAUSED', ['The race waits for you.', ''], 'Press P to resume · R to restart');
    } else if (screen === SCREEN_OVER) {
      drawHud(state, ui);
      drawOver(state, ui);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
