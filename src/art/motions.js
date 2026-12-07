import * as THREE from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js'
import { CHARS } from '../shared/defs.js'
import { cloneMesh } from './assets.js'
import { buildWeapon } from './guns.js'

const FILES = {
  run: '/motions/running.fbx',
  turn: '/motions/running-to-turn.fbx',
  strafe: '/motions/strafe.fbx',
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
clips.turn = clips.run.clone()
clips.strafe = clips.run.clone()
void Promise.all([
  readMotion(FILES.turn).then((group) => { clips.turn = lockClip(group.animations[0]) }),
  readMotion(FILES.strafe).then((group) => { clips.strafe = lockClip(group.animations[0]) }),
]).catch(() => {})

function parentToBone(mesh, bone, worldPos, worldQuat) {
  bone.updateWorldMatrix(true, false)
  const desired = new THREE.Matrix4().compose(worldPos, worldQuat, new THREE.Vector3(1, 1, 1))
  const local = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(desired)
  local.decompose(mesh.position, mesh.quaternion, mesh.scale)
  bone.add(mesh)
}

function metal(color, roughness = 0.34) {
  return new THREE.MeshStandardMaterial({
    color, metalness: 0.74, roughness, envMapIntensity: 1.25,
  })
}

function peg(bone, size, mat, offset, rot) {
  if (!bone) return null
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  const world = new THREE.Vector3()
  bone.getWorldPosition(world)
  world.add(offset)
  const q = new THREE.Quaternion()
  if (rot) q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]))
  parentToBone(mesh, bone, world, q)
  return mesh
}

function teamTone(team) {
  return team === 1
    ? { suit: '#e23d86', visor: '#ff7ec8' }
    : { suit: '#1aa8c4', visor: '#7af6ff' }
}

function paintSuit(mesh, spec, team) {
  const color = new THREE.Color(teamTone(team).suit)
  mesh.material = new THREE.MeshStandardMaterial({
    color, roughness: 0.48, metalness: 0.22, envMapIntensity: 1.1,
  })
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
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
    const name = (mat.name || '').toLowerCase()
    mat.envMapIntensity = 1.25
    if (name.includes('visor')) {
      mat.emissive = mat.color.clone()
      mat.emissiveIntensity = 0.8
      mat.roughness = 0.14
    } else if (name.includes('armor') || name.includes('dark')) {
      mat.metalness = Math.max(mat.metalness || 0, 0.6)
      mat.roughness = Math.min(mat.roughness ?? 0.45, 0.36)
    }
    pieces.push({ arr, ids, mat, visor: name.includes('visor') })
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

function attachKit(rig, character, team) {
  const src = cloneMesh(`fighter-${character}`)
  if (!src) return null
  const pieces = bakeKit(src)
  if (!pieces.length) return null
  const tone = teamTone(team)
  for (const piece of pieces) {
    if (piece.visor) {
      piece.mat.color = new THREE.Color(tone.visor)
      piece.mat.emissive = new THREE.Color(tone.visor)
      piece.mat.emissiveIntensity = 2.4
      piece.mat.roughness = 0.12
    } else {
      piece.mat.color = new THREE.Color(tone.suit).lerp(piece.mat.color, 0.35)
    }
  }
  rig.updateWorldMatrix(true, true)
  const hips = rig.getObjectByName('mixamorigHips')
  const headBone = rig.getObjectByName('mixamorigHead')
  const headPos = new THREE.Vector3()
  headBone.getWorldPosition(headPos)
  let maxY = 1
  for (const piece of pieces) {
    for (let i = 1; i < piece.arr.length; i += 3) maxY = Math.max(maxY, piece.arr[i])
  }
  const fit = (headPos.y + 16) / maxY
  let visor = null
  const mount = (piece, bone, pred, head) => {
    const geo = pieceMesh(piece, fit, pred)
    if (!geo || !bone) return
    bone.updateWorldMatrix(true, false)
    geo.applyMatrix4(new THREE.Matrix4().copy(bone.matrixWorld).invert())
    let mat = piece.mat
    const name = (mat.name || '').toLowerCase()
    if (head && (piece.visor || name.includes('dark') || name.includes('visor'))) {
      mat = mat.clone()
      mat.color = new THREE.Color(tone.visor)
      mat.emissive = new THREE.Color(tone.visor)
      mat.emissiveIntensity = piece.visor ? 2.4 : 1.35
      mat.roughness = 0.16
    }
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    bone.add(mesh)
    if (piece.visor || (head && name.includes('visor'))) visor = mat
  }
  for (const piece of pieces) {
    mount(piece, hips, (p) => p.y > headPos.y - 8 && Math.abs(p.x) < 28 && Math.abs(p.z) < 28, true)
    mount(piece, hips, (p) => p.y < headPos.y - 18 && p.y > headPos.y - 62 && Math.abs(p.x) < 24 && Math.abs(p.z) < 20, false)
  }
  return visor
}

function dress(rig, character, spec, team) {
  const surface = rig.getObjectByName('Beta_Surface')
  rig.traverse((obj) => {
    if (obj.isMesh && /joint/i.test(obj.name)) obj.visible = false
  })
  if (surface) {
    paintSuit(surface, spec, team)
    surface.visible = true
  }
  const kitVisor = attachKit(rig, character, team)
  const tone = teamTone(team)
  const headBone = rig.getObjectByName('mixamorigHead')
  const face = new THREE.MeshStandardMaterial({
    color: tone.visor,
    emissive: new THREE.Color(tone.visor),
    emissiveIntensity: 2.4,
    metalness: 0.12,
    roughness: 0.16,
  })
  peg(headBone, [18, 6, 1.4], face, new THREE.Vector3(0, 2, -10))
  if (kitVisor) return face

  const tone2 = tone
  const plate = metal(new THREE.Color(tone2.suit).lerp(new THREE.Color('#d7dde4'), 0.28), 0.32)
  const dark = metal('#232830', 0.48)
  const accent = new THREE.MeshStandardMaterial({
    color: tone.visor, emissive: new THREE.Color(tone.visor), emissiveIntensity: 0.55,
    metalness: 0.4, roughness: 0.34, envMapIntensity: 1.15,
  })
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#10161c', emissive: new THREE.Color(tone.visor), emissiveIntensity: 1.2,
    metalness: 0.2, roughness: 0.18, envMapIntensity: 1.2,
  })
  const head = rig.getObjectByName('mixamorigHead')
  const spine = rig.getObjectByName('mixamorigSpine2') || rig.getObjectByName('mixamorigSpine1')
  const lShoulder = rig.getObjectByName('mixamorigLeftShoulder')
  const rShoulder = rig.getObjectByName('mixamorigRightShoulder')
  peg(head, [17, 15, 18], dark, new THREE.Vector3(0, 5, -1))
  peg(head, [14, 4, 3], visorMat, new THREE.Vector3(0, 3, -9))
  peg(spine, [30, 26, 12], plate, new THREE.Vector3(0, -2, -5))
  peg(spine, [20, 16, 10], dark, new THREE.Vector3(0, -16, -2))
  peg(lShoulder, [14, 8, 14], plate, new THREE.Vector3(0, 2, 0))
  peg(rig.getObjectByName('mixamorigRightShoulder'), [14, 8, 14], plate, new THREE.Vector3(0, 2, 0))
  if (character === 'quill') {
    peg(head, [2.2, 30, 8], accent, new THREE.Vector3(6, 14, 0), [0.1, 0, -0.15])
    peg(head, [2.2, 30, 8], accent, new THREE.Vector3(-6, 14, 0), [0.1, 0, 0.15])
    peg(spine, [2.2, 34, 6], plate, new THREE.Vector3(6, 0, 8), [0.4, 0, 0])
    peg(spine, [2.2, 34, 6], plate, new THREE.Vector3(-6, 0, 8), [0.4, 0, 0])
  } else {
    peg(spine, [32, 26, 8], plate, new THREE.Vector3(0, -2, -6))
    peg(rig.getObjectByName('mixamorigLeftUpLeg'), [12, 18, 10], dark, new THREE.Vector3(0, -12, -2))
    peg(rig.getObjectByName('mixamorigRightUpLeg'), [12, 18, 10], dark, new THREE.Vector3(0, -12, -2))
  }
  return visorMat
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
  const spine = rig.getObjectByName('mixamorigSpine')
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
    spine,
    fade(name, dur) {
      if (this.current === name) return
      const next = actions[name]
      next.reset()
      next.enabled = true
      next.setEffectiveWeight(1)
      next.fadeIn(dur)
      next.play()
      if (this.current) actions[this.current].fadeOut(dur)
      this.current = name
    },
    pick(pose, dt) {
      const speed = Math.hypot(pose.vx || 0, pose.vz || 0)
      if (!this.aimed) {
        this.aimed = true
        this.lastYaw = pose.yaw || 0
        return speed < 0.45 ? 'idle' : 'run'
      }
      let dy = (pose.yaw || 0) - this.lastYaw
      while (dy > Math.PI) dy -= Math.PI * 2
      while (dy < -Math.PI) dy += Math.PI * 2
      const yawRate = dy / Math.max(dt, 0.001)
      this.lastYaw = pose.yaw || 0
      if (speed < 0.45) return 'idle'
      const fx = -Math.sin(pose.yaw || 0)
      const fz = -Math.cos(pose.yaw || 0)
      const forward = (pose.vx || 0) * fx + (pose.vz || 0) * fz
      const lateral = (pose.vx || 0) * fz - (pose.vz || 0) * fx
      if (Math.abs(yawRate) > 2.1 && speed > 1.1) return 'turn'
      if (Math.abs(lateral) > Math.abs(forward) * 1.05 && speed > 0.75) return 'strafe'
      return 'run'
    },
    lock() {
      this.hips.position.x = this.restX
      this.hips.position.z = this.restZ
    },
    breathe(now) {
      if (!this.spine) return
      this.spine.rotation.x += Math.sin(now * 0.0022) * 0.035
    },
    presentArms() {
      const arm = rig.getObjectByName('mixamorigRightArm')
      const fore = rig.getObjectByName('mixamorigRightForeArm')
      // Local ready hold: muzzle forward and level, not up in the air.
      if (arm) arm.rotation.set(0, 0, 1.2)
      if (fore) fore.rotation.set(0, 0, -0.08)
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
      if (next === 'strafe') actions.strafe.timeScale = ((pose.vx || 0) * Math.cos(pose.yaw || 0) >= 0) ? 1 : -1
      if (next === 'turn') {
        actions.turn.timeScale = 1.15
        if (this.current === 'turn' && actions.turn.time >= clips.turn.duration - 0.06) {
          actions.turn.reset()
          actions.turn.timeScale = 1.15
          actions.turn.play()
        }
      }
      if (next === 'run') actions.run.timeScale = 1.05
      this.fade(next, 0.16)
      this.mixer.update(dt)
      this.lock()
      if (this.current === 'idle') this.breathe(now)
      this.presentArms()
    },
    update(pose, dt, now) {
      if (pose.menu) {
        this.wasAlive = true
        this.knocked = false
        this.rising = 0
        this.fade('idle', 0.2)
        this.mixer.update(dt)
        this.lock()
        this.breathe(now)
        this.presentArms()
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
    },
  }
}

const FIT = {
  quill: [0.0088, 0.0114, 0.0088],
  holt: [0.0122, 0.0106, 0.0122],
}

export function createRig(character, team) {
  const spec = CHARS[character] || CHARS.vesper
  const rig = cloneSkinned(template)
  rig.traverse((obj) => {
    if (obj.isMesh) obj.frustumCulled = false
  })
  rig.updateWorldMatrix(true, true)
  const visorMat = dress(rig, character, spec, team)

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
  const fit = FIT[character] || [0.01, 0.01, 0.01]
  holder.scale.set(fit[0], fit[1], fit[2])
  holder.add(rig)
  const anim = makeAnim(rig)
  const crown = character === 'quill' ? 2.28 : character === 'nyx' ? 2.16 : character === 'holt' ? 2.08 : 1.98
  return { holder, anim, gunMount, visorMat, crown, muzzleSign: gun.gltf ? 1 : -1 }
}
