import { Group } from 'three'
import { MAT, add, box, cylZ, lathe } from './materials.js'
import { holdable } from './assets.js'

const KINDS = {
  smg: { body: 0.22, barrel: 0.16, bore: 0.008, mag: 0.09, grip: 0.07, stock: 0.06, scope: 0, tubes: 1 },
  shot: { body: 0.24, barrel: 0.22, bore: 0.012, mag: 0, grip: 0.06, stock: 0.11, scope: 0, tubes: 2 },
  ar: { body: 0.26, barrel: 0.2, bore: 0.008, mag: 0.1, grip: 0.075, stock: 0.1, scope: 0.06, tubes: 1 },
  dmr: { body: 0.28, barrel: 0.3, bore: 0.007, mag: 0.08, grip: 0.065, stock: 0.13, scope: 0.12, tubes: 1 },
  pistol: { body: 0.12, barrel: 0.08, bore: 0.007, mag: 0.06, grip: 0.078, stock: 0, scope: 0, tubes: 1 },
  sting: { body: 0.13, barrel: 0.07, bore: 0.007, mag: 0, grip: 0.07, stock: 0, scope: 0, tubes: 1, cyl: 1 },
  needle: { body: 0.18, barrel: 0.18, bore: 0.005, mag: 0.11, grip: 0.055, stock: 0.05, scope: 0, tubes: 1 },
  burst: { body: 0.22, barrel: 0.12, bore: 0.008, mag: 0.07, grip: 0.055, stock: 0.08, scope: 0.045, tubes: 1 },
  semi: { body: 0.3, barrel: 0.28, bore: 0.007, mag: 0.065, grip: 0.06, stock: 0.15, scope: 0.1, tubes: 1 },
  scatter: { body: 0.18, barrel: 0.16, bore: 0.013, mag: 0, grip: 0.06, stock: 0.06, scope: 0, tubes: 2 },
  lmg: { body: 0.3, barrel: 0.24, bore: 0.01, mag: 0.13, grip: 0.065, stock: 0.11, scope: 0.04, tubes: 1, box: 1 },
  cannon: { body: 0.26, barrel: 0.22, bore: 0.018, mag: 0.09, grip: 0.065, stock: 0.09, scope: 0, tubes: 1 },
  glassbow: { body: 0.16, barrel: 0.42, bore: 0.004, mag: 0, grip: 0.05, stock: 0, scope: 0.16, tubes: 1 },
  whisper: { body: 0.2, barrel: 0.26, bore: 0.005, mag: 0.07, grip: 0.05, stock: 0.08, scope: 0.05, tubes: 1 },
  riot: { body: 0.2, barrel: 0.14, bore: 0.014, mag: 0, grip: 0.07, stock: 0.04, scope: 0, tubes: 2 },
  sunspike: { body: 0.28, barrel: 0.3, bore: 0.02, mag: 0.08, grip: 0.07, stock: 0.1, scope: 0, tubes: 1 },
  halo: { body: 0.24, barrel: 0.22, bore: 0.008, mag: 0.08, grip: 0.06, stock: 0.12, scope: 0.14, tubes: 1 },
  coil: { body: 0.2, barrel: 0.14, bore: 0.006, mag: 0.1, grip: 0.055, stock: 0.05, scope: 0, tubes: 1 },
  splinter: { body: 0.18, barrel: 0.2, bore: 0.011, mag: 0, grip: 0.06, stock: 0.08, scope: 0, tubes: 2 },
  lance: { body: 0.32, barrel: 0.36, bore: 0.006, mag: 0.07, grip: 0.06, stock: 0.16, scope: 0.16, tubes: 1 },
  breaker: { body: 0.24, barrel: 0.18, bore: 0.009, mag: 0.11, grip: 0.07, stock: 0.1, scope: 0.04, tubes: 1, box: 1 },
}

export function buildWeapon(kind) {
  const held = holdable(kind)
  if (held) return held
  const spec = KINDS[kind] || KINDS.ar
  const group = new Group()
  const muzzle = new Group()
  const z = -spec.body * 0.25
  box(group, 0.062, 0.058, spec.body, MAT.polymer, 0, 0.028, z, 0, 0, 0, 0.014)
  box(group, 0.05, 0.02, spec.body * 0.74, MAT.steel, 0, 0.064, z + 0.01, 0, 0, 0, 0.006)
  for (let i = 0; i < 5; i++) {
    box(group, 0.052, 0.004, 0.007, MAT.polymer, 0, 0.07, z + spec.body * 0.28 - i * 0.012, 0, 0, 0, 0.001)
  }
  const span = spec.tubes === 1 ? [0] : [-0.014, 0.014]
  const barrelZ = z - spec.body * 0.5
  for (const x of span) {
    cylZ(group, spec.barrel, spec.bore, MAT.steel, x, 0.034, barrelZ - spec.barrel * 0.5)
    cylZ(group, 0.034, spec.bore * 1.85, MAT.trim, x, 0.034, barrelZ - spec.barrel - 0.012)
  }
  box(group, 0.034, spec.grip, 0.046, MAT.grip, 0.004, -spec.grip * 0.42, z + spec.body * 0.22, 0.28, 0, 0.04, 0.01)
  for (let i = 0; i < 3; i++) {
    box(group, 0.036, 0.006, 0.01, MAT.rubber, 0.01, -0.02 - i * 0.018, z + spec.body * 0.2, 0.28, 0, 0, 0.002)
  }
  if (spec.mag) {
    box(group, 0.03, spec.mag, 0.042, MAT.polymer, 0, -0.015 - spec.mag * 0.45, z - 0.02, 0, 0, 0, 0.006)
    box(group, 0.036, 0.012, 0.048, MAT.trim, 0, -0.02 - spec.mag, z - 0.02, 0, 0, 0, 0.003)
  }
  if (spec.box) box(group, 0.08, 0.09, 0.055, MAT.polymer, 0.03, -0.05, z, 0, 0, 0, 0.008)
  if (spec.cyl) cylZ(group, 0.045, 0.018, MAT.bronze, 0, 0.012, z)
  if (spec.stock) {
    box(group, 0.028, 0.04, spec.stock, MAT.polymer, 0, 0.03, z + spec.body * 0.5 + spec.stock * 0.4, 0, 0, 0, 0.008)
    box(group, 0.04, 0.055, 0.02, MAT.grip, 0, 0.01, z + spec.body * 0.5 + spec.stock * 0.85, 0, 0, 0, 0.006)
  }
  box(group, 0.01, 0.028, 0.012, MAT.rubber, -0.012, 0.08, z + spec.body * 0.18, 0, 0, 0, 0.002)
  box(group, 0.01, 0.028, 0.012, MAT.rubber, 0.012, 0.08, z + spec.body * 0.18, 0, 0, 0, 0.002)
  box(group, 0.008, 0.022, 0.008, MAT.steel, 0, 0.074, barrelZ - spec.barrel * 0.2, 0, 0, 0, 0.002)
  box(group, 0.02, 0.012, 0.04, MAT.rubber, 0.03, 0.03, z, 0, 0, 0, 0.002)
  if (spec.scope) {
    cylZ(group, spec.scope, 0.014, MAT.polymer, 0, 0.09, z)
    cylZ(group, 0.016, 0.018, MAT.glass, 0, 0.09, z - spec.scope * 0.52)
    cylZ(group, 0.012, 0.016, MAT.glass, 0, 0.09, z + spec.scope * 0.42)
  }
  const tip = barrelZ - spec.barrel - 0.02
  muzzle.position.set(0, 0.034, tip)
  group.add(muzzle)
  return { group, muzzle }
}

export function buildMelee(id) {
  if (id === 'hookblade') {
    const held = holdable('hookblade')
    if (held) return held.group
  }
  const group = new Group()
  if (id === 'cleaver') {
    box(group, 0.12, 0.24, 0.014, MAT.steel, -0.02, 0.14, 0, 0, 0, 0, 0.004)
    box(group, 0.03, 0.05, 0.02, MAT.trim, 0, 0.02, 0, 0, 0, 0, 0.004)
    cylZ(group, 0.12, 0.014, MAT.grip, 0, -0.06, 0.02)
  } else if (id === 'baton') {
    cylZ(group, 0.46, 0.016, MAT.polymer, 0, 0.18, 0)
    cylZ(group, 0.1, 0.018, MAT.grip, 0, -0.04, 0)
    add(group, lathe([0.02, 0.028, 0.02], 0.04, 10), MAT.trim, 0, 0.4, 0)
  } else if (id === 'hookblade') {
    box(group, 0.18, 0.035, 0.014, MAT.bronze, 0.06, 0.05, 0, 0, 0, 0, 0.004)
    box(group, 0.045, 0.11, 0.014, MAT.bronze, 0.13, 0.09, 0, 0, 0, 0, 0.004)
    cylZ(group, 0.1, 0.013, MAT.grip, -0.02, -0.02, 0)
  } else if (id === 'ram') {
    box(group, 0.18, 0.18, 0.06, MAT.metal, 0, 0.12, 0, 0, 0, 0, 0.012)
    box(group, 0.1, 0.04, 0.07, MAT.trim, 0, 0.2, 0, 0, 0, 0, 0.006)
    cylZ(group, 0.1, 0.016, MAT.grip, 0, -0.02, 0)
  } else {
    box(group, 0.028, 0.24, 0.01, MAT.steel, 0, 0.14, 0, 0, 0, 0, 0.003)
    cylZ(group, 0.09, 0.013, MAT.grip, 0, -0.02, 0)
  }
  return group
}
