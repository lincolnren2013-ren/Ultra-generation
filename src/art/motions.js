import * as THREE from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { CHARS } from '../shared/defs.js'
import { cloneMesh } from './assets.js'
import { buildWeapon } from './guns.js'

const FILES = {
  run: '/motions/running.fbx',
  getup: '/motions/standing-up.fbx',
}

const loader = new FBXLoader()
const loaded = {}
async function readMotion(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`motion ${url} ${res.status}`)
  return loader.parse(await res.arrayBuffer(), '')
}
loaded.run = await readMotion(FILES.run)
loaded.getup = await readMotion(FILES.getup)

const template = loaded.run
template.traverse((obj) => {
  if (obj.isMesh) obj.frustumCulled = false
})

// Mixamo writes a zero-child bone of the same name under every joint.
// Sampling both produced two tracks per name, and the empty one froze the mesh in T-pose.
function stripLeafDupes(root) {
  const drop = []
  root.traverse((obj) => {
    if (!obj.isBone) return
    if (obj.parent?.isBone && obj.parent.name === obj.name && obj.children.length === 0) drop.push(obj)
  })
  for (const bone of drop) bone.removeFromParent()
}
stripLeafDupes(template)

const bindHips = template.getObjectByName('mixamorigHips')
const bindQuat = bindHips.quaternion.clone()
const bindXZ = { x: bindHips.position.x, z: bindHips.position.z }

function lockClip(clip) {
  const c = clip.clone()
  c.tracks = c.tracks.filter((track) => !track.name.endsWith('.scale'))
  const euler = new THREE.Euler(0, 0, 0, 'YXZ')
  const bindEuler = new THREE.Euler().setFromQuaternion(bindQuat, 'YXZ')
  const q = new THREE.Quaternion()
  for (const track of c.tracks) {
    if (track.name === 'mixamorigHips.position') {
      for (let i = 0; i < track.values.length; i += 3) {
        track.values[i] = bindXZ.x
        track.values[i + 2] = bindXZ.z
      }
    } else if (track.name === 'mixamorigHips.quaternion') {
      for (let i = 0; i < track.values.length; i += 4) {
        q.fromArray(track.values, i)
        euler.setFromQuaternion(q, 'YXZ')
        euler.y = bindEuler.y
        q.setFromEuler(euler)
        q.toArray(track.values, i)
      }
    }
  }
  return c
}

const clips = {
  run: lockClip(loaded.run.animations[0]),
  getup: lockClip(loaded.getup.animations[0]),
}

function holdPose(source, duration) {
  const sampler = cloneSkinned(template)
  const mixer = new THREE.AnimationMixer(sampler)
  const action = mixer.clipAction(source)
  action.play()
  mixer.update(Math.max(0.05, source.duration - 0.08))
  const tracks = []
  const seen = new Set()
  sampler.traverse((obj) => {
    if (!obj.isBone || seen.has(obj.name)) return
    seen.add(obj.name)
    const quat = obj.quaternion
    tracks.push(new THREE.QuaternionKeyframeTrack(
      `${obj.name}.quaternion`,
      [0, duration],
      [quat.x, quat.y, quat.z, quat.w, quat.x, quat.y, quat.z, quat.w],
    ))
  })
  const hips = sampler.getObjectByName('mixamorigHips')
  tracks.push(new THREE.VectorKeyframeTrack(
    'mixamorigHips.position',
    [0, duration],
    [hips.position.x, hips.position.y, hips.position.z, hips.position.x, hips.position.y, hips.position.z],
  ))
  return new THREE.AnimationClip('idle', duration, tracks)
}

clips.idle = holdPose(clips.getup, 1.35)

function parentToBone(mesh, bone, worldPos, worldQuat) {
  bone.updateWorldMatrix(true, false)
  const desired = new THREE.Matrix4().compose(worldPos, worldQuat, new THREE.Vector3(1, 1, 1))
  const local = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(desired)
  local.decompose(mesh.position, mesh.quaternion, mesh.scale)
  bone.add(mesh)
}

function peg(bone, size, mat, offset, rot) {
  if (!bone) return null
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  const world = new THREE.Vector3()
  bone.getWorldPosition(world)
  world.add(offset)
  const q = new THREE.Quaternion()
  if (rot) q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]))
  parentToBone(mesh, bone, world, q)
  return mesh
}

function skinLimb(rig, fromName, toName, thick, mat) {
  const from = rig.getObjectByName(fromName)
  const to = rig.getObjectByName(toName)
  if (!from || !to) return null
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  from.getWorldPosition(a)
  to.getWorldPosition(b)
  const dir = b.clone().sub(a)
  const len = dir.length()
  if (len < 1) return null
  dir.multiplyScalar(1 / len)
  const mid = a.clone().lerp(b, 0.5)
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, len * 0.82, thick), mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
  parentToBone(mesh, from, mid, q)
  return mesh
}

function teamTone(team, spec) {
  const skin = new THREE.Color(team === 1 ? '#d08a72' : '#e7b594')
  if (spec?.color) skin.lerp(new THREE.Color(spec.color), 0.16)
  return {
    skin,
    suit: team === 1 ? '#e23d86' : '#1aa8c4',
    visor: team === 1 ? '#ff7ec8' : '#7af6ff',
  }
}

const LOOKS = {
  vesper: { mesh: 'vesper', role: 'skirmish' },
  quill: { mesh: 'vesper', role: 'skirmish' },
  gaff: { mesh: 'gaff', role: 'hook' },
  sable: { mesh: 'sable', role: 'warden' },
  holt: { mesh: 'sable', role: 'warden' },
  nyx: { mesh: 'nyx', role: 'nyx' },
}

function paintSuit(mesh, spec, team, role) {
  const tone = teamTone(team, spec)
  const color = new THREE.Color(tone.suit)
  if (role === 'skirmish') color.lerp(new THREE.Color('#f3efe4'), 0.62)
  else if (role === 'hook') color.multiplyScalar(0.58)
  else if (role === 'warden') color.multiplyScalar(0.34)
  else color.lerp(new THREE.Color('#24143c'), 0.78)
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: role === 'warden' ? 0.86 : 0.64,
    metalness: 0.04,
    emissive: color.clone(),
    emissiveIntensity: role === 'skirmish' ? 0.14 : 0.05,
    envMapIntensity: 0.45,
    side: THREE.DoubleSide,
  })
  mesh.material = material
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return material
}

function pieceKind(name) {
  const n = (name || '').toLowerCase()
  if (n.includes('visor')) return 'visor'
  if (n.includes('coat')) return 'coat'
  if (n.includes('thorn')) return 'thorn'
  if (n.includes('ember')) return 'ember'
  if (n.includes('accent')) return 'accent'
  if (n.includes('armor')) return 'armor'
  if (n.includes('dark')) return 'dark'
  return 'other'
}

function keepPiece(role, kind) {
  if (kind === 'visor') return true
  if (role === 'skirmish') return kind === 'accent'
  if (role === 'hook') return kind === 'armor' || kind === 'accent' || kind === 'thorn'
  if (role === 'warden') return kind === 'armor' || kind === 'dark' || kind === 'accent' || kind === 'ember'
  return kind === 'coat' || kind === 'accent'
}

function bakeKit(src) {
  const pieces = []
  src.updateWorldMatrix(true, true)
  src.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return
    const pos = obj.geometry.getAttribute('position')
    const index = obj.geometry.getIndex()
    const arr = []
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld)
      arr.push(v.x * 100, v.y * 100, v.z * 100)
    }
    const ids = []
    const count = index ? index.count : pos.count
    for (let i = 0; i < count; i++) ids.push(index ? index.getX(i) : i)
    const mat = (Array.isArray(obj.material) ? obj.material[0] : obj.material).clone()
    const kind = pieceKind(mat.name)
    mat.envMapIntensity = 1.25
    if (kind === 'visor') {
      mat.emissive = mat.color.clone()
      mat.emissiveIntensity = 0.8
      mat.roughness = 0.14
    } else if (kind === 'armor' || kind === 'dark') {
      mat.metalness = Math.max(mat.metalness || 0, 0.6)
      mat.roughness = Math.min(mat.roughness ?? 0.45, 0.36)
    }
    pieces.push({ arr, ids, mat, kind })
  })
  return pieces
}

function pieceMesh(piece, fit, pred) {
  const src = piece.arr
  const keep = new Map()
  const pos = []
  const idx = []
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let t = 0; t < piece.ids.length; t += 3) {
    let ok = 0
    for (let k = 0; k < 3; k++) {
      const id = piece.ids[t + k]
      v[k].set(src[id * 3] * fit, src[id * 3 + 1] * fit, src[id * 3 + 2] * fit)
      if (pred(v[k])) ok += 1
    }
    if (ok < 2) continue
    for (let k = 0; k < 3; k++) {
      const id = piece.ids[t + k]
      if (!keep.has(id)) {
        keep.set(id, pos.length / 3)
        pos.push(v[k].x, v[k].y, v[k].z)
      }
      idx.push(keep.get(id))
    }
  }
  if (idx.length < 3) return null
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

function stylePiece(piece, role, tone) {
  const mat = piece.mat
  if (piece.kind === 'visor') {
    const color = role === 'nyx' ? '#c9a6ff' : tone.visor
    mat.color = new THREE.Color(color)
    mat.emissive = new THREE.Color(color)
    mat.emissiveIntensity = role === 'nyx' ? 2.2 : 2.4
    mat.roughness = 0.12
    return
  }
  if (role === 'warden' && (piece.kind === 'armor' || piece.kind === 'dark')) {
    mat.color.multiplyScalar(0.5)
    mat.metalness = 0.74
    mat.roughness = 0.3
  } else if (role === 'hook' && piece.kind === 'accent') {
    mat.metalness = 0.7
    mat.roughness = 0.28
    mat.color.lerp(new THREE.Color(tone.suit), 0.25)
  } else if (role === 'nyx' && piece.kind === 'coat') {
    mat.color.set('#3a2468')
    mat.emissive = new THREE.Color('#6a48c8')
    mat.emissiveIntensity = 0.4
    mat.roughness = 0.72
  } else if (piece.kind === 'accent' || piece.kind === 'ember') {
    mat.emissive = mat.color.clone()
    mat.emissiveIntensity = role === 'skirmish' ? 0.45 : 0.22
  } else {
    mat.color.lerp(new THREE.Color(tone.suit), 0.28)
  }
}

function attachKit(rig, meshId, team, role) {
  const src = cloneMesh(`fighter-${meshId}`)
  if (!src) return null
  const pieces = bakeKit(src).filter((piece) => keepPiece(role, piece.kind))
  if (!pieces.length) return null
  const tone = teamTone(team)
  for (const piece of pieces) stylePiece(piece, role, tone)
  rig.updateWorldMatrix(true, true)
  const headBone = rig.getObjectByName('mixamorigHead')
  const hips = rig.getObjectByName('mixamorigHips')
  const headPos = new THREE.Vector3()
  headBone.getWorldPosition(headPos)
  let maxY = 1
  for (const piece of pieces) {
    for (let i = 1; i < piece.arr.length; i += 3) maxY = Math.max(maxY, piece.arr[i])
  }
  const fit = (headPos.y + 16) / maxY
  let visor = null
  const mats = []
  for (const piece of pieces) {
    const geo = pieceMesh(piece, fit, () => true)
    const bone = piece.kind === 'visor' ? headBone : hips
    if (!geo || !bone) continue
    bone.updateWorldMatrix(true, false)
    geo.applyMatrix4(new THREE.Matrix4().copy(bone.matrixWorld).invert())
    const mat = piece.mat.clone()
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    bone.add(mesh)
    mats.push(mat)
    if (piece.kind === 'visor') visor = mat
  }
  return { visor, mats }
}

function dress(rig, character, spec, team) {
  const look = LOOKS[character] || LOOKS.vesper
  const surface = rig.getObjectByName('Beta_Surface')
  rig.traverse((obj) => {
    if (obj.isMesh && /joint/i.test(obj.name)) obj.visible = false
  })
  let suitMat = null
  if (surface) {
    suitMat = paintSuit(surface, spec, team, look.role)
    surface.visible = true
  }
  const kit = attachKit(rig, look.mesh, team, look.role)
  const tone = teamTone(team, spec)
  const head = rig.getObjectByName('mixamorigHead')
  const face = new THREE.MeshStandardMaterial({
    color: tone.visor,
    emissive: new THREE.Color(tone.visor),
    emissiveIntensity: 2.4,
    metalness: 0.12,
    roughness: 0.16,
  })
  if (!kit?.visor) peg(head, [14, 3.2, 1.2], face, new THREE.Vector3(0, 3, -10))
  const core = new THREE.MeshStandardMaterial({
    color: tone.skin,
    roughness: 0.72,
    metalness: 0.02,
    emissive: tone.skin.clone(),
    emissiveIntensity: 0.18,
    side: THREE.DoubleSide,
  })
  if (!surface) {
    const spine = rig.getObjectByName('mixamorigSpine')
    const spine1 = rig.getObjectByName('mixamorigSpine1')
    peg(spine, [20, 14, 9], core, new THREE.Vector3(0, -6, -5))
    peg(spine1, [18, 12, 8], core, new THREE.Vector3(0, -2, -4))
    skinLimb(rig, 'mixamorigHips', 'mixamorigSpine', 14, core)
    skinLimb(rig, 'mixamorigNeck', 'mixamorigHead', 8, core)
    for (const side of ['Left', 'Right']) {
      skinLimb(rig, `mixamorig${side}Arm`, `mixamorig${side}ForeArm`, 7, core)
      skinLimb(rig, `mixamorig${side}ForeArm`, `mixamorig${side}Hand`, 6, core)
      skinLimb(rig, `mixamorig${side}UpLeg`, `mixamorig${side}Leg`, 9, core)
      skinLimb(rig, `mixamorig${side}Leg`, `mixamorig${side}Foot`, 6, core)
    }
  }
  if (character === 'quill') {
    const accent = new THREE.MeshStandardMaterial({
      color: tone.visor, emissive: new THREE.Color(tone.visor), emissiveIntensity: 0.55,
      metalness: 0.4, roughness: 0.34, envMapIntensity: 1.15,
    })
    peg(head, [2.2, 30, 8], accent, new THREE.Vector3(6, 14, 0), [0.1, 0, -0.15])
    peg(head, [2.2, 30, 8], accent, new THREE.Vector3(-6, 14, 0), [0.1, 0, 0.15])
  }
  const mats = []
  if (suitMat) mats.push(suitMat)
  if (kit?.mats) mats.push(...kit.mats)
  return { visor: kit?.visor || face, mats }
}

function alignMuzzle(muzzleAxis, direction) {
  const q = new THREE.Quaternion().setFromUnitVectors(muzzleAxis, direction)
  const up = new THREE.Vector3(0, 1, 0)
  const y = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
  const yFlat = y.clone().projectOnPlane(direction)
  const hint = up.clone().projectOnPlane(direction)
  if (yFlat.lengthSq() > 1e-6 && hint.lengthSq() > 1e-6) {
    q.premultiply(new THREE.Quaternion().setFromUnitVectors(yFlat.normalize(), hint.normalize()))
  }
  return q
}

function makeAnim(rig) {
  const mixer = new THREE.AnimationMixer(rig)
  const actions = {}
  for (const [name, clip] of Object.entries(clips)) {
    const action = mixer.clipAction(clip)
    action.enabled = true
    action.play()
    action.setEffectiveWeight(name === 'idle' ? 1 : 0)
    if (name === 'getup' || name === 'turn') {
      action.setLoop(THREE.LoopOnce, 1)
      action.clampWhenFinished = true
    }
    actions[name] = action
  }
  actions.getup.timeScale = 1.7
  const hips = rig.getObjectByName('mixamorigHips')
  return {
    mixer,
    actions,
    current: 'idle',
    wasAlive: true,
    knocked: false,
    rising: 0,
    aimed: false,
    lastYaw: 0,
    restX: hips.position.x,
    restZ: hips.position.z,
    hips,
    fade(name, dur) {
      if (this.current === name) return
      const next = actions[name]
      if (!next) return
      next.enabled = true
      next.paused = false
      next.setEffectiveWeight(1)
      if (!next.isRunning()) {
        next.reset()
        next.play()
      }
      next.fadeIn(dur)
      if (this.current && actions[this.current]) actions[this.current].fadeOut(dur)
      this.current = name
      this.hold = 0.28
    },
    pick(pose, dt) {
      const speed = Math.hypot(pose.vx || 0, pose.vz || 0)
      this.hold = Math.max(0, (this.hold || 0) - dt)
      const want = speed > 0.85 ? 'run' : speed < 0.3 ? 'idle' : (this.current === 'run' || this.current === 'idle' ? this.current : 'idle')
      if (want !== this.current && this.hold > 0 && (this.current === 'idle' || this.current === 'run')) return this.current
      return want
    },
    lock() {
      this.hips.position.x = this.restX
      this.hips.position.z = this.restZ
    },
    readyRifle() {
      const arm = rig.getObjectByName('mixamorigRightArm')
      const fore = rig.getObjectByName('mixamorigRightForeArm')
      if (arm) arm.rotation.set(1.4, -0.4, -0.2)
      if (fore) fore.rotation.set(0.1, 0, -1.2)
    },
    beginRise() {
      const up = actions.getup
      up.paused = false
      up.enabled = true
      up.timeScale = 2.4
      up.reset()
      up.time = 2.9
      up.setEffectiveWeight(1)
      up.play()
      if (this.current && this.current !== 'getup') actions[this.current].fadeOut(0.08)
      this.current = 'getup'
      this.rising = 0.5
    },
    locomote(pose, dt, now) {
      const next = this.pick(pose, dt)
      if (next === 'run') actions.run.timeScale = 1.05
      this.fade(next, 0.18)
      this.mixer.update(dt)
      this.lock()
    },
    update(pose, dt, now) {
      if (pose.menu) {
        this.wasAlive = true
        this.knocked = false
        this.rising = 0
        this.fade('idle', 0.2)
        this.mixer.update(dt)
        this.lock()
        this.readyRifle()
        return
      }
      if (!pose.alive) {
        this.wasAlive = false
        this.knocked = true
        this.rising = 0
        if (this.current !== 'getup') this.fade('getup', 0.08)
        actions.getup.paused = true
        actions.getup.time = 0.12
        this.mixer.update(0.001)
        this.lock()
        return
      }
      if (this.knocked) {
        this.knocked = false
        this.wasAlive = true
        this.beginRise()
      }
      if (this.rising > 0) {
        this.rising -= dt
        const up = actions.getup
        up.paused = false
        if (this.rising <= 0 || up.time >= 3.95) this.rising = 0
        else {
          this.mixer.update(dt)
          this.lock()
          return
        }
      }
      this.wasAlive = true
      actions.getup.paused = false
      this.locomote(pose, dt, now)
      if (this.current === 'idle') this.readyRifle()
    },
  }
}

const FIT = {
  quill: 0.0096,
  holt: 0.0112,
}

export function createRig(character, team) {
  const spec = CHARS[character] || CHARS.vesper
  const rig = cloneSkinned(template)
  rig.traverse((obj) => {
    if (obj.isMesh) obj.frustumCulled = false
  })
  rig.updateWorldMatrix(true, true)
  const dressed = dress(rig, character, spec, team)

  const hand = rig.getObjectByName('mixamorigRightHand')
  const finger = hand.children.find((c) => c.isBone && /Middle1|Index1/.test(c.name)) || hand.children.find((c) => c.isBone)
  const origin = new THREE.Vector3()
  const tip = new THREE.Vector3()
  hand.getWorldPosition(origin)
  finger.getWorldPosition(tip)
  const fingerDir = tip.sub(origin).normalize()
  const gun = buildWeapon(spec.weapon)
  const muzzle = new THREE.Vector3(0, 0, gun.gltf ? 1 : -1)
  const gunMount = new THREE.Group()
  const grip = origin.clone().addScaledVector(fingerDir, 10)
  grip.y += 6
  grip.z -= 8
  parentToBone(gunMount, hand, grip, alignMuzzle(muzzle, fingerDir))
  gun.group.scale.setScalar(130)
  gun.group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
  })
  gunMount.add(gun.group)

  const holder = new THREE.Group()
  holder.scale.setScalar(FIT[character] || 0.01)
  holder.add(rig)
  const anim = makeAnim(rig)
  const crown = character === 'quill' ? 2.28 : character === 'nyx' ? 2.16 : character === 'holt' ? 2.08 : 1.98
  return {
    holder, anim, gunMount, visorMat: dressed.visor, skinMats: dressed.mats,
    phaseFade: character === 'nyx', crown, muzzleSign: gun.gltf ? 1 : -1,
  }
}
