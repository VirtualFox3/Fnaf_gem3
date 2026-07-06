// Builds the pizzeria: the office plus every camera room. Each room is an
// isolated "set" spaced out along the x axis (the player only ever sees one
// at a time, through a fixed security camera), which keeps the geometry
// simple and the layout faithful to the FNAF 1 camera map.
import * as THREE from '../lib/three.module.js';
import { slab } from './voxel.js';
import { makeFan, makePartyHat } from './models.js';

export const WALL_H = 5;

// ---------------------------------------------------------------- textures
function canvasTexture(draw, w = 128, h = 128) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function checkerTexture(c1, c2, n = 8) {
  return canvasTexture((g, w, h) => {
    const s = w / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? c1 : c2;
        g.fillRect(i * s, j * s, s, s);
      }
  });
}

function textPanel(lines, { fg = '#e8e0c8', bg = '#3a2a2a', w = 2, h = 2.6 } = {}) {
  const tex = canvasTexture((g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(6, 6, cw - 12, ch - 12);
    g.fillStyle = fg;
    g.font = `bold ${Math.floor(ch / (lines.length + 2))}px monospace`;
    g.textAlign = 'center';
    lines.forEach((line, i) => {
      g.fillText(line, cw / 2, (ch / (lines.length + 1)) * (i + 1) + 8, cw - 20);
    });
  }, 128, 160);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ map: tex })
  );
  return mesh;
}

// ------------------------------------------------------------ room helper
function makeRoomShell(w, d, {
  floor = '#2e2a33', wall = '#4a3f4d', checkerFloor = false,
  lightColor = 0x968ba8, lightIntensity = 16,
} = {}) {
  const g = new THREE.Group();
  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.2, d),
    checkerFloor
      ? new THREE.MeshLambertMaterial({ map: checkerTexture('#1c1a20', '#57515e', 10) })
      : new THREE.MeshLambertMaterial({ color: floor })
  );
  floorMesh.position.y = -0.1;
  g.add(floorMesh);

  const ceil = slab(w, 0.2, d, '#241f28');
  ceil.position.y = WALL_H + 0.1;
  g.add(ceil);

  const mkWall = (ww, wd, x, z, ry = 0) => {
    const m = slab(ww, WALL_H, wd, wall);
    m.position.set(x, WALL_H / 2, z);
    m.rotation.y = ry;
    g.add(m);
    return m;
  };
  mkWall(w, 0.3, 0, -d / 2);          // back
  mkWall(0.3, d, -w / 2, 0);          // left
  mkWall(0.3, d, w / 2, 0);           // right
  mkWall(w, 0.3, 0, d / 2);           // front (behind the camera)

  // checkered trim strip along the back wall — signature FNAF wall band
  const trim = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.4, 0.55),
    new THREE.MeshLambertMaterial({ map: checkerTexture('#111014', '#c9c2b4', 16) })
  );
  trim.position.set(0, 3.1, -d / 2 + 0.16);
  g.add(trim);

  const light = new THREE.PointLight(lightColor, lightIntensity, Math.max(w, d) * 1.6, 1.6);
  light.position.set(0, WALL_H - 0.7, 0);
  g.add(light);
  g.userData.light = light;
  return g;
}

function partyTable(len = 3.4) {
  const g = new THREE.Group();
  const top = slab(len, 0.16, 1.1, '#7a6a8a');
  top.position.y = 0.9;
  const cloth = slab(len, 0.06, 1.14, '#c9c2b4');
  cloth.position.y = 1.0;
  g.add(top, cloth);
  for (const sx of [-1, 1]) {
    const leg = slab(0.14, 0.9, 0.14, '#3a3340');
    leg.position.set(sx * (len / 2 - 0.25), 0.45, 0);
    g.add(leg.clone());
    leg.position.z = 0.4;
    g.add(leg);
  }
  const hatColors = ['#c94f4f', '#4f6ec9', '#c9a53a', '#4fc96e'];
  for (let i = 0; i < 4; i++) {
    const hat = makePartyHat(hatColors[i % hatColors.length]);
    hat.position.set(-len / 2 + 0.5 + i * (len - 1) / 3, 1.06, (i % 2) * 0.3 - 0.15);
    g.add(hat);
  }
  return g;
}

// ----------------------------------------------------------------- rooms
// Each entry: name, set-builder, camera (local pos/look), character spots
// (local [x, z, rotY]), and map button position (percent, for the HUD map).
export const ROOM_DEFS = {
  stage: {
    name: 'CAM 1A — Show Stage', map: [44, 6],
    cam: { pos: [0, 4.2, 5.3], look: [0, 2, -2] },
    spots: {
      freddy: [0, -3.2, 0.18], bonnie: [-3.1, -3.0, 0.3], chica: [3.1, -3.0, -0.3],
    },
    build() {
      const g = makeRoomShell(14, 12, { wall: '#43364a', checkerFloor: true });
      const stage = slab(11, 0.8, 4.5, '#5a3a66');
      stage.position.set(0, 0.4, -3.4);
      g.add(stage);
      const backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 3.6),
        new THREE.MeshLambertMaterial({
          map: canvasTexture((c, w, h) => {
            c.fillStyle = '#241a30'; c.fillRect(0, 0, w, h);
            c.fillStyle = '#e8dfb8';
            for (let i = 0; i < 26; i++) {
              const x = Math.random() * w, y = Math.random() * h;
              c.fillRect(x, y, 3, 3);
            }
          }),
        })
      );
      backdrop.position.set(0, 2.8, -5.55);
      g.add(backdrop);
      // spotlight on the band
      const spot = new THREE.PointLight(0xc9b8ff, 24, 14, 1.4);
      spot.position.set(0, 4.2, 0.6);
      g.add(spot);
      return g;
    },
    // characters on stage stand on the platform
    spotY: { freddy: 0.8, bonnie: 0.8, chica: 0.8 },
  },

  dining: {
    name: 'CAM 1B — Dining Area', map: [40, 26],
    cam: { pos: [-6.4, 3.9, 6.0], look: [1.5, 1.2, -2] },
    spots: {
      freddy: [4.4, -3.4, 0.5], bonnie: [-4.2, -2.6, 0.4], chica: [3.0, 0.5, -0.6],
    },
    build() {
      const g = makeRoomShell(16, 13, { checkerFloor: true, lightIntensity: 14 });
      for (const [x, z] of [[-3.6, -2.2], [1.8, -3.4], [-1.4, 1.6], [4.0, 1.0]]) {
        const t = partyTable();
        t.position.set(x, 0, z);
        t.rotation.y = (x * 7 + z * 3) % 1 * 0.8;
        g.add(t);
      }
      const poster = textPanel(['FREDDY', "FAZBEAR'S", 'PIZZA'], { w: 2.4, h: 3 });
      poster.position.set(-5, 2.6, -6.3);
      g.add(poster);
      const p2 = textPanel(['CELEBRATE!'], { bg: '#4a2a2a', w: 2.2, h: 2.4 });
      p2.position.set(4.6, 2.6, -6.3);
      g.add(p2);
      return g;
    },
  },

  cove: {
    name: 'CAM 1C — Pirate Cove', map: [26, 40],
    cam: { pos: [0, 3.6, 4.3], look: [0, 1.6, -1.5] },
    spots: { foxy: [0, -2.6, 0] },
    build() {
      const g = makeRoomShell(11, 10, { wall: '#3d3346', lightIntensity: 10 });
      const stage = slab(8, 0.55, 3.6, '#4a3050');
      stage.position.set(0, 0.28, -2.6);
      g.add(stage);
      // curtain: two halves that slide apart as Foxy emerges
      const curtainMat = new THREE.MeshLambertMaterial({
        map: canvasTexture((c, w, h) => {
          c.fillStyle = '#6e2a8a'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#5a2172';
          for (let x = 0; x < w; x += 12) c.fillRect(x, 0, 6, h);
          c.fillStyle = '#e8dfb8';
          for (let x = 4; x < w; x += 24) c.fillRect(x, h - 14, 4, 4);
        }),
      });
      const left = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.6), curtainMat);
      left.position.set(-2.1, 2.35, -1.4);
      const right = left.clone();
      right.position.x = 2.1;
      g.add(left, right);
      g.userData.curtainL = left;
      g.userData.curtainR = right;
      const sign = textPanel(['SORRY!', 'OUT OF', 'ORDER'], { bg: '#2a2a3a', w: 1.5, h: 1.8 });
      sign.position.set(0, 1.15, -0.6);
      sign.rotation.x = -0.12;
      g.add(sign);
      g.userData.sign = sign;
      const itsme = textPanel(["IT'S ME"], { fg: '#c93a3a', bg: '#151018', w: 1.6, h: 1.6 });
      itsme.position.set(0, 1.5, -1.3);
      itsme.visible = false;
      g.add(itsme);
      g.userData.itsme = itsme;
      return g;
    },
    spotY: { foxy: 0.55 },
  },

  backstage: {
    name: 'CAM 5 — Backstage', map: [12, 22],
    cam: { pos: [3.4, 3.4, 3.3], look: [-1, 1.4, -1.5] },
    spots: { bonnie: [-1.2, -1.6, 0.9] },
    build() {
      const g = makeRoomShell(9, 8, { wall: '#3a3d46', lightColor: 0x8ba0a8, lightIntensity: 9 });
      const table = slab(4, 0.9, 1.6, '#4a4a55');
      table.position.set(-1.2, 0.45, -2.6);
      g.add(table);
      // spare heads on the table
      const heads = [['#7a4f2b', -2.6], ['#d9c23a', -1.4], ['#6b5b9d', -0.2], ['#8a8a8a', 1.0]];
      for (const [color, x] of heads) {
        const head = slab(0.62, 0.62, 0.62, color);
        head.position.set(x, 1.25, -2.6);
        g.add(head);
        for (const ex of [-0.16, 0.16]) {
          const eye = slab(0.1, 0.1, 0.05, '#e8e8e8', { basic: true });
          eye.position.set(x + ex, 1.32, -2.27);
          g.add(eye);
        }
      }
      // bare endoskeleton sitting on shelf
      const endo = slab(0.7, 1.5, 0.5, '#777788');
      endo.position.set(3.2, 1.55, -3.2);
      g.add(endo);
      const shelf = slab(1.6, 0.12, 1, '#4a4a55');
      shelf.position.set(3.2, 0.8, -3.2);
      g.add(shelf);
      return g;
    },
  },

  westhall: {
    name: 'CAM 2A — West Hall', map: [34, 56],
    cam: { pos: [0, 3.6, -7.2], look: [0, 1.3, 4] },
    spots: { bonnie: [-0.6, -1.0, 3.05], foxy: [0, -5.5, Math.PI] },
    build() {
      const g = makeRoomShell(4.6, 17, { wall: '#443c4e', lightIntensity: 9 });
      const poster = textPanel(['LET\'S', 'PARTY!'], { bg: '#3a2a3a', w: 1.4, h: 1.8 });
      poster.position.set(-2.14, 2.4, -2);
      poster.rotation.y = Math.PI / 2;
      g.add(poster);
      const rules = textPanel(['RULES', '1. DON\'T RUN', '2. DON\'T YELL', '3. STAY CLOSE'], { w: 1.4, h: 1.9 });
      rules.position.set(2.14, 2.4, 1);
      rules.rotation.y = -Math.PI / 2;
      g.add(rules);
      return g;
    },
  },

  wcorner: {
    name: 'CAM 2B — W. Hall Corner', map: [34, 74],
    cam: { pos: [0, 3.5, 2.9], look: [0, 1.6, -1.5] },
    spots: { bonnie: [0.2, -1.2, 0.05] },
    build() {
      const g = makeRoomShell(5, 7, { wall: '#463c50', lightIntensity: 7.5 });
      const poster = textPanel(['COME ON', 'DOWN TO', "FREDDY'S!"], { w: 1.6, h: 2 });
      poster.position.set(-1, 2.5, -3.3);
      g.add(poster);
      return g;
    },
  },

  closet: {
    name: 'CAM 3 — Supply Closet', map: [22, 56],
    cam: { pos: [0, 3.2, 2.2], look: [0, 1.4, -1] },
    spots: { bonnie: [0, -0.8, 0] },
    build() {
      const g = makeRoomShell(4.4, 5.5, { wall: '#3c4046', lightColor: 0x8a98a8, lightIntensity: 6.5 });
      for (let i = 0; i < 3; i++) {
        const shelf = slab(1.2, 0.1, 1.2, '#55505c');
        shelf.position.set(-1.4, 1 + i * 0.9, -1.8);
        g.add(shelf);
        const box = slab(0.7, 0.5, 0.7, i % 2 ? '#6a5a48' : '#48566a');
        box.position.set(-1.4, 1.3 + i * 0.9, -1.8);
        g.add(box);
      }
      const mop = slab(0.08, 2.2, 0.08, '#8a7a5a');
      mop.position.set(1.6, 1.1, -2.2);
      mop.rotation.z = 0.16;
      g.add(mop);
      return g;
    },
  },

  easthall: {
    name: 'CAM 4A — East Hall', map: [54, 56],
    cam: { pos: [0, 3.6, -7.2], look: [0, 1.3, 4] },
    spots: { chica: [0.5, -1.4, 3.2], freddy: [-0.5, -2.5, 3.05] },
    build() {
      const g = makeRoomShell(4.6, 17, { wall: '#4e3c44', lightIntensity: 9 });
      const kids = textPanel(['KIDS', 'DRAWINGS'], { bg: '#4a4034', w: 1.4, h: 1.6 });
      kids.position.set(2.14, 2.3, -1);
      kids.rotation.y = -Math.PI / 2;
      g.add(kids);
      return g;
    },
  },

  ecorner: {
    name: 'CAM 4B — E. Hall Corner', map: [54, 74],
    cam: { pos: [0, 3.5, 2.9], look: [0, 1.6, -1.5] },
    spots: { chica: [-0.2, -1.2, -0.05], freddy: [0.4, -1.4, 0] },
    build() {
      const g = makeRoomShell(5, 7, { wall: '#503c46', lightIntensity: 7.5 });
      const poster = textPanel(['CELEBRATE!'], { bg: '#4a2a2a', w: 1.6, h: 2 });
      poster.position.set(1, 2.5, -3.3);
      g.add(poster);
      return g;
    },
  },

  kitchen: {
    name: 'CAM 6 — Kitchen', map: [58, 38], audioOnly: true,
    cam: { pos: [0, 3, 3], look: [0, 1, -1] },
    spots: { freddy: [0, -1, 0], chica: [1, -1, 0] },
    build() {
      // never rendered (camera disabled) but exists so characters have a home
      const g = makeRoomShell(8, 8);
      return g;
    },
  },

  restrooms: {
    name: 'CAM 7 — Restrooms', map: [62, 22],
    cam: { pos: [-3.6, 3.5, 3.3], look: [1, 1.5, -1.5] },
    spots: { freddy: [2.2, -2.0, -0.4], chica: [-1.6, -1.6, 0.3] },
    build() {
      const g = makeRoomShell(10, 8, { wall: '#3e4640', lightColor: 0x9ab09a, lightIntensity: 10 });
      for (const [x, label] of [[-2.6, 'GUYS'], [2.6, 'GALS']]) {
        const door = slab(1.3, 3, 0.15, '#5a5044');
        door.position.set(x, 1.5, -3.85);
        g.add(door);
        const sign = textPanel([label], { w: 0.9, h: 0.6, bg: '#2a2a2a' });
        sign.position.set(x, 3.3, -3.75);
        g.add(sign);
      }
      const sink = slab(2.4, 0.9, 0.8, '#8a8a92');
      sink.position.set(0, 0.45, -3.4);
      g.add(sink);
      return g;
    },
  },
};

export const CAM_ORDER = [
  'stage', 'dining', 'cove', 'westhall', 'wcorner', 'closet',
  'easthall', 'ecorner', 'kitchen', 'restrooms',
];

// -------------------------------------------------------------- the office
export function buildOffice() {
  const g = new THREE.Group();
  const W = 7.6, D = 6.4;

  const floorTex = checkerTexture('#221f26', '#4c4654', 8);
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.2, D),
    new THREE.MeshLambertMaterial({ map: floorTex })
  );
  floor.position.y = -0.1;
  g.add(floor);
  const ceil = slab(W, 0.2, D, '#26222b');
  ceil.position.y = 3.6;
  g.add(ceil);

  const wallColor = '#4a4152';
  // front wall (the one the desk faces)
  const front = slab(W, 3.6, 0.3, wallColor);
  front.position.set(0, 1.8, -D / 2);
  g.add(front);
  // back wall
  const back = slab(W, 3.6, 0.3, wallColor);
  back.position.set(0, 1.8, D / 2);
  g.add(back);

  // side walls with door openings (opening: z from -0.4 to 1.4, full height)
  for (const side of [-1, 1]) {
    const x = side * W / 2;
    // wall segment toward front (z < -0.4)
    const frontSeg = slab(0.3, 3.6, D / 2 - 0.4, wallColor);
    frontSeg.position.set(x, 1.8, -0.4 - (D / 2 - 0.4) / 2);
    g.add(frontSeg);
    // wall segment toward back (z > 1.4)
    const backSeg = slab(0.3, 3.6, D / 2 - 1.4, wallColor);
    backSeg.position.set(x, 1.8, 1.4 + (D / 2 - 1.4) / 2);
    g.add(backSeg);
    // lintel above the doorway
    const lintel = slab(0.3, 0.8, 1.8, wallColor);
    lintel.position.set(x, 3.2, 0.5);
    g.add(lintel);
  }

  // checkered trim on front wall
  const trim = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.4, 0.5),
    new THREE.MeshLambertMaterial({ map: checkerTexture('#111014', '#c9c2b4', 16) })
  );
  trim.position.set(0, 2.6, -D / 2 + 0.16);
  g.add(trim);

  // desk + clutter
  const desk = slab(4.4, 0.16, 1.5, '#5a5064');
  desk.position.set(0, 0.95, -2.2);
  g.add(desk);
  for (const sx of [-1.9, 1.9]) {
    const leg = slab(0.16, 0.95, 1.3, '#38323f');
    leg.position.set(sx, 0.47, -2.2);
    g.add(leg);
  }
  const monitor = slab(1.1, 0.8, 0.12, '#1a1a20');
  monitor.position.set(-0.7, 1.5, -2.5);
  monitor.rotation.y = 0.25;
  g.add(monitor);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.6),
    new THREE.MeshBasicMaterial({ color: 0x24343a })
  );
  screen.position.set(-0.68, 1.5, -2.43);
  screen.rotation.y = 0.25;
  g.add(screen);
  const phone = slab(0.45, 0.12, 0.3, '#2a2a30');
  phone.position.set(0.9, 1.1, -2.3);
  g.add(phone);
  const cupcakeToy = new THREE.Group();
  const ccBase = slab(0.26, 0.2, 0.26, '#e9e9e9');
  ccBase.position.y = 0.1;
  const ccTop = slab(0.3, 0.18, 0.3, '#e06ea8');
  ccTop.position.y = 0.29;
  const ccCandle = slab(0.05, 0.16, 0.05, '#f2e6b3');
  ccCandle.position.y = 0.46;
  for (const ex of [-0.07, 0.07]) {
    const eye = slab(0.07, 0.09, 0.03, '#ffffff', { basic: true });
    eye.position.set(ex, 0.32, 0.16);
    cupcakeToy.add(eye);
  }
  cupcakeToy.add(ccBase, ccTop, ccCandle);
  cupcakeToy.position.set(1.7, 1.03, -2.4);
  g.add(cupcakeToy);
  const papers = slab(0.7, 0.03, 0.5, '#c9c2b4');
  papers.position.set(0.1, 1.05, -2.1);
  papers.rotation.y = 0.3;
  g.add(papers);

  const fan = makeFan();
  fan.position.set(-1.7, 1.03, -2.3);
  fan.rotation.y = 0.5;
  g.add(fan);
  g.userData.fan = fan;

  // posters
  const poster = textPanel(['CELEBRATE!'], { bg: '#4a2a2a', w: 1.3, h: 1.6 });
  poster.position.set(-2.4, 2.3, -D / 2 + 0.17);
  g.add(poster);
  const kids = textPanel(['*kids', 'drawings*'], { bg: '#46402f', w: 1.2, h: 1.3 });
  kids.position.set(2.4, 2.3, -D / 2 + 0.17);
  g.add(kids);

  // doors (slide down from above) + control panels
  g.userData.doors = {};
  g.userData.buttons = [];
  g.userData.doorLights = {};
  g.userData.doorwayChars = {};
  for (const side of [-1, 1]) {
    const key = side < 0 ? 'left' : 'right';
    const x = side * W / 2;

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 3.4, 1.76),
      new THREE.MeshLambertMaterial({
        map: canvasTexture((c, w, h) => {
          c.fillStyle = '#6a707a'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#575d66';
          for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 7);
        }),
      })
    );
    door.position.set(x, 3.4 + 1.7, 0.5); // raised (open)
    g.add(door);
    g.userData.doors[key] = door;

    // button panel on the inner wall beside the door
    const panel = slab(0.12, 1.1, 0.5, '#2c2833');
    panel.position.set(side * (W / 2 - 0.15), 1.6, 1.75);
    g.add(panel);

    const doorBtn = slab(0.1, 0.34, 0.34, '#8a2f2f');
    doorBtn.position.set(side * (W / 2 - 0.24), 1.85, 1.75);
    doorBtn.userData.action = { type: 'door', side: key };
    g.add(doorBtn);
    g.userData.buttons.push(doorBtn);

    const lightBtn = slab(0.1, 0.34, 0.34, '#8a8a94');
    lightBtn.position.set(side * (W / 2 - 0.24), 1.35, 1.75);
    lightBtn.userData.action = { type: 'light', side: key };
    g.add(lightBtn);
    g.userData.buttons.push(lightBtn);
    g.userData[key + 'DoorBtn'] = doorBtn;
    g.userData[key + 'LightBtn'] = lightBtn;

    // hallway stub outside the door (visible when the door light is on)
    const stubFloor = slab(2.6, 0.2, 3.4, '#2a262e');
    stubFloor.position.set(side * (W / 2 + 1.3), -0.1, 0.5);
    g.add(stubFloor);
    const stubWall = slab(0.3, 3.6, 3.4, '#3e3746');
    stubWall.position.set(side * (W / 2 + 2.6), 1.8, 0.5);
    g.add(stubWall);
    const stubCeil = slab(2.6, 0.2, 3.4, '#1e1a22');
    stubCeil.position.set(side * (W / 2 + 1.3), 3.7, 0.5);
    g.add(stubCeil);
    const stubCap = slab(2.6, 3.6, 0.3, '#3e3746');
    stubCap.position.set(side * (W / 2 + 1.3), 1.8, 0.5 - 1.85);
    g.add(stubCap);
    const stubCap2 = stubCap.clone();
    stubCap2.position.z = 0.5 + 1.85;
    g.add(stubCap2);

    const doorLight = new THREE.PointLight(0xfff2cc, 0, 6, 1.4);
    doorLight.position.set(side * (W / 2 + 1.2), 2.8, 0.5);
    g.add(doorLight);
    g.userData.doorLights[key] = doorLight;

    // anchor where an animatronic stands when it's "at the door"
    const anchor = new THREE.Group();
    anchor.position.set(side * (W / 2 + 1.1), 0, 0.55);
    anchor.rotation.y = side < 0 ? Math.PI / 2 + 0.35 : -Math.PI / 2 - 0.35;
    g.add(anchor);
    g.userData.doorwayChars[key] = anchor;
  }

  // room lighting
  const mainLight = new THREE.PointLight(0xbfb2d9, 7, 14, 1.5);
  mainLight.position.set(0, 3.1, -0.5);
  g.add(mainLight);
  const deskGlow = new THREE.PointLight(0x88aabb, 2.5, 6, 1.8);
  deskGlow.position.set(-0.7, 1.8, -2);
  g.add(deskGlow);
  g.userData.mainLight = mainLight;
  g.userData.deskGlow = deskGlow;

  // Freddy's power-out glowing eyes in the left doorway
  const eyes = new THREE.Group();
  for (const ex of [-0.3, 0.3]) {
    const e = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.17, 0.17),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    e.position.set(ex, 2.0, 0);
    eyes.add(e);
  }
  eyes.position.set(-W / 2 - 0.6, 0, 0.5);
  eyes.visible = false;
  g.add(eyes);
  g.userData.freddyEyes = eyes;

  return g;
}

// Assemble every set into one scene, spaced apart. Returns handles.
export function buildWorld(scene) {
  const rooms = {};
  let i = 0;
  for (const [id, def] of Object.entries(ROOM_DEFS)) {
    const group = def.build();
    group.position.set(200 + i * 80, 0, 0);
    scene.add(group);
    const cam = new THREE.PerspectiveCamera(62, 4 / 3, 0.1, 60);
    const cp = def.cam.pos, cl = def.cam.look;
    cam.position.set(group.position.x + cp[0], cp[1], cp[2]);
    cam.lookAt(group.position.x + cl[0], cl[1], cl[2]);
    rooms[id] = { def, group, cam };
    i++;
  }

  const office = buildOffice();
  office.position.set(0, 0, 0);
  scene.add(office);

  // jumpscare stage: bare dark closet far away
  const scareRoom = new THREE.Group();
  const backdrop = slab(10, 8, 0.3, '#0a0810');
  backdrop.position.set(0, 4, -3);
  scareRoom.add(backdrop);
  const scareLight = new THREE.PointLight(0xffffff, 0, 12, 1.2);
  scareLight.position.set(0, 3, 3);
  scareRoom.add(scareLight);
  scareRoom.position.set(-300, 0, 0);
  scareRoom.userData.light = scareLight;
  scene.add(scareRoom);

  return { rooms, office, scareRoom };
}
