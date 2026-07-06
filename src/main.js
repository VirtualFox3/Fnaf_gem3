import * as THREE from '../lib/three.module.js';
import { buildWorld, ROOM_DEFS } from './world.js';
import { makeFreddy, makeBonnie, makeChica, makeFoxy } from './models.js';
import { Game } from './game.js';
import { audio } from './audio.js';

// ------------------------------------------------------------- renderer
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030306);
scene.add(new THREE.AmbientLight(0x353045, 0.9));

const { rooms, office, scareRoom } = buildWorld(scene);

// office view camera
const officeCam = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 40);
officeCam.position.set(0, 1.65, 1.9);
officeCam.rotation.order = 'YXZ';

const scareCam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 40);

window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  for (const cam of [officeCam, scareCam, ...Object.values(rooms).map(r => r.cam)]) {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  }
});
for (const r of Object.values(rooms)) { r.cam.aspect = innerWidth / innerHeight; r.cam.updateProjectionMatrix(); }

// ------------------------------------------------------------ characters
const charMeshes = {
  freddy: makeFreddy(), bonnie: makeBonnie(), chica: makeChica(), foxy: makeFoxy(),
};
for (const m of Object.values(charMeshes)) scene.add(m);
const scareModels = {
  freddy: makeFreddy(), bonnie: makeBonnie(), chica: makeChica(), foxy: makeFoxy(),
};
for (const m of Object.values(scareModels)) { m.visible = false; scene.add(m); }

// -------------------------------------------------------------- DOM refs
const $ = (id) => document.getElementById(id);
const hud = $('hud'), staticCanvas = $('static'), sctx = staticCanvas.getContext('2d');
staticCanvas.width = 160; staticCanvas.height = 100;
const screens = { title: $('title'), nightintro: $('nightintro'), gameover: $('gameover'), sixam: $('sixam') };

function showScreen(name) {
  for (const [k, el] of Object.entries(screens)) el.style.display = k === name ? 'flex' : 'none';
}

// camera map buttons
const mapEl = $('map');
const mapButtons = {};
for (const [id, def] of Object.entries(ROOM_DEFS)) {
  const b = document.createElement('button');
  b.className = 'roombtn';
  b.textContent = def.name.split('—')[0].replace('CAM ', '');
  b.style.left = def.map[0] + '%';
  b.style.top = def.map[1] + '%';
  b.addEventListener('click', () => { if (state === 'night' && game.monitorUp) switchCam(id); });
  mapEl.appendChild(b);
  mapButtons[id] = b;
}

// ---------------------------------------------------------------- state
let state = 'title';          // title | intro | night | scare | gameover | sixam
let game = null;
let mouse = { x: 0, y: 0 };
let staticBurst = 0;          // extra static right after a cam switch
let scare = null;             // { who, t }
let scheduled = [];           // [{at, fn}] against clockSec
let clockSec = 0;
let eyesBlink = false;
let flipCooldown = 0;
let shakeT = 0;

const PROGRESS_KEY = 'fnaf-voxel-night';
const unlocked = () => Math.min(6, parseInt(localStorage.getItem(PROGRESS_KEY) || '1', 10));

function schedule(delay, fn) { scheduled.push({ at: clockSec + delay, fn }); }
function clearSchedule() { scheduled = []; }

// ------------------------------------------------------------------ menus
function refreshTitle() {
  $('btn-continue').textContent = `Continue — Night ${unlocked()}`;
  const nights = $('nights');
  nights.innerHTML = '';
  for (let n = 1; n <= 6; n++) {
    const b = document.createElement('button');
    b.textContent = n === 6 ? '★6' : String(n);
    b.disabled = n > unlocked();
    b.addEventListener('click', () => startNight(n));
    nights.appendChild(b);
  }
}

$('btn-continue').addEventListener('click', () => startNight(unlocked()));
$('btn-new').addEventListener('click', () => startNight(1));
$('btn-retry').addEventListener('click', () => startNight(game ? game.night : 1));
$('btn-menu1').addEventListener('click', toTitle);
$('btn-menu2').addEventListener('click', toTitle);
$('btn-next').addEventListener('click', () => startNight(Math.min(6, game.night + 1)));

function toTitle() {
  state = 'title';
  audio.stopAllLoops();
  hud.style.display = 'none';
  refreshTitle();
  showScreen('title');
}

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
function startNight(night) {
  audio.ensure();
  audio.stopAllLoops();
  clearSchedule();
  game = new Game(night);
  window.game = game; // handy for tinkering in the console
  scare = null;
  eyesBlink = false;
  state = 'intro';
  // reset visuals
  office.userData.doors.left.position.y = 5.1;
  office.userData.doors.right.position.y = 5.1;
  office.userData.freddyEyes.visible = false;
  setButtonColors();
  $('clock').querySelector('.n').textContent = `Night ${night}`;
  $('nightintro-n').textContent = `${ORDINALS[night - 1]} Night`;
  $('powerpct').textContent = '100';
  hud.style.display = 'none';
  showScreen('nightintro');
  $('hint').textContent = '';
  schedule(2.4, () => {
    state = 'night';
    showScreen('none');
    hud.style.display = 'block';
    audio.startAmbience();
    audio.startFan();
    if (night === 1) runHints();
  });
}

function runHints() {
  const tips = [
    'Hello? Hello, hello! Uh, welcome to your new summer job…',
    'Check the cameras with the bar below (or SPACE).',
    'If something is right outside, use the door lights (Q / E).',
    'Close the doors (A / D) only when you must — power is limited.',
    'Keep an eye on Pirate Cove. Foxy hates being ignored… and being watched.',
  ];
  tips.forEach((t, i) => schedule(3 + i * 7, () => {
    if (state !== 'night' || game.night !== 1) return;
    const h = $('hint');
    h.textContent = t;
    h.style.opacity = 1;
    schedule(6, () => { h.style.opacity = 0; });
  }));
}

// ------------------------------------------------------------- controls
// Desktop: the office view follows the mouse position. Touch (iPad etc.):
// drag anywhere to pan; taps still hit the 3D buttons via raycast.
let lastPointerType = 'mouse';
const touchDrag = { active: false, id: -1, lastX: 0, lastY: 0 };

window.addEventListener('mousemove', (e) => {
  if (touchDrag.active) return;
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
});

window.addEventListener('pointerdown', (e) => {
  lastPointerType = e.pointerType;
  if (e.pointerType !== 'mouse') {
    touchDrag.active = true;
    touchDrag.id = e.pointerId;
    touchDrag.lastX = e.clientX;
    touchDrag.lastY = e.clientY;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!touchDrag.active || e.pointerId !== touchDrag.id) return;
  // drag pans the view: full-screen swipe ≈ full pan range
  mouse.x = Math.max(-1, Math.min(1, mouse.x - (e.clientX - touchDrag.lastX) * 2.2 / innerWidth));
  mouse.y = Math.max(-1, Math.min(1, mouse.y - (e.clientY - touchDrag.lastY) * 2.2 / innerHeight));
  touchDrag.lastX = e.clientX;
  touchDrag.lastY = e.clientY;
});

const endDrag = (e) => { if (e.pointerId === touchDrag.id) { touchDrag.active = false; touchDrag.id = -1; } };
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

const raycaster = new THREE.Raycaster();
window.addEventListener('pointerdown', (e) => {
  if (state !== 'night' || game.monitorUp || game.poweredOut) return;
  raycaster.setFromCamera(new THREE.Vector2(
    (e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1
  ), officeCam);
  const hits = raycaster.intersectObjects(office.userData.buttons, false);
  if (hits.length) {
    const { type, side } = hits[0].object.userData.action;
    if (type === 'door') game.toggleDoor(side);
    else game.toggleLight(side);
  }
});

window.addEventListener('keydown', (e) => {
  if (state !== 'night') return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); tryFlip(); }
  else if (k === 'a') game.toggleDoor('left');
  else if (k === 'd') game.toggleDoor('right');
  else if (k === 'q') game.toggleLight('left');
  else if (k === 'e') game.toggleLight('right');
});

// desktop flips on hover (like FNAF); touch flips on tap
$('fliparea').addEventListener('mouseenter', () => { if (lastPointerType === 'mouse') tryFlip(); });
$('fliparea').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') tryFlip(); });

function tryFlip() {
  if (state !== 'night' || game.poweredOut || clockSec < flipCooldown) return;
  flipCooldown = clockSec + 0.45;
  game.setMonitor(!game.monitorUp);
}

function switchCam(id) {
  if (game.currentCam === id) return;
  game.currentCam = id;
  staticBurst = 0.35;
  audio.blip();
}

// -------------------------------------------------------------- events
function setButtonColors() {
  const u = office.userData;
  if (!game) return;
  u.leftDoorBtn.material.color.set(game.sideDisabled.left ? '#3a3a3a' : game.doors.left ? '#3ac96e' : '#8a2f2f');
  u.rightDoorBtn.material.color.set(game.sideDisabled.right ? '#3a3a3a' : game.doors.right ? '#3ac96e' : '#8a2f2f');
  u.leftLightBtn.material.color.set(game.sideDisabled.left ? '#3a3a3a' : game.lights.left ? '#f2e6b3' : '#8a8a94');
  u.rightLightBtn.material.color.set(game.sideDisabled.right ? '#3a3a3a' : game.lights.right ? '#f2e6b3' : '#8a8a94');
}

function handleEvents() {
  for (const ev of game.events.splice(0)) {
    switch (ev.type) {
      case 'door': audio.doorThud(); setButtonColors(); break;
      case 'lightToggle': setButtonColors(); break;
      case 'error': audio.errorBuzz(); break;
      case 'monitor':
        audio.blip();
        staticBurst = 0.4;
        if (ev.up) audio.startStatic(); else audio.stopStatic();
        audio.stopLightBuzz();
        setButtonColors();
        break;
      case 'move':
        if (['westhall', 'wcorner', 'easthall', 'ecorner'].includes(ev.room)) {
          audio.footsteps(3, 0.38, 0.16);
        }
        break;
      case 'atDoor': audio.footsteps(2, 0.35, 0.22); break;
      case 'retreat': audio.footsteps(3, 0.4, 0.14); break;
      case 'entered': audio.footsteps(3, 0.24, 0.3); setButtonColors(); break;
      case 'laugh': audio.laugh(); break;
      case 'clatter':
        if (game.monitorUp && game.currentCam === 'kitchen') audio.kitchenClatter();
        break;
      case 'foxyRun': audio.footsteps(8, 0.16, 0.35); break;
      case 'foxyBlocked': audio.knock(4); break;
      case 'jumpscare': doJumpscare(ev.who); break;
      case 'powerout': doPowerOut(); break;
      case 'win': doWin(); break;
    }
  }
}

function doPowerOut() {
  audio.stopAllLoops();
  audio.doorThud();
  setButtonColors();
  schedule(4, () => {
    if (state !== 'night' || !game.poweredOut || game.over) return;
    const dur = audio.toreador();
    office.userData.freddyEyes.visible = true;
    eyesBlink = true;
    schedule(dur + 1 + Math.random() * 3, () => {
      if (state !== 'night' || game.over) return;
      office.userData.freddyEyes.visible = false;
      eyesBlink = false;
      schedule(1 + Math.random() * 4, () => {
        if (state !== 'night' || game.over) return;
        game.over = true;
        doJumpscare('freddy');
      });
    });
  });
}

const SCARE_TIPS = {
  freddy: 'Freddy only strikes from the East Hall Corner — and in the dark.',
  bonnie: 'Bonnie was at your LEFT door. Flash the lights before flipping up the monitor.',
  chica: 'Chica was at your RIGHT door. Listen for clanging in the kitchen.',
  foxy: 'Foxy sprints when you stop checking the cameras. Watch Pirate Cove — or close the left door fast.',
};

function doJumpscare(who) {
  state = 'scare';
  game.over = true;
  clearSchedule();
  audio.stopAllLoops();
  audio.scream();
  hud.style.display = 'none';
  scare = { who, t: 0 };
  scareModels[who].visible = true;
  scareRoom.userData.light.intensity = 26;
  $('gameover-tip').textContent = SCARE_TIPS[who] || '';
  schedule(1.4, () => {
    scareModels[who].visible = false;
    scareRoom.userData.light.intensity = 0;
    state = 'gameover';
    showScreen('gameover');
  });
}

function doWin() {
  clearSchedule();
  state = 'sixam';
  audio.stopAllLoops();
  audio.chime();
  audio.cheer();
  hud.style.display = 'none';
  const next = Math.min(6, game.night + 1);
  if (next > unlocked()) localStorage.setItem(PROGRESS_KEY, String(next));
  $('sixam-p').textContent = game.night >= 6
    ? 'You survived the whole week. And then some. You\'re fired anyway.'
    : `You survived Night ${game.night}.`;
  $('btn-next').style.display = game.night >= 6 ? 'none' : '';
  showScreen('sixam');
}

// -------------------------------------------------- character placement
const V = new THREE.Vector3();
function placeCharacters(dt) {
  // hide all first; placement below re-shows
  for (const m of Object.values(charMeshes)) m.visible = false;

  for (const name of ['bonnie', 'chica', 'freddy']) {
    const c = game.chars[name];
    const mesh = charMeshes[name];
    if (c.inOffice) {
      const side = name === 'chica' || (name === 'freddy') ? 'right' : 'left';
      const sx = side === 'left' ? -2.4 : 2.4;
      mesh.position.set(sx, 0, 0.8);
      mesh.rotation.y = side === 'left' ? Math.PI / 2 + 0.5 : -Math.PI / 2 - 0.5;
      mesh.visible = true;
    } else if (c.atDoor) {
      const side = name === 'bonnie' ? 'left' : 'right';
      const anchor = office.userData.doorwayChars[side];
      anchor.getWorldPosition(V);
      mesh.position.copy(V);
      mesh.rotation.y = anchor.rotation.y;
      mesh.visible = true;
    } else {
      const room = rooms[c.room];
      if (!room) continue;
      const spot = room.def.spots[name] || [0, -1, 0];
      const y = (room.def.spotY && room.def.spotY[name]) || 0;
      mesh.position.set(room.group.position.x + spot[0], y, spot[1]);
      mesh.rotation.y = spot[2];
      mesh.visible = c.room !== 'kitchen';
    }
  }

  // ---- Foxy + Pirate Cove dressing
  const f = game.chars.foxy;
  const cove = rooms.cove;
  const foxy = charMeshes.foxy;
  const curtainTargets = [2.1, 2.7, 3.3, 3.7][Math.min(f.phase, 3)];
  const cl = cove.group.userData.curtainL, cr = cove.group.userData.curtainR;
  cl.position.x += (-curtainTargets - cl.position.x) * Math.min(1, dt * 3);
  cr.position.x += (curtainTargets - cr.position.x) * Math.min(1, dt * 3);
  cove.group.userData.itsme.visible = f.phase >= 3 && !f.running;

  if (f.running) {
    const wh = rooms.westhall;
    const t = Math.min(1, (game.time - f.runStart) / 1.9);
    foxy.position.set(
      wh.group.position.x + Math.sin(t * 20) * 0.25,
      Math.abs(Math.sin(t * 26)) * 0.18,
      6 - t * 11.5
    );
    foxy.rotation.y = Math.PI;
    foxy.visible = true;
  } else if (f.phase === 1) {
    foxy.position.set(cove.group.position.x - 0.2, 0.55, -2.5);
    foxy.rotation.y = 0.25;
    foxy.visible = true;
  } else if (f.phase === 2) {
    foxy.position.set(cove.group.position.x + 0.25, 0.55, -1.7);
    foxy.rotation.y = -0.2;
    foxy.visible = true;
  }
}

// ------------------------------------------------------------------ HUD
let lastUsage = -1, lastPower = -1, lastHour = -1;
function updateHUD() {
  const p = Math.max(0, Math.ceil(game.power));
  if (p !== lastPower) { lastPower = p; $('powerpct').textContent = String(p); }
  const u = game.usage();
  if (u !== lastUsage) {
    lastUsage = u;
    const box = $('usage');
    box.querySelectorAll('.ubar').forEach(el => el.remove());
    for (let i = 0; i < u; i++) {
      const bar = document.createElement('div');
      bar.className = 'ubar' + (i >= 3 ? ' u4' : i >= 2 ? ' u3' : '');
      box.appendChild(bar);
    }
  }
  if (game.hour !== lastHour) {
    lastHour = game.hour;
    $('clock').querySelector('.h').textContent = game.hour === 0 ? '12 AM' : `${game.hour} AM`;
  }

  const showCams = game.monitorUp;
  $('map').style.display = showCams ? 'block' : 'none';
  $('camlabel').style.display = showCams ? 'block' : 'none';
  if (showCams) {
    $('camname').textContent = ROOM_DEFS[game.currentCam].name;
    for (const [id, b] of Object.entries(mapButtons)) {
      b.classList.toggle('active', id === game.currentCam);
    }
  }
  $('camdisabled').style.display =
    showCams && ROOM_DEFS[game.currentCam].audioOnly ? 'flex' : 'none';
}

// --------------------------------------------------------------- static
function drawStatic(intensity) {
  staticCanvas.style.opacity = intensity <= 0 ? 0 : Math.min(1, intensity);
  if (intensity <= 0) return;
  const w = staticCanvas.width, h = staticCanvas.height;
  const img = sctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);
}

// ------------------------------------------------------------ main loop
let lastT = performance.now();
const emptyScene = new THREE.Scene();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  clockSec += dt;

  // scheduled callbacks (fns may schedule more or call clearSchedule, so
  // detach the due entries before running them)
  if (scheduled.length) {
    const due = scheduled.filter((s) => clockSec >= s.at);
    if (due.length) {
      scheduled = scheduled.filter((s) => clockSec < s.at);
      for (const s of due) s.fn();
    }
  }

  if (state === 'title' || state === 'gameover') {
    drawStatic(0.09 + Math.random() * 0.03);
    renderer.render(emptyScene, officeCam);
    return;
  }
  if (state === 'sixam' || state === 'intro') {
    drawStatic(0);
    renderer.render(emptyScene, officeCam);
    return;
  }

  if (state === 'scare' && scare) {
    scare.t += dt;
    const m = scareModels[scare.who];
    const t = Math.min(1, scare.t / 0.3);
    m.position.set(
      scareRoom.position.x + (Math.random() - 0.5) * 0.22,
      -0.5 + t * 0.5 + (Math.random() - 0.5) * 0.14,
      -2.6 + t * 3.2
    );
    m.rotation.y = (Math.random() - 0.5) * 0.3;
    scareCam.position.set(scareRoom.position.x, 2.0, 1.55);
    scareCam.lookAt(scareRoom.position.x, 2.15, 0.4);
    drawStatic(0.15);
    renderer.render(scene, scareCam);
    return;
  }

  // ---------------- night ----------------
  if (state !== 'night') return;

  game.update(dt);
  handleEvents();
  if (state !== 'night') return; // a jumpscare/win may have just fired

  placeCharacters(dt);
  updateHUD();

  const u = office.userData;

  // door animation
  for (const side of ['left', 'right']) {
    const door = u.doors[side];
    const targetY = game.doors[side] ? 1.7 : 5.1;
    door.position.y += (targetY - door.position.y) * Math.min(1, dt * 9);
  }

  // office lights
  if (game.poweredOut) {
    u.mainLight.intensity = 0;
    u.deskGlow.intensity = 0;
    u.doorLights.left.intensity = 0;
    u.doorLights.right.intensity = 0;
    if (eyesBlink) {
      u.freddyEyes.visible = Math.sin(clockSec * 9) > -0.6;
    }
  } else {
    const flick = Math.random() < 0.012 ? 0.4 : 1;
    u.mainLight.intensity = 7 * flick;
    u.deskGlow.intensity = 2.5;
    let buzzing = false;
    for (const side of ['left', 'right']) {
      const on = game.lights[side];
      u.doorLights[side].intensity = on ? 15 * (0.85 + Math.random() * 0.3) : 0;
      if (on) buzzing = true;
    }
    if (buzzing) audio.startLightBuzz(); else audio.stopLightBuzz();
    u.fan.userData.blades.rotation.z += dt * 16;
  }

  // render either the office or the camera feed
  if (game.monitorUp) {
    const roomId = game.currentCam;
    if (ROOM_DEFS[roomId].audioOnly) {
      renderer.render(emptyScene, officeCam);
    } else {
      renderer.render(scene, rooms[roomId].cam);
    }
    staticBurst = Math.max(0, staticBurst - dt);
    drawStatic(0.13 + staticBurst + Math.random() * 0.05);
  } else {
    officeCam.rotation.y = -mouse.x * 1.05;
    officeCam.rotation.x = -mouse.y * 0.22 - 0.02;
    renderer.render(scene, officeCam);
    staticBurst = Math.max(0, staticBurst - dt);
    drawStatic(staticBurst * 0.8 + (game.poweredOut ? 0.05 : 0));
  }
}

refreshTitle();
showScreen('title');
requestAnimationFrame(frame);

// console tinkering / automated-test handles
window.__fnaf = { scene, office, rooms, scareRoom, charMeshes, scareModels, renderer };
