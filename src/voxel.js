// Tiny voxel-model builder. Models are built programmatically with set/fill
// calls, then compiled into a single merged BufferGeometry with per-vertex
// colors and hidden-face culling. Voxels flagged `glow` are compiled into a
// second, unlit mesh so eyes etc. stay visible in the dark.
import * as THREE from '../lib/three.module.js';

// corners listed bottom-left, bottom-right, top-left, top-right as seen
// from outside the face, so triangles (0,1,2)+(2,1,3) wind counter-clockwise
const FACES = [
  { dir: [1, 0, 0],  corners: [[1,0,1],[1,0,0],[1,1,1],[1,1,0]] },
  { dir: [-1, 0, 0], corners: [[0,0,0],[0,0,1],[0,1,0],[0,1,1]] },
  { dir: [0, 1, 0],  corners: [[0,1,1],[1,1,1],[0,1,0],[1,1,0]] },
  { dir: [0, -1, 0], corners: [[0,0,0],[1,0,0],[0,0,1],[1,0,1]] },
  { dir: [0, 0, 1],  corners: [[0,0,1],[1,0,1],[0,1,1],[1,1,1]] },
  { dir: [0, 0, -1], corners: [[1,0,0],[0,0,0],[1,1,0],[0,1,0]] },
];

export class VoxelModel {
  constructor() {
    this.voxels = new Map(); // "x,y,z" -> { color, glow }
  }

  set(x, y, z, color, glow = false) {
    this.voxels.set(`${x},${y},${z}`, { color, glow });
    return this;
  }

  // Inclusive box fill.
  fill(x0, y0, z0, x1, y1, z1, color, glow = false) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
          this.set(x, y, z, color, glow);
    return this;
  }

  // Mirror every voxel across x = axisX (useful for symmetric characters).
  mirrorX(axisX = 0) {
    const add = [];
    for (const [key, v] of this.voxels) {
      const [x, y, z] = key.split(',').map(Number);
      add.push([2 * axisX - x, y, z, v]);
    }
    for (const [x, y, z, v] of add) this.set(x, y, z, v.color, v.glow);
    return this;
  }

  _compile(glowPass) {
    const positions = [], normals = [], colors = [], indices = [];
    const color = new THREE.Color();
    let vi = 0;
    for (const [key, v] of this.voxels) {
      if (!!v.glow !== glowPass) continue;
      const [x, y, z] = key.split(',').map(Number);
      color.set(v.color);
      // slight per-voxel shade jitter gives the chunky hand-built look
      const jitter = 1 + (((x * 31 + y * 17 + z * 13) % 7) - 3) * 0.012;
      for (const { dir, corners } of FACES) {
        const nKey = `${x + dir[0]},${y + dir[1]},${z + dir[2]}`;
        const neighbor = this.voxels.get(nKey);
        if (neighbor && !!neighbor.glow === glowPass) continue; // hidden face
        for (const c of corners) {
          positions.push(x + c[0], y + c[1], z + c[2]);
          normals.push(...dir);
          colors.push(color.r * jitter, color.g * jitter, color.b * jitter);
        }
        indices.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3);
        vi += 4;
      }
    }
    if (!positions.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  // Returns a THREE.Group centered on x/z with the base at y = 0.
  build(scale = 1) {
    const group = new THREE.Group();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const key of this.voxels.keys()) {
      const [x, y, z] = key.split(',').map(Number);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x + 1);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z + 1);
      minY = Math.min(minY, y);
    }
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;

    const solid = this._compile(false);
    if (solid) {
      const mesh = new THREE.Mesh(solid, new THREE.MeshLambertMaterial({ vertexColors: true }));
      mesh.castShadow = false;
      group.add(mesh);
    }
    const glow = this._compile(true);
    if (glow) {
      group.add(new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true })));
    }
    for (const child of group.children) {
      child.geometry.translate(-cx, -minY, -cz);
    }
    group.scale.setScalar(scale);
    return group;
  }
}

// Convenience: a chunky single box mesh (walls, floors, big props).
export function slab(w, h, d, color, opts = {}) {
  const mat = opts.basic
    ? new THREE.MeshBasicMaterial({ color })
    : new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  return mesh;
}
