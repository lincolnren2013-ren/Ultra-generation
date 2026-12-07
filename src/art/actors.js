import * as THREE from 'three'
import { CHARS } from '../shared/defs.js'
import { MAT, add, box, capsule, lathe } from './materials.js'
import { cloneMesh } from './assets.js'
import { buildMelee, buildWeapon } from './guns.js'
import { createRig } from './motions.js'

const HAND = {
  vesper: [-0.12, 1.1, 0.2],
  gaff: [-0.16, 1.16, 0.24],
  sable: [-0.2, 1.2, 0.22],
  nyx: [-0.1, 1.28, 0.18],
}

function buildBaked(character, team, mesh) {
  const spec = CHARS[character] || CHARS.vesper
  const group = new THREE.Group()
  const body = new THREE.Group()
  group.add(body)
  const meshRoot = new THREE.Group()
  meshRoot.rotation.y = Math.PI
  body.add(meshRoot)
  meshRoot.add(mesh)

  const gunMount = new THREE.Group()
  const hand = HAND[character] || HAND.vesper
  gunMount.position.set(hand[0], hand[1], hand[2])
  meshRoot.add(gunMount)
  const gun = buildWeapon(spec.weapon)
  if (!gun.gltf) gun.group.rotation.y = Math.PI
  gunMount.add(gun.group)

  if (spec.meleeId === 'hookblade') {
    const blade = buildMelee('hookblade')
    blade.position.set(0.22, 0.92, -0.04)
    blade.rotation.set(-Math.PI / 2, 0.2, 0.5)
    meshRoot.add(blade)
  }

  const crown = character === 'nyx' ? 2.55 : character === 'gaff' ? 2.2 : 2.08
  const tag = textSprite('', team === 1 ? '#ffd0c6' : '#dff6ff')
  tag.position.y = crown
  group.add(tag)
  const mark = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.02, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.95, depthTest: false }),
  )
  mark.rotation.x = Math.PI / 2
  mark.position.y = crown - 0.08
  mark.visible = false
  group.add(mark)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, color: '#000', opacity: 0.4 }),
  )
  shadow.rotation.x = -Math.PI / 2
  const visorMat = mesh.userData.visor || new THREE.MeshStandardMaterial({ color: spec.color, emissive: spec.color })
  const dummy = () => new THREE.Group()
  return {
    group, legL: dummy(), legR: dummy(), shinL: dummy(), shinR: dummy(),
    armL: dummy(), armR: dummy(), body, head: dummy(), visorMat, tag, mark, shadow,
    gunMount, weaponId: spec.weapon, color: spec.color, baked: true,
  }
}

function kitMaterials(spec, team) {
  const armorColor = new THREE.Color(spec.color).lerp(new THREE.Color(team === 1 ? '#f4e0d8' : '#e8eef3'), 0.22)
  const armor = new THREE.MeshStandardMaterial({
    color: armorColor, metalness: 0.55, roughness: 0.34, envMapIntensity: 0.9,
  })
  const cloth = new THREE.MeshStandardMaterial({
    color: team === 1 ? '#5c3b34' : '#24343e', metalness: 0.06, roughness: 0.86,
  })
  const plate = new THREE.MeshStandardMaterial({
    color: armorColor.clone().multiplyScalar(0.82), metalness: 0.7, roughness: 0.26, envMapIntensity: 1,
  })
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: '#0e1c28', emissive: spec.color, emissiveIntensity: 0.9,
    metalness: 0.2, roughness: 0.06, transmission: 0.25, thickness: 0.15, envMapIntensity: 1.3,
  })
  const eye = new THREE.MeshStandardMaterial({
    color: '#ffffff', emissive: spec.color, emissiveIntensity: 2.4, roughness: 0.2,
  })
  const accent = new THREE.MeshStandardMaterial({
    color: spec.color, emissive: spec.color, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.3,
  })
  const skin = new THREE.MeshStandardMaterial({ color: '#c9a184', roughness: 0.68, metalness: 0.02 })
  return { armor, cloth, plate, visorMat, eye, accent, skin }
}

export function buildViewArm(color) {
  const cloth = new THREE.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.48 })
  const g = new THREE.Group()
  const sleeve = capsule(g, 0.038, 0.16, cloth, 0.04, -0.02, 0.06, 0.9, 0.2, 0.4)
  sleeve.castShadow = true
  box(g, 0.06, 0.035, 0.07, MAT.grip, 0.02, -0.06, -0.04, 0.4, 0, 0.2, 0.008)
  box(g, 0.07, 0.018, 0.04, MAT.trim, 0.03, 0.01, 0.02, 0, 0, 0.4, 0.004)
  return g
}

function buildSkinned(character, team) {
  const spec = CHARS[character] || CHARS.vesper
  const rig = createRig(character, team)
  const group = new THREE.Group()
  const body = new THREE.Group()
  group.add(body)
  body.add(rig.holder)
  const tag = textSprite('', team === 1 ? '#ffd0c6' : '#dff6ff')
  tag.position.y = rig.crown
  group.add(tag)
  const mark = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.02, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.95, depthTest: false }),
  )
  mark.rotation.x = Math.PI / 2
  mark.position.y = rig.crown - 0.08
  mark.visible = false
  group.add(mark)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, color: '#000', opacity: 0.4 }),
  )
  shadow.rotation.x = -Math.PI / 2
  const dummy = () => new THREE.Group()
  return {
    group, legL: dummy(), legR: dummy(), shinL: dummy(), shinR: dummy(),
    armL: dummy(), armR: dummy(), body, head: dummy(), visorMat: rig.visorMat, tag, mark, shadow,
    gunMount: rig.gunMount, weaponId: spec.weapon, color: spec.color, baked: true, skinned: true, anim: rig.anim,
    muzzleSign: rig.muzzleSign, skinMats: rig.skinMats, phaseFade: rig.phaseFade,
  }
}

export function buildActor(character, team) {
  return buildSkinned(character, team)
}

function buildProcedural(character, team) {
  const mesh = cloneMesh(`fighter-${character}`)
  if (mesh) return buildBaked(character, team, mesh)
  const spec = CHARS[character] || CHARS.vesper
  const { armor, cloth, plate, visorMat, eye, accent, skin } = kitMaterials(spec, team)
  const group = new THREE.Group()
  const slim = character === 'vesper' || character === 'nyx'
  const hip = character === 'sable' ? 0.14 : slim ? 0.1 : 0.12
  const chest = slim ? 0.28 : character === 'sable' ? 0.4 : 0.34

  function leg(side) {
    const upper = new THREE.Group()
    upper.position.set(hip * side, 0.94, 0)
    group.add(upper)
    capsule(upper, slim ? 0.055 : 0.068, 0.26, cloth, 0, -0.2, 0)
    box(upper, slim ? 0.1 : 0.12, 0.1, 0.04, plate, 0, -0.16, -0.05, 0, 0, 0, 0.012)
    const shin = new THREE.Group()
    shin.position.y = -0.38
    upper.add(shin)
    capsule(shin, slim ? 0.048 : 0.058, 0.22, armor, 0, -0.16, 0.01)
    box(shin, 0.09, 0.05, 0.035, accent, 0, -0.02, -0.045, 0, 0, 0, 0.008)
    box(shin, 0.1, 0.07, 0.16, MAT.rubber, 0, -0.32, 0.04, 0, 0, 0, 0.012)
    return { upper, shin }
  }
  const left = leg(-1)
  const right = leg(1)

  const body = new THREE.Group()
  group.add(body)
  add(body, lathe(character === 'sable' ? [0.16, 0.22, 0.2, 0.15, 0.12] : slim ? [0.1, 0.15, 0.13, 0.1, 0.08] : [0.12, 0.17, 0.15, 0.11, 0.09], 0.48, 16), armor, 0, 1.16, 0)
  box(body, chest * 0.72, 0.26, 0.045, plate, 0, 1.22, -0.1, 0, 0, 0, 0.012)
  box(body, 0.07, 0.16, 0.02, accent, 0, 1.24, -0.125, 0, 0, 0, 0.004)
  box(body, chest * 0.9, 0.07, 0.2, MAT.rubber, 0, 0.96, 0, 0, 0, 0, 0.012)
  capsule(body, slim ? 0.07 : 0.085, 0.06, cloth, 0, 1.46, 0)
  box(body, 0.18, 0.24, 0.07, plate, 0, 1.2, 0.12, 0, 0, 0, 0.01)

  const head = new THREE.Group()
  head.position.set(0, 1.64, 0)
  body.add(head)
  const helmR = character === 'sable' ? 0.15 : slim ? 0.12 : 0.135
  add(head, new THREE.SphereGeometry(helmR, 18, 14), armor, 0, 0.04, 0)
  add(head, lathe([0.05, 0.07, 0.045], 0.08, 12), skin, 0, -0.02, -0.05)
  const visor = add(head, new THREE.SphereGeometry(helmR * 0.72, 16, 10), visorMat, 0, 0.02, -0.07)
  visor.scale.set(1.15, 0.55, 0.45)
  visor.castShadow = false
  box(head, 0.04, 0.016, 0.012, eye, -0.035, 0.03, -helmR * 0.85, 0, 0, 0, 0.002)
  box(head, 0.04, 0.016, 0.012, eye, 0.035, 0.03, -helmR * 0.85, 0, 0, 0, 0.002)
  box(head, helmR * 1.5, 0.025, 0.06, plate, 0, helmR * 0.55, -0.02, 0, 0, 0, 0.006)

  if (character === 'vesper') {
    for (const side of [1, -1]) {
      const fin = box(head, 0.1, 0.18, 0.016, accent, 0.08 * side, 0.12, 0, 0, 0, -0.5 * side, 0.004)
      fin.castShadow = true
    }
    box(body, 0.1, 0.16, 0.08, accent, 0, 1.16, 0.14, 0, 0, 0, 0.01)
  } else if (character === 'gaff') {
    box(body, 0.2, 0.04, 0.04, accent, -0.18, 1.3, -0.02, 0, 0, 0.5, 0.006)
    box(body, 0.05, 0.1, 0.04, accent, -0.24, 1.34, 0, 0, 0, 0, 0.006)
    box(body, 0.14, 0.12, 0.08, plate, 0, 1.22, 0.14, 0, 0, 0, 0.01)
  } else if (character === 'sable') {
    box(body, 0.18, 0.08, 0.18, plate, chest * 0.42, 1.38, 0, 0, 0, 0, 0.016)
    box(body, 0.18, 0.08, 0.18, plate, -chest * 0.42, 1.38, 0, 0, 0, 0, 0.016)
    box(body, 0.3, 0.34, 0.05, plate, 0, 1.18, 0.15, 0, 0, 0, 0.012)
  } else {
    box(head, 0.035, 0.18, 0.1, accent, 0, 0.16, 0.02, 0, 0, 0, 0.004)
    box(group, 0.24, 0.42, 0.028, cloth, 0, 0.86, 0.12, 0, 0, 0, 0.006)
  }

  const armL = new THREE.Group()
  const armR = new THREE.Group()
  armL.position.set(-chest * 0.55, 1.38, 0)
  armR.position.set(chest * 0.55, 1.38, 0)
  body.add(armL, armR)
  for (const arm of [armL, armR]) {
    capsule(arm, slim ? 0.04 : 0.05, 0.2, cloth, 0, -0.16, 0)
    box(arm, 0.09, 0.08, 0.035, plate, 0, -0.08, -0.03, 0, 0, 0, 0.008)
    capsule(arm, 0.036, 0.04, MAT.rubber, 0, -0.32, -0.01)
  }
  box(body, 0.12, 0.06, 0.12, plate, -chest * 0.48, 1.4, 0, 0, 0, 0, 0.01)
  box(body, 0.12, 0.06, 0.12, plate, chest * 0.48, 1.4, 0, 0, 0, 0, 0.01)

  const gunMount = new THREE.Group()
  gunMount.position.set(0, -0.34, -0.04)
  gunMount.rotation.x = 1.15
  const gun = buildWeapon(spec.weapon)
  gun.group.scale.setScalar(0.7)
  gunMount.add(gun.group)
  armR.add(gunMount)

  const tag = textSprite('', team === 1 ? '#ffd0c6' : '#dff6ff')
  group.add(tag)
  const mark = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.02, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.95, depthTest: false }),
  )
  mark.rotation.x = Math.PI / 2
  mark.position.y = 2.25
  mark.visible = false
  group.add(mark)

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, color: '#000', opacity: 0.4 }),
  )
  shadow.rotation.x = -Math.PI / 2
  return {
    group, legL: left.upper, legR: right.upper, shinL: left.shin, shinR: right.shin,
    armL, armR, body, head, visorMat, tag, mark, shadow, gunMount, weaponId: spec.weapon, color: spec.color,
  }
}

let shadowMap = null
function shadowTexture() {
  if (shadowMap) return shadowMap
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(64, 64, 6, 64, 64, 64)
  grd.addColorStop(0, 'rgba(0,0,0,0.7)')
  grd.addColorStop(0.6, 'rgba(0,0,0,0.18)')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  shadowMap = new THREE.CanvasTexture(c)
  return shadowMap
}

export function textSprite(text, color) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const g = c.getContext('2d')
  g.font = '600 28px Oswald, sans-serif'
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 128, 34)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  sprite.scale.set(1.6, 0.4, 1)
  sprite.position.y = 2.3
  return sprite
}
