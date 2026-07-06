// Core night logic: animatronic AI, power, and time. Pure state — no
// rendering. main.js drains `game.events` each frame to drive visuals/sfx.
//
// The AI follows FNAF 1's design: every animatronic has a movement
// opportunity on a fixed personal interval; it moves if rand(1..20) <= its
// AI level. Bonnie works the west side, Chica the east, Freddy creeps along
// a fixed east-side path (and can't move while watched), and Foxy advances
// through Pirate Cove stages before sprinting the west hall.

export const HOUR_LEN = 60;           // real seconds per in-game hour
export const NIGHT_HOURS = 6;         // 12AM -> 6AM

export const NIGHT_AI = {
  1: { freddy: 0, bonnie: 0, chica: 0, foxy: 0 },
  2: { freddy: 0, bonnie: 3, chica: 1, foxy: 1 },
  3: { freddy: 1, bonnie: 0, chica: 5, foxy: 2 },
  4: { freddy: 1, bonnie: 2, chica: 4, foxy: 6 },
  5: { freddy: 3, bonnie: 5, chica: 7, foxy: 5 },
  6: { freddy: 4, bonnie: 10, chica: 12, foxy: 16 },
};

const BONNIE_GRAPH = {
  stage: ['dining'],
  dining: ['backstage', 'westhall'],
  backstage: ['dining', 'westhall'],
  westhall: ['closet', 'wcorner', 'dining'],
  closet: ['westhall', 'wcorner'],
  wcorner: ['door', 'westhall'],
};

const CHICA_GRAPH = {
  stage: ['dining'],
  dining: ['restrooms', 'kitchen', 'easthall'],
  restrooms: ['dining', 'easthall'],
  kitchen: ['dining', 'easthall'],
  easthall: ['ecorner', 'dining'],
  ecorner: ['door', 'easthall'],
};

const FREDDY_PATH = ['stage', 'dining', 'restrooms', 'kitchen', 'easthall', 'ecorner', 'door'];

const rand = (a, b) => a + Math.random() * (b - a);
const roll = (ai) => ai > 0 && Math.floor(Math.random() * 20) + 1 <= ai;

export class Game {
  constructor(night) {
    this.night = night;
    this.ai = { ...NIGHT_AI[Math.min(night, 6)] };
    this.time = 0;                       // seconds since 12AM
    this.hour = 0;
    this.power = 100;
    this.doors = { left: false, right: false };
    this.lights = { left: false, right: false };
    this.monitorUp = false;
    this.currentCam = 'stage';
    this.sideDisabled = { left: false, right: false }; // once someone is inside
    this.over = false;                   // stop AI/power (win, death, blackout)
    this.poweredOut = false;
    this.events = [];

    this.chars = {
      bonnie: { room: 'stage', interval: 4.97, timer: 4.97, atDoor: false, attemptAt: 0, inOffice: false, killAt: 0 },
      chica:  { room: 'stage', interval: 4.98, timer: 4.98, atDoor: false, attemptAt: 0, inOffice: false, killAt: 0 },
      freddy: { room: 'stage', interval: 3.02, timer: 3.02, atDoor: false, attemptAt: 0, inOffice: false, killAt: 0 },
      foxy:   { room: 'cove', interval: 5.01, timer: 5.01, phase: 0, running: false, runAt: 0, runStart: 0, blockedRuns: 0, freezeUntil: 0 },
    };
    this._bumped = new Set();
    this._clatterAt = rand(4, 10);
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  usage() {
    return 1 + (this.doors.left ? 1 : 0) + (this.doors.right ? 1 : 0)
      + (this.lights.left ? 1 : 0) + (this.lights.right ? 1 : 0)
      + (this.monitorUp ? 1 : 0);
  }

  toggleDoor(side) {
    if (this.poweredOut || this.over) return false;
    if (this.sideDisabled[side]) { this.emit('error'); return false; }
    this.doors[side] = !this.doors[side];
    this.emit('door', { side, closed: this.doors[side] });
    return true;
  }

  toggleLight(side) {
    if (this.poweredOut || this.over) return false;
    if (this.sideDisabled[side]) { this.emit('error'); return false; }
    this.lights[side] = !this.lights[side];
    if (this.lights[side]) this.lights[side === 'left' ? 'right' : 'left'] = false;
    this.emit('lightToggle');
    return true;
  }

  setMonitor(up) {
    if (this.poweredOut || this.over) return;
    if (up === this.monitorUp) return;
    this.monitorUp = up;
    this.emit('monitor', { up });
    if (up) {
      this.lights.left = this.lights.right = false;
      // raising the monitor stalls Foxy for a while (FNAF 1 behaviour)
      const f = this.chars.foxy;
      f.freezeUntil = Math.max(f.freezeUntil, this.time + rand(1, 10));
    } else {
      // lowering the monitor with someone in the office = jumpscare
      for (const name of ['bonnie', 'chica', 'freddy']) {
        if (this.chars[name].inOffice) { this.emit('jumpscare', { who: name }); this.over = true; return; }
      }
    }
  }

  charsInRoom(roomId) {
    const out = [];
    for (const [name, c] of Object.entries(this.chars)) {
      if (name === 'foxy') continue;
      if (!c.atDoor && !c.inOffice && c.room === roomId) out.push(name);
    }
    if (roomId === 'cove') out.push('foxy');
    return out;
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;

    const hour = Math.floor(this.time / HOUR_LEN);
    if (hour !== this.hour) {
      this.hour = hour;
      this.emit('hour', { hour });
      // difficulty ramps during the night, like FNAF 1
      if (hour === 2 && !this._bumped.has(2)) { this.ai.bonnie++; this._bumped.add(2); }
      if (hour === 3 && !this._bumped.has(3)) { this.ai.chica++; this.ai.foxy++; this._bumped.add(3); }
      if (hour === 4 && !this._bumped.has(4)) { this.ai.bonnie++; this._bumped.add(4); }
    }
    if (this.time >= HOUR_LEN * NIGHT_HOURS) {
      this.over = true;
      this.emit('win');
      return;
    }

    if (this.poweredOut) return; // clock still runs; everything else is dead

    this.power -= this.usage() * dt / 7.2;
    if (this.power <= 0) {
      this.power = 0;
      this.poweredOut = true;
      this.doors.left = this.doors.right = false;
      this.lights.left = this.lights.right = false;
      this.monitorUp = false;
      this.emit('powerout');
      return;
    }

    this._updateBonnieChica('bonnie', BONNIE_GRAPH, 'left', dt);
    this._updateBonnieChica('chica', CHICA_GRAPH, 'right', dt);
    this._updateFreddy(dt);
    this._updateFoxy(dt);
    this._updateKitchen(dt);
  }

  _updateBonnieChica(name, graph, side, dt) {
    const c = this.chars[name];
    if (c.inOffice) {
      if (this.time >= c.killAt) { this.emit('jumpscare', { who: name }); this.over = true; }
      return;
    }
    if (c.atDoor) {
      if (this.time >= c.attemptAt) {
        if (this.doors[side]) {
          // blocked — give up and wander back up the hall
          c.atDoor = false;
          c.room = side === 'left' ? 'westhall' : 'easthall';
          this.emit('retreat', { who: name, side });
        } else {
          c.atDoor = false;
          c.inOffice = true;
          this.sideDisabled[side] = true;
          this.lights[side] = false;
          c.killAt = this.time + (this.monitorUp ? rand(8, 14) : rand(1.5, 3));
          this.emit('entered', { who: name, side });
        }
      }
      return;
    }
    c.timer -= dt;
    if (c.timer > 0) return;
    c.timer = c.interval;
    if (!roll(this.ai[name])) return;
    const options = graph[c.room] || ['stage'];
    const next = options[Math.floor(Math.random() * options.length)];
    if (next === 'door') {
      c.atDoor = true;
      c.attemptAt = this.time + rand(2.5, 7);
      this.emit('atDoor', { who: name, side });
    } else {
      c.room = next;
      this.emit('move', { who: name, room: next });
    }
  }

  _updateFreddy(dt) {
    const c = this.chars.freddy;
    if (c.inOffice) {
      if (this.time >= c.killAt) { this.emit('jumpscare', { who: 'freddy' }); this.over = true; }
      return;
    }
    c.timer -= dt;
    if (c.timer > 0) return;
    c.timer = c.interval;
    // Freddy can't move while you're watching him on camera
    if (this.monitorUp && this.currentCam === c.room) return;
    if (!roll(this.ai.freddy)) return;
    if (c.atDoor) {
      // he only slips in while the cameras are up and the door is open
      if (!this.monitorUp) return;
      if (this.doors.right) {
        c.atDoor = false;
        c.room = 'easthall';
        this.emit('retreat', { who: 'freddy', side: 'right' });
      } else {
        c.atDoor = false;
        c.inOffice = true;
        this.sideDisabled.right = true;
        c.killAt = this.time + rand(6, 12);
        this.emit('entered', { who: 'freddy', side: 'right' });
      }
      return;
    }
    const idx = FREDDY_PATH.indexOf(c.room);
    const next = FREDDY_PATH[Math.min(idx + 1, FREDDY_PATH.length - 1)];
    if (next === 'door') {
      c.atDoor = true;
      this.emit('atDoor', { who: 'freddy', side: 'right' });
    } else if (next !== c.room) {
      c.room = next;
      this.emit('move', { who: 'freddy', room: next });
      this.emit('laugh');
    }
  }

  _updateFoxy(dt) {
    const f = this.chars.foxy;
    if (f.running) {
      if (this.time >= f.runStart + 1.9) {
        f.running = false;
        if (this.doors.left) {
          // pounds on the door; each blocked run costs more power
          const cost = 1 + f.blockedRuns * 5;
          this.power = Math.max(0.1, this.power - cost);
          f.blockedRuns++;
          f.phase = 0;
          f.freezeUntil = this.time + rand(6, 14);
          this.emit('foxyBlocked', { cost });
        } else {
          this.emit('jumpscare', { who: 'foxy' });
          this.over = true;
        }
      }
      return;
    }
    if (f.phase >= 3) {
      if (this.time >= f.runAt) {
        f.running = true;
        f.runStart = this.time;
        this.emit('foxyRun');
      }
      return;
    }
    f.timer -= dt;
    if (f.timer > 0) return;
    f.timer = f.interval;
    if (this.time < f.freezeUntil) return;
    if (!roll(this.ai.foxy)) return;
    f.phase++;
    this.emit('foxyPhase', { phase: f.phase });
    if (f.phase >= 3) f.runAt = this.time + rand(4, 16);
  }

  _updateKitchen(dt) {
    this._clatterAt -= dt;
    if (this._clatterAt <= 0) {
      this._clatterAt = rand(3, 9);
      if (this.chars.freddy.room === 'kitchen' || this.chars.chica.room === 'kitchen') {
        this.emit('clatter');
      }
    }
  }
}
