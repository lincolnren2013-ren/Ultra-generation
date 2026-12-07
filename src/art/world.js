import * as THREE from 'three'
import { BOXES, MAP_SCALE, POINTS } from '../shared/defs.js'
import { MAT, add, box, lathe } from './materials.js'
import { buildMelee, buildWeapon } from './guns.js'

function centerOf(b) {
  return {
    x: (b.minX + b.maxX) / 2,
    y: (b.minY + b.maxY) / 2,
    z: (b.minZ + b.maxZ) / 2,
    w: b.maxX - b.minX,
    h: b.maxY - b.minY,
    d: b.maxZ - b.minZ,
  }
}

function dressWall(b) {
  const c = centerOf(b)
  const g = new THREE.Group()
  const alongX = c.w > c.d
  const length = alongX ? c.w : c.d
  const thick = Math.min(c.w, c.d)
  const h = c.h
  const coreW = alongX ? length - 0.08 : thick - 0.12
  const coreD = alongX ? thick - 0.12 : length - 0.08
  box(g, coreW, h - 0.22, coreD, MAT.concrete, 0, h * 0.48, 0, 0, 0, 0, 0.06)
  box(g, alongX ? length - 0.02 : thick - 0.04, 0.14, alongX ? thick - 0.04 : length - 0.02, MAT.stoneAlt, 0, 0.08, 0, 0, 0, 0, 0.03)
  box(g, alongX ? length : thick * 0.98, 0.08, alongX ? thick * 0.98 : length, MAT.trim, 0, h - 0.05, 0, 0, 0, 0, 0.02)
  const bays = Math.max(3, Math.round(length / 2.6))
  for (let i = 0; i < bays; i++) {
    const t = -length / 2 + (length / bays) * (i + 0.5)
    const px = alongX ? t : 0
    const pz = alongX ? 0 : t
    box(g, alongX ? 0.14 : thick * 0.62, h - 0.24, alongX ? thick * 0.62 : 0.14, MAT.concreteDark, px, h * 0.46, pz, 0, 0, 0, 0.02)
    for (const sign of [1, -1]) {
      const face = sign * (thick * 0.46)
      const wx = alongX ? t : face
      const wz = alongX ? face : t
      const ww = alongX ? 0.72 : 0.03
      const wd = alongX ? 0.03 : 0.72
      box(g, ww, 0.7, wd, MAT.glass, wx, h * 0.58, wz, 0, 0, 0, 0.01)
      box(g, alongX ? 0.8 : 0.045, 0.045, alongX ? 0.045 : 0.8, MAT.trim, wx, h * 0.58 + 0.38, wz, 0, 0, 0, 0.008)
      box(g, alongX ? 0.8 : 0.045, 0.045, alongX ? 0.045 : 0.8, MAT.trim, wx, h * 0.58 - 0.38, wz, 0, 0, 0, 0.008)
    }
  }
  box(g, alongX ? length * 0.96 : 0.045, 0.035, alongX ? 0.045 : length * 0.96, MAT.metal, 0, h - 0.16, alongX ? thick * 0.4 : 0, 0, 0, 0, 0.008)
  g.position.set(c.x, b.minY, c.z)
  return g
}

function dressCover(b) {
  const c = centerOf(b)
  const g = new THREE.Group()
  const alongX = c.w >= c.d
  const length = alongX ? c.w : c.d
  const thick = alongX ? c.d : c.w
  const baseW = alongX ? length * 0.96 : thick * 0.92
  const baseD = alongX ? thick * 0.92 : length * 0.96
  const topW = alongX ? length * 0.86 : thick * 0.55
  const topD = alongX ? thick * 0.55 : length * 0.86
  box(g, baseW, c.h * 0.55, baseD, MAT.concrete, 0, c.h * 0.28, 0, 0, 0, 0, 0.06)
  const capR = Math.min(thick, 0.55) * 0.42
  const cap = new THREE.CapsuleGeometry(capR, Math.max(0.2, length * 0.72), 4, 10)
  cap.rotateZ(alongX ? Math.PI / 2 : 0)
  if (!alongX) cap.rotateX(Math.PI / 2)
  const capMesh = new THREE.Mesh(cap, MAT.concreteDark)
  capMesh.position.y = c.h * 0.62
  capMesh.castShadow = capMesh.receiveShadow = true
  g.add(capMesh)
  box(g, topW, c.h * 0.12, topD, MAT.metal, 0, c.h * 0.7, 0, 0, 0, 0, 0.02)
  const face = thick * 0.42
  const pw = alongX ? length * 0.55 : 0.03
  const pd = alongX ? 0.03 : length * 0.55
  box(g, pw, c.h * 0.32, pd, MAT.concreteDark, alongX ? 0 : face, c.h * 0.4, alongX ? face : 0, 0, 0, 0, 0.008)
  box(g, pw, c.h * 0.32, pd, MAT.concreteDark, alongX ? 0 : -face, c.h * 0.4, alongX ? -face : 0, 0, 0, 0, 0.008)
  box(g, alongX ? length * 0.62 : 0.08, 0.05, alongX ? 0.08 : length * 0.62, MAT.hazard, 0, c.h * 0.66, alongX ? thick * 0.22 : 0, 0, 0, 0, 0.006)
  for (const end of [1, -1]) {
    const ex = alongX ? end * length * 0.46 : 0
    const ez = alongX ? 0 : end * length * 0.46
    box(g, alongX ? 0.06 : thick * 0.7, c.h * 0.85, alongX ? thick * 0.7 : 0.06, MAT.trim, ex, c.h * 0.42, ez, 0, 0, 0, 0.012)
  }
  g.position.set(c.x, b.minY, c.z)
  return g
}

function dressColumn(b) {
  const c = centerOf(b)
  const g = new THREE.Group()
  const r = Math.min(c.w, c.d) * 0.36
  const shaft = add(g, lathe([r * 1.25, r, r * 0.9, r * 0.95, r * 1.2], c.h, 14), MAT.stone, 0, c.h / 2, 0)
  shaft.castShadow = shaft.receiveShadow = true
  add(g, new THREE.TorusGeometry(r * 1.2, 0.04, 8, 18), MAT.bronze, 0, c.h * 0.78, 0, Math.PI / 2)
  add(g, new THREE.CylinderGeometry(r * 1.35, r * 1.35, 0.1, 12), MAT.stoneAlt, 0, 0.06, 0)
  g.position.set(c.x, b.minY, c.z)
  return g
}

function dressMonument(b) {
  const c = centerOf(b)
  const g = new THREE.Group()
  const shaft = add(g, lathe([0.85, 0.7, 0.48, 0.28, 0.14], c.h, 20), MAT.bronze, 0, c.h / 2, 0)
  shaft.castShadow = shaft.receiveShadow = true
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4
    box(g, 0.1, c.h * 0.62, 0.22, MAT.stone, Math.cos(a) * 0.5, c.h * 0.34, Math.sin(a) * 0.5, 0, -a, 0, 0.02)
  }
  add(g, new THREE.TorusGeometry(0.4, 0.028, 8, 24), MAT.lime, 0, c.h * 0.84, 0, Math.PI / 2)
  box(g, 1.4, 0.1, 1.4, MAT.stoneAlt, 0, 0.06, 0, 0, 0, 0, 0.04)
  g.position.set(c.x, b.minY, c.z)
  return g
}

function dressStair(b) {
  const c = centerOf(b)
  const g = new THREE.Group()
  const alongX = c.w >= c.d
  const length = (alongX ? c.w : c.d) * 0.98
  const thick = (alongX ? c.d : c.w) * 0.96
  box(g, alongX ? length : thick, c.h * 0.92, alongX ? thick : length, MAT.stone, 0, c.h * 0.46, 0, 0, 0, 0, 0.025)
  box(g, alongX ? length * 0.98 : 0.05, 0.03, alongX ? 0.05 : length * 0.98, MAT.trim, 0, c.h - 0.02, 0, 0, 0, 0, 0.006)
  g.position.set(c.x, b.minY, c.z)
  return g
}

function dressHill(b) {
  const c = centerOf(b)
  const g = new THREE.Group()
  box(g, 8.3, c.h * 0.7, 8.3, MAT.stone, 0, c.h * 0.34, 0, 0, 0, 0, 0.08)
  for (let ix = -3; ix <= 3; ix++) {
    for (let iz = -3; iz <= 3; iz++) {
      if (Math.abs(ix) === 3 && Math.abs(iz) === 3) continue
      box(g, 1.12, 0.06, 1.12, (ix + iz) % 2 === 0 ? MAT.stone : MAT.stoneAlt, ix * 1.26, c.h - 0.035, iz * 1.26, 0, 0, 0, 0.015)
    }
  }
  box(g, 8.4, 0.045, 0.08, MAT.metal, 0, c.h - 0.02, 4.1, 0, 0, 0, 0.01)
  box(g, 8.4, 0.045, 0.08, MAT.metal, 0, c.h - 0.02, -4.1, 0, 0, 0, 0.01)
  box(g, 0.08, 0.045, 8.4, MAT.metal, 4.1, c.h - 0.02, 0, 0, 0, 0, 0.01)
  box(g, 0.08, 0.045, 8.4, MAT.metal, -4.1, c.h - 0.02, 0, 0, 0, 0, 0.01)
  g.position.set(c.x, b.minY, c.z)
  return g
}

function dressTruss(b) {
  const c = centerOf(b)
  const g = new THREE.Group()
  const alongX = c.w > c.d
  const length = alongX ? c.w : c.d
  const n = 5
  for (let i = 0; i < n; i++) {
    const t = -length * 0.4 + (length * 0.8 / (n - 1)) * i
    const x = alongX ? t : 0
    const z = alongX ? 0 : t
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6), MAT.metal, x, -0.1, z)
    const lamp = add(g, new THREE.SphereGeometry(0.08, 12, 10), lampMaterial(i), x, -0.42, z)
    lamp.castShadow = false
    const light = new THREE.PointLight(LAMP_COLORS[i % LAMP_COLORS.length], 6, 7 * MAP_SCALE, 2)
    light.position.set(x, -0.42, z)
    g.add(light)
  }
  box(g, alongX ? length * 0.82 : 0.05, 0.04, alongX ? 0.05 : length * 0.82, MAT.metal, 0, 0.02, 0, 0, 0, 0, 0.008)
  g.position.set(c.x, b.maxY, c.z)
  return g
}

const LAMP_COLORS = ['#35e4ff', '#ff4ad4', '#ffb020', '#d6f25a']
let lampSerial = 0

function lampMaterial(i) {
  const color = LAMP_COLORS[i % LAMP_COLORS.length]
  return new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 2.5, roughness: 0.18,
  })
}

function lampPost(x, z) {
  const i = lampSerial++
  const g = new THREE.Group()
  box(g, 0.08, 3.05, 0.08, MAT.polymer, 0, 1.52, 0, 0, 0, 0, 0.015)
  const bulb = add(g, new THREE.SphereGeometry(0.13, 14, 12), lampMaterial(i), 0, 3.22, 0)
  bulb.castShadow = false
  const light = new THREE.PointLight(LAMP_COLORS[i % LAMP_COLORS.length], 10, 8.5 * MAP_SCALE, 2)
  light.position.set(0, 3.15, 0)
  g.add(light)
  g.position.set(x, 0, z)
  return g
}

function skyMaterial() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')
  const grd = g.createLinearGradient(0, 0, 0, 512)
  grd.addColorStop(0, '#2a1460')
  grd.addColorStop(0.28, '#e45aa8')
  grd.addColorStop(0.52, '#3ec8e6')
  grd.addColorStop(0.74, '#e6b04a')
  grd.addColorStop(1, '#f2c56a')
  g.fillStyle = grd
  g.fillRect(0, 0, 1024, 512)
  g.fillStyle = 'rgba(255,255,255,0.22)'
  for (let i = 0; i < 18; i++) {
    g.beginPath()
    g.ellipse((i * 149) % 1024, 70 + (i % 4) * 22, 80 + (i % 3) * 30, 16, 0.15, 0, Math.PI * 2)
    g.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
}

function skyDome() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(150, 28, 18), skyMaterial())
  mesh.frustumCulled = false
  mesh.renderOrder = -2
  return mesh
}

export function environmentScene() {
  const scene = new THREE.Scene()
  scene.add(skyDome())
  scene.add(new THREE.HemisphereLight('#c9a0ff', '#e6b15a', 1.1))
  const sun = new THREE.DirectionalLight('#ffd27a', 2)
  sun.position.set(20, 30, 10)
  scene.add(sun)
  return scene
}

export function buildEnvironment(scene) {
  scene.add(skyDome())
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ffd27a', fog: false, depthWrite: false }),
  )
  sun.position.set(46 * MAP_SCALE, 74, 28 * MAP_SCALE)
  scene.add(sun)
  const blocks = [
    [36, 10, 26, 8, 5], [44, 14, -18, 6, 6], [-38, 12, 22, 7, 5], [-46, 16, -14, 6, 7],
  ].map(([x, h, z, w, d]) => [x * MAP_SCALE, h, z * MAP_SCALE, w * MAP_SCALE, d * MAP_SCALE])
  for (const [x, h, z, w, d] of blocks) {
    const block = box(scene, w, h, d, MAT.concreteDark, x, h / 2, z, 0, 0, 0, 0.2)
    block.castShadow = false
    const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, h * 0.45), MAT.glass)
    win.position.set(x * 0.92, h * 0.55, z * 0.92)
    win.lookAt(0, h * 0.5, 0)
    scene.add(win)
  }
}

function floorGeo(w, d) {
  const geo = new THREE.PlaneGeometry(w, d)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.85, uv.getY(i) * d * 0.85)
  return geo
}

export function buildArena(scene) {
  const root = new THREE.Group()
  scene.add(root)
  const floor = new THREE.Mesh(floorGeo(46 * MAP_SCALE, 40 * MAP_SCALE), MAT.concrete)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  root.add(floor)
  const lane = new THREE.Mesh(floorGeo(24 * MAP_SCALE, 2.2 * MAP_SCALE), MAT.metal)
  lane.rotation.x = -Math.PI / 2
  lane.position.y = 0.02
  lane.receiveShadow = true
  root.add(lane)
  const skirt = new THREE.Mesh(new THREE.CircleGeometry(78 * MAP_SCALE, 36), MAT.dirt)
  skirt.rotation.x = -Math.PI / 2
  skirt.position.y = -0.04
  root.add(skirt)

  for (const b of BOXES) {
    const monument = b.tag === 'pillar' && b.minY > 0.5
    if (b.tag === 'wall') root.add(dressWall(b))
    else if (b.tag === 'cover') root.add(dressCover(b))
    else if (monument) root.add(dressMonument(b))
    else if (b.tag === 'pillar') root.add(dressColumn(b))
    else if (b.tag === 'stair') root.add(dressStair(b))
    else if (b.tag === 'hill') root.add(dressHill(b))
    else if (b.tag === 'truss') root.add(dressTruss(b))
  }

  lampSerial = 0
  root.add(
    lampPost(-7.2 * MAP_SCALE, -7.2 * MAP_SCALE),
    lampPost(7.2 * MAP_SCALE, 7.2 * MAP_SCALE),
    lampPost(-7.4 * MAP_SCALE, 7.5 * MAP_SCALE),
    lampPost(7.5 * MAP_SCALE, -7.3 * MAP_SCALE),
  )
  box(root, 0.7, 0.5, 0.7, MAT.polymer, 11.1 * MAP_SCALE, 0.26, 0.15 * MAP_SCALE, 0, 0, 0, 0.04)
  box(root, 0.72, 0.06, 0.72, MAT.trim, 11.1 * MAP_SCALE, 0.54, 0.15 * MAP_SCALE, 0, 0, 0, 0.01)
  box(root, 0.7, 0.5, 0.7, MAT.polymer, -11.1 * MAP_SCALE, 0.26, -0.2 * MAP_SCALE, 0, 0, 0, 0.04)

  const beacons = {}
  for (const id of ['A', 'B', 'C']) {
    const pt = POINTS[id]
    const g = new THREE.Group()
    g.position.set(pt.x, (pt.y || 0) + 0.06, pt.z)
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(pt.r * 0.72, 0.04, 8, 40),
      new THREE.MeshStandardMaterial({ color: '#efe8d8', emissive: '#efe8d8', emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.2 }),
    )
    torus.rotation.x = Math.PI / 2
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.16, 2.4, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#efe8d8', transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
    )
    beam.position.y = 1.3
    g.add(torus, beam)
    root.add(g)
    beacons[id] = { torus, beam, y: pt.y || 0 }
  }
  const hill = BOXES.find((b) => b.tag === 'hill')
  const hillRing = new THREE.Mesh(new THREE.TorusGeometry(3.55 * MAP_SCALE, 0.03, 8, 48), MAT.lime)
  hillRing.rotation.x = Math.PI / 2
  hillRing.position.y = (hill ? hill.maxY : 1.12 * MAP_SCALE) + 0.06
  root.add(hillRing)
  return { beacons, root }
}

export function padMesh(pad) {
  const g = new THREE.Group()
  const color = pad.melee ? '#e7d2ff' : '#9be7ff'
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.03, 8, 20),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.75, roughness: 0.35 }),
  )
  ring.rotation.x = Math.PI / 2
  const icon = pad.gun ? buildWeapon(pad.gun).group : buildMelee(pad.melee)
  icon.position.y = 0.55
  icon.rotation.y = 0.8
  icon.scale.setScalar(pad.gun ? 0.8 : 1)
  g.add(ring, icon)
  g.position.set(pad.x, (pad.y || 0) + 0.04, pad.z)
  return g
}

export function relicMesh() {
  const g = new THREE.Group()
  add(g, lathe([0.08, 0.16, 0.1, 0.18, 0.06], 0.42, 12), MAT.bronze, 0, 0.24, 0)
  add(g, new THREE.TorusGeometry(0.22, 0.018, 8, 18), MAT.lime, 0, 0.08, 0, Math.PI / 2)
  return g
}
