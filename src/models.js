// Voxel character + prop models. Characters are ~18 voxels tall, built at
// scale so they stand roughly 2.4 world units in rooms with 5-unit ceilings.
// All characters face +z.
import * as THREE from '../lib/three.module.js';
import { VoxelModel, slab } from './voxel.js';

export const CHAR_SCALE = 0.16;

function baseBody(m, fur, dark) {
  // legs (gap at center column)
  m.fill(1, 0, -1, 2, 3, 0, dark);
  m.fill(-2, 0, -1, -1, 3, 0, dark);
  // feet
  m.fill(1, 0, 1, 2, 0, 1, dark);
  m.fill(-2, 0, 1, -1, 0, 1, dark);
  // torso
  m.fill(-2, 4, -1, 2, 9, 1, fur);
  // head
  m.fill(-2, 10, -2, 2, 14, 2, fur);
}

export function makeFreddy() {
  const m = new VoxelModel();
  const fur = '#7a4f2b', dark = '#5e3a1e', tan = '#c49a63';
  baseBody(m, fur, dark);
  // belly + buttons
  m.fill(-1, 4, 2, 1, 8, 2, tan);
  m.set(0, 5, 3, '#222222').set(0, 7, 3, '#222222');
  // bowtie
  m.set(0, 9, 2, '#1a1a1a').set(-1, 9, 2, '#1a1a1a').set(1, 9, 2, '#1a1a1a');
  // arms
  m.fill(3, 4, -1, 3, 9, 0, fur);
  m.fill(-3, 4, -1, -3, 9, 0, fur);
  // right forearm raised, holding mic
  m.set(3, 6, 1, fur).set(3, 6, 2, fur);
  m.set(3, 7, 2, '#999999').set(3, 8, 2, '#cccccc');
  // muzzle
  m.fill(-1, 10, 3, 1, 11, 3, tan);
  m.set(0, 12, 3, '#111111'); // nose
  // eyes (glow)
  m.set(-1, 12, 2, '#8fd8ff', true).set(1, 12, 2, '#8fd8ff', true);
  // ears
  m.fill(3, 14, -1, 3, 15, 0, dark);
  m.fill(-3, 14, -1, -3, 15, 0, dark);
  // top hat
  m.fill(-2, 15, -2, 2, 15, 2, '#141414');
  m.fill(-1, 16, -1, 1, 17, 1, '#141414');
  return m.build(CHAR_SCALE);
}

export function makeBonnie() {
  const m = new VoxelModel();
  const fur = '#6b5b9d', dark = '#544685', belly = '#a99cc9';
  baseBody(m, fur, dark);
  m.fill(-1, 4, 2, 1, 8, 2, belly);
  // red bowtie
  m.set(0, 9, 2, '#b02020').set(-1, 9, 2, '#b02020').set(1, 9, 2, '#b02020');
  // arms; left arm reaches toward guitar neck
  m.fill(3, 4, -1, 3, 9, 0, fur);
  m.fill(-3, 4, -1, -3, 9, 0, fur);
  // muzzle + nose + teeth
  m.fill(-1, 10, 3, 1, 11, 3, belly);
  m.set(0, 12, 3, '#3a2f5e');
  m.set(-1, 10, 3, '#e8e8e8').set(1, 10, 3, '#e8e8e8');
  // eyes (magenta glow)
  m.set(-1, 12, 2, '#ff4fd8', true).set(1, 12, 2, '#ff4fd8', true);
  // tall ears with pink inner
  m.fill(-1, 15, -1, -1, 18, -1, fur);
  m.fill(1, 15, -1, 1, 18, -1, fur);
  m.set(-1, 16, 0, '#d8a0c8').set(-1, 17, 0, '#d8a0c8');
  m.set(1, 16, 0, '#d8a0c8').set(1, 17, 0, '#d8a0c8');
  // guitar at right side: red body, gray neck
  m.fill(3, 3, 1, 4, 5, 2, '#8c1f1f');
  m.set(4, 4, 2, '#222222');
  m.fill(4, 6, 1, 4, 10, 1, '#555555');
  m.set(4, 11, 1, '#8c1f1f');
  return m.build(CHAR_SCALE);
}

export function makeChica() {
  const m = new VoxelModel();
  const fur = '#d9c23a', dark = '#b39c2a';
  baseBody(m, fur, dark);
  // orange legs (chica has bare legs)
  m.fill(1, 0, -1, 2, 3, 0, '#c97e28');
  m.fill(-2, 0, -1, -1, 3, 0, '#c97e28');
  m.fill(1, 0, 1, 2, 0, 1, '#c97e28');
  m.fill(-2, 0, 1, -1, 0, 1, '#c97e28');
  // bib: white with confetti specks
  m.fill(-1, 5, 2, 1, 8, 2, '#e9e9e9');
  m.set(0, 7, 3, '#c94f7c').set(-1, 6, 3, '#3a76c9').set(1, 6, 3, '#c9a53a');
  m.set(0, 5, 3, '#7c3ac9');
  // arms
  m.fill(3, 4, -1, 3, 9, 0, fur);
  m.fill(-3, 4, -1, -3, 9, 0, fur);
  // right forearm out, holding cupcake
  m.set(3, 6, 1, fur).set(3, 6, 2, fur);
  m.set(3, 7, 2, '#e9e9e9');           // plate/wrapper
  m.set(3, 8, 2, '#e06ea8');           // frosting
  m.set(3, 9, 2, '#f2e6b3');           // candle
  // beak (orange, slightly open)
  m.fill(-1, 11, 3, 1, 12, 3, '#e08a28');
  m.fill(-1, 10, 3, 1, 10, 3, '#b96f1e');
  // eyes (purple glow)
  m.set(-1, 12, 2, '#c86eff', true).set(1, 12, 2, '#c86eff', true);
  // head tuft
  m.set(-1, 15, 0, fur).set(0, 16, 0, fur).set(1, 15, 0, fur);
  return m.build(CHAR_SCALE);
}

export function makeFoxy() {
  const m = new VoxelModel();
  const fur = '#a03028', dark = '#7c241e', tan = '#d8b48a';
  baseBody(m, fur, dark);
  // exposed endoskeleton shins
  m.fill(1, 0, -1, 2, 2, 0, '#8a8a8a');
  m.fill(-2, 0, -1, -1, 2, 0, '#8a8a8a');
  m.fill(1, 0, 1, 2, 0, 1, '#8a8a8a');
  m.fill(-2, 0, 1, -1, 0, 1, '#8a8a8a');
  // chest patch + damage holes
  m.fill(-1, 4, 2, 1, 7, 2, tan);
  m.voxels.delete('0,6,-1'); m.voxels.delete('-2,5,1'); m.voxels.delete('2,8,1');
  m.voxels.delete('-1,13,-2'); m.voxels.delete('2,11,0');
  // arms; right arm ends in a hook
  m.fill(-3, 4, -1, -3, 9, 0, fur);
  m.fill(3, 6, -1, 3, 9, 0, fur);
  m.set(3, 5, 0, '#aaaaaa').set(3, 4, 0, '#aaaaaa').set(3, 4, 1, '#cccccc');
  // long snout with open jaw + teeth
  m.fill(-1, 12, 3, 1, 13, 4, fur);           // upper snout
  m.set(0, 13, 5, fur).set(0, 12, 5, '#111111'); // nose tip
  m.set(-1, 11, 3, '#e8e8e8').set(1, 11, 3, '#e8e8e8'); // upper teeth
  m.fill(-1, 10, 3, 1, 10, 4, dark);          // lower jaw
  m.set(0, 10, 4, '#e8e8e8');                 // lower tooth
  // eyes: left glows yellow, right has eyepatch
  m.set(-1, 12, 2, '#ffd84f', true);
  m.set(1, 12, 2, '#111111');
  m.fill(1, 13, 2, 2, 13, 2, '#111111');      // patch strap
  // pointy ears
  m.fill(-2, 15, -1, -2, 16, -1, fur).set(-2, 17, -1, dark);
  m.fill(2, 15, -1, 2, 16, -1, fur).set(2, 17, -1, dark);
  return m.build(CHAR_SCALE);
}

// Desk fan for the office; .userData.blades spins.
export function makeFan() {
  const g = new THREE.Group();
  const base = slab(0.5, 0.08, 0.5, '#3c3c46');
  base.position.y = 0.04;
  const pole = slab(0.1, 0.5, 0.1, '#3c3c46');
  pole.position.y = 0.3;
  const cage = slab(0.65, 0.65, 0.12, '#2b2b33');
  cage.position.set(0, 0.75, 0.08);
  const blades = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = slab(0.5, 0.14, 0.03, '#c9c9d4');
    b.position.x = 0.28;
    const holder = new THREE.Group();
    holder.rotation.z = (i / 3) * Math.PI * 2;
    holder.add(b);
    blades.add(holder);
  }
  blades.position.set(0, 0.75, 0.16);
  g.add(base, pole, cage, blades);
  g.userData.blades = blades;
  return g;
}

// Small tabletop party-hat prop
export function makePartyHat(color) {
  const m = new VoxelModel();
  m.fill(-1, 0, -1, 1, 0, 1, color);
  m.set(0, 1, 0, color).set(0, 2, 0, '#f2e6b3');
  return m.build(0.09);
}
