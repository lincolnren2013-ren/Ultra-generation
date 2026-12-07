import * as THREE from 'three'
import { CHARS, PIXELS, POINTS } from './shared/defs.js'
import { buildActor, buildArena, buildEnvironment, buildMelee, buildViewArm, buildWeapon, environmentScene, padMesh, relicMesh, textSprite } from './look.js'

const UP = new THREE.Vector3(0, 1, 0)
const FOG = new THREE.Color('#e7b07a')

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.35, 'rgba(255,255,255,0.45)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}


export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.96
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#e7b07a')
  scene.fog = new THREE.Fog(FOG, 28, 78)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(environmentScene(), 0.04).texture
  scene.environmentIntensity = 0.55
  pmrem.dispose()

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 260)
  camera.rotation.order = 'YXZ'

  const hemi = new THREE.HemisphereLight('#c9a0ff', '#e6b15a', 0.92)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight('#ffd27a', 1.65)
  sun.position.set(22, 28, 14)
  sun.castShadow = false
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.near = 2
  sun.shadow.camera.far = 80
  sun.shadow.camera.left = -28
  sun.shadow.camera.right = 28
  sun.shadow.camera.top = 28
  sun.shadow.camera.bottom = -28
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.025
  sun.shadow.radius = 2
  scene.add(sun)
  const fill = new THREE.DirectionalLight('#7ee7ff', 0.42)
  fill.position.set(-22, 16, -10)
  scene.add(fill)
  const rim = new THREE.DirectionalLight('#ff6ad5', 0.22)
  rim.position.set(-4, 10, 20)
  scene.add(rim)
  const gunLight = new THREE.PointLight('#fff6ea', 1.5, 3.4, 2)
  gunLight.position.set(0.15, 0.22, -0.15)
  camera.add(gunLight)

  let arenaRoot = null
  let beacons = null
  function ensureYard() {
    if (arenaRoot) return
    const built = buildArena(scene)
    beacons = built.beacons
    arenaRoot = built.root
    buildEnvironment(scene)
  }
  const raycaster = new THREE.Raycaster()
  const shadowDown = new THREE.Vector3(0, -1, 0)
  const shadowOrigin = new THREE.Vector3()
  const glow = glowTexture()
  const actors = new Map()
  const preview = { actor: null, id: null }
  const shieldMeshes = new Map()
  const pixelMeshes = new Map()
  const tagMeshes = new Map()
  const padMeshes = new Map()
  const smooth = new Map()
  let relic = null
  let driftRing = null

  const viewRoot = new THREE.Group()
  camera.add(viewRoot)
  scene.add(camera)
  let viewKind = ''
  let muzzle = null
  let meleeView = 0
  let kick = 0

  const tracerGeo = new THREE.BoxGeometry(0.03, 1, 0.03)
  const tracers = Array.from({ length: 36 }, () => {
    const mat = new THREE.MeshBasicMaterial({ color: '#fff4d2', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    const obj = new THREE.Mesh(tracerGeo, mat)
    obj.visible = false
    obj.frustumCulled = false
    scene.add(obj)
    return { obj, life: 0 }
  })
  const sparks = Array.from({ length: 48 }, () => {
    const mat = new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const obj = new THREE.Sprite(mat)
    obj.visible = false
    scene.add(obj)
    return { obj, life: 0, vel: new THREE.Vector3() }
  })
  const ropes = Array.from({ length: 4 }, () => {
    const obj = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1, 6),
      new THREE.MeshBasicMaterial({ color: '#e8a04a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    obj.visible = false
    obj.frustumCulled = false
    scene.add(obj)
    return obj
  })
  const numbers = Array.from({ length: 14 }, () => {
    const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false })
    const obj = new THREE.Sprite(mat)
    obj.visible = false
    scene.add(obj)
    return { obj, life: 0 }
  })
  const flash = new THREE.PointLight('#fff1cc', 0, 6, 2)
  scene.add(flash)
  let flashLife = 0
  const seismic = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.05, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#9ecbff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  seismic.rotation.x = Math.PI / 2
  seismic.visible = false
  scene.add(seismic)
  let seismicLife = 0
  const menuPad = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 24),
    new THREE.MeshStandardMaterial({ color: '#d7c4a8', roughness: 0.92, metalness: 0.02 }),
  )
  menuPad.rotation.x = -Math.PI / 2
  menuPad.position.set(0, 1.08, 2.45)
  menuPad.receiveShadow = false
  scene.add(menuPad)
  let matchPixels = false

  function resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    camera.aspect = w / Math.max(1, h)
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
  }
  window.addEventListener('resize', resize)

  function spawnTracer(origin, dir, color, length, life = 0.08) {
    const item = tracers.find((t) => t.life <= 0) || tracers[0]
    const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize()
    item.life = life
    item.obj.visible = true
    item.obj.material.color.set(color)
    item.obj.material.opacity = 0.95
    item.obj.scale.set(1, length, 1)
    item.obj.position.copy(origin).addScaledVector(d, length * 0.5)
    item.obj.quaternion.setFromUnitVectors(UP, d)
  }

  function burst(point, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const item = sparks.find((s) => s.life <= 0) || sparks[i % sparks.length]
      item.life = 0.18 + Math.random() * 0.2
      item.obj.visible = true
      item.obj.material.color.set(color)
      item.obj.material.opacity = 1
      item.obj.position.set(point.x, point.y, point.z)
      item.obj.scale.setScalar(0.12 + Math.random() * 0.18)
      item.vel.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(speed)
    }
  }

  function floatNumber(point, text, color) {
    const item = numbers.find((n) => n.life <= 0) || numbers[0]
    const c = document.createElement('canvas')
    c.width = 160
    c.height = 64
    const g = c.getContext('2d')
    g.clearRect(0, 0, 160, 64)
    g.font = '600 42px Oswald, sans-serif'
    g.fillStyle = color
    g.textAlign = 'center'
    g.fillText(text, 80, 46)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    if (item.obj.material.map) item.obj.material.map.dispose()
    item.obj.material.map = tex
    item.obj.material.opacity = 1
    item.obj.position.set(point.x, point.y, point.z)
    item.obj.scale.set(0.8, 0.32, 1)
    item.life = 0.7
    item.obj.visible = true
  }

  function setWeapon(character, weaponId, meleeId, showMelee) {
    const spec = CHARS[character] || CHARS.vesper
    const meleeHold = !!(showMelee && meleeId === 'hookblade')
    const id = meleeHold ? 'hookblade' : (weaponId || spec.weapon)
    if (viewKind === `${character}:${id}:${meleeHold ? 1 : 0}`) return
    viewKind = `${character}:${id}:${meleeHold ? 1 : 0}`
    viewRoot.clear()
    const armColor = new THREE.Color(spec.color).lerp(new THREE.Color('#4a545c'), 0.42)
    const gun = meleeHold
      ? { group: buildMelee('hookblade'), muzzle: null, gltf: true }
      : buildWeapon(id)
    if (meleeHold) gun.muzzle = gun.group.userData.muzzle || null
    const arm = buildViewArm(armColor)
    arm.position.set(0.16, -0.23, -0.46)
    arm.rotation.set(0.35, 0.2, 0.15)
    if (meleeHold) {
      gun.group.rotation.set(0, Math.PI, 0)
      gun.group.position.set(0.16, -0.16, -0.42)
      gun.group.scale.setScalar(1)
      viewRoot.add(arm, gun.group)
    } else if (gun.gltf) {
      gun.group.rotation.set(0, Math.PI, 0)
      gun.group.position.set(0.16, -0.18, -0.5)
      gun.group.scale.setScalar(1)
      viewRoot.add(arm, gun.group)
    } else {
      gun.group.rotation.set(0, 0, 0)
      gun.group.position.set(0.2, -0.16, -0.42)
      gun.group.scale.setScalar(1.85)
      viewRoot.add(arm, gun.group)
    }
    muzzle = gun.muzzle
  }

  function mountGun(actor, id) {
    if (!actor.gunMount || !id || actor.weaponId === id) return
    actor.gunMount.clear()
    const gun = buildWeapon(id)
    if (actor.skinned) {
      gun.group.scale.setScalar(100)
      const sign = gun.gltf ? 1 : -1
      gun.group.rotation.y = sign === actor.muzzleSign ? 0 : Math.PI
      gun.group.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true
          obj.receiveShadow = true
        }
      })
    } else if (gun.gltf) gun.group.scale.setScalar(1)
    else {
      gun.group.scale.setScalar(0.82)
      if (actor.baked) gun.group.rotation.y = Math.PI
    }
    actor.gunMount.add(gun.group)
    actor.weaponId = id
  }

  function ensureActor(id, character, team, name) {
    let actor = actors.get(id)
    if (!actor || actor.character !== character || actor.team !== team) {
      if (actor) {
        scene.remove(actor.group)
        if (actor.shadow) scene.remove(actor.shadow)
      }
      actor = buildActor(character, team)
      actor.character = character
      actor.team = team
      actor.group.add(actor.tag)
      scene.add(actor.group)
      if (actor.shadow) scene.add(actor.shadow)
      actors.set(id, actor)
    }
    if (actor.name !== name) {
      actor.name = name
      const color = team === 1 ? '#ffd2c8' : '#e7f7ff'
      const next = textSprite(name, color)
      next.position.y = actor.tag.position.y
      actor.group.remove(actor.tag)
      actor.tag = next
      actor.group.add(next)
    }
    return actor
  }

  const muzzleAxis = new THREE.Vector3()
  const muzzleForward = new THREE.Vector3()
  const muzzleQuat = new THREE.Quaternion()
  const parentQuat = new THREE.Quaternion()
  const muzzleUp = new THREE.Vector3()
  const muzzleHint = new THREE.Vector3()
  const rollQuat = new THREE.Quaternion()
  function pointMuzzle(actor, pitch) {
    const mount = actor.gunMount
    const parent = mount.parent
    if (!parent) return
    actor.group.updateWorldMatrix(true, false)
    parent.updateWorldMatrix(true, false)
    const aim = pitch || 0
    muzzleForward.set(0, Math.sin(aim), Math.cos(aim)).transformDirection(actor.group.matrixWorld).normalize()
    muzzleAxis.set(0, 0, actor.muzzleSign < 0 ? -1 : 1)
    muzzleQuat.setFromUnitVectors(muzzleAxis, muzzleForward)
    muzzleUp.set(0, 1, 0).applyQuaternion(muzzleQuat).projectOnPlane(muzzleForward)
    muzzleHint.set(0, 1, 0).projectOnPlane(muzzleForward)
    if (muzzleUp.lengthSq() > 1e-6 && muzzleHint.lengthSq() > 1e-6) {
      rollQuat.setFromUnitVectors(muzzleUp.normalize(), muzzleHint.normalize())
      muzzleQuat.premultiply(rollQuat)
    }
    parent.getWorldQuaternion(parentQuat)
    mount.quaternion.copy(parentQuat.invert()).multiply(muzzleQuat)
  }

  function poseActor(actor, pose, dt, now) {
    const speed = Math.hypot(pose.vx || 0, pose.vz || 0)
    const run = pose.alive ? Math.min(1, speed / 5.2) : 0
    const step = now * 0.011
    const swing = Math.sin(step)
    const idle = Math.sin(now * 0.0022)
    if (actor.swing > 0) actor.swing = Math.max(0, actor.swing - dt)
    if (pose.firing) actor.recoil = 0.32
    actor.recoil = Math.max(0, (actor.recoil || 0) - dt * 2.1)
    const aim = pose.pitch || 0
    if (actor.skinned && actor.anim) {
      actor.anim.update(pose, dt, now)
      if (actor.gunMount) {
        if (!actor.gunRest) actor.gunRest = actor.gunMount.quaternion.clone()
        const carry = -aim * 0.45 + (actor.recoil || 0) * 0.35
        actor.gunMount.quaternion.copy(actor.gunRest)
        if (carry) actor.gunMount.rotateX(carry)
      }
    } else if (!actor.baked) {
      actor.legL.rotation.x = swing * 0.95 * run
      actor.legR.rotation.x = -swing * 0.95 * run
      if (actor.shinL) {
        actor.shinL.rotation.x = Math.max(0, -swing) * 1.15 * run
        actor.shinR.rotation.x = Math.max(0, swing) * 1.15 * run
      }
      actor.armL.rotation.x = -0.45 + idle * 0.06 - swing * 0.8 * run
      actor.armL.rotation.z = 0.18
      let arm = 1.05 - aim * 0.65 + actor.recoil
      if (actor.swing > 0) arm = -0.35 + Math.sin((0.32 - actor.swing) * 18) * 1.35
      actor.armR.rotation.x = arm * (pose.alive ? 1 : 0.25)
      if (actor.head) actor.head.rotation.x = pose.alive ? aim * 0.45 + idle * 0.03 : 0.35
    } else if (actor.gunMount) {
      actor.gunMount.rotation.x = -aim * 0.35 + (actor.recoil || 0) * 0.25
    }
    if (!actor.skinned) {
      actor.body.rotation.x = run * 0.16
      actor.body.rotation.z = -swing * 0.08 * run
    } else {
      actor.body.rotation.set(0, 0, 0)
    }
    actor.group.position.set(pose.x, pose.y + (pose.alive || actor.skinned ? 0 : -0.25), pose.z)
    actor.group.rotation.y = actor.skinned ? pose.yaw + Math.PI : pose.yaw
    actor.group.rotation.z = actor.skinned ? 0 : (pose.alive ? run * 0.04 : 1.15)
    if (actor.skinned) actor.group.rotation.x = 0
    if (actor.skinned && actor.gunMount && pose.alive !== false) pointMuzzle(actor, aim)
    const phase = pose.phased > 0
    if (actor.skinMats) {
      const fade = actor.phaseFade && phase ? 0.32 : 1
      for (const mat of actor.skinMats) {
        mat.transparent = fade < 1
        mat.opacity = fade
        mat.depthWrite = fade > 0.9
      }
    }
    actor.visorMat.emissiveIntensity = phase ? 2.6 : pose.firing ? 2 : 1.15
    actor.group.visible = pose.visible !== false
    const bob = pose.crouch || pose.sliding ? 0.28 : 0
    actor.body.position.y = -bob + Math.sin(now * 0.0024) * (run > 0.2 ? 0.01 : 0.018)
    if (pose.menu) {
      if (actor.shadow) actor.shadow.visible = false
      return
    }
    plantShadow(actor, pose)
  }

  function plantShadow(actor, pose) {
    const shadow = actor.shadow
    if (!shadow) return
    if (!pose.alive || pose.visible === false) {
      shadow.visible = false
      return
    }
    shadowOrigin.set(pose.x, pose.y + 1.1, pose.z)
    raycaster.set(shadowOrigin, shadowDown)
    raycaster.far = 8
    if (!arenaRoot) return
    const hit = raycaster.intersectObject(arenaRoot, true)[0]
    const y = hit ? hit.point.y + 0.03 : Math.max(0.03, pose.y)
    shadow.position.set(pose.x, y, pose.z)
    const air = Math.max(0, pose.y - y)
    const scale = 1 + Math.min(1.4, air * 0.4)
    shadow.scale.set(scale, scale, scale)
    shadow.material.opacity = Math.max(0.06, 0.5 - air * 0.1)
    shadow.visible = true
  }

  function smoothOf(id, x, y, z, yaw, dt) {
    let s = smooth.get(id)
    if (!s) {
      s = { x, y, z, yaw }
      smooth.set(id, s)
      return s
    }
    if (Math.hypot(x - s.x, z - s.z) > 3.2) {
      s.x = x
      s.y = y
      s.z = z
      s.yaw = yaw
      return s
    }
    const k = 1 - Math.exp(-dt * 18)
    s.x += (x - s.x) * k
    s.y += (y - s.y) * k
    s.z += (z - s.z) * k
    let dy = yaw - s.yaw
    while (dy > Math.PI) dy -= Math.PI * 2
    while (dy < -Math.PI) dy += Math.PI * 2
    s.yaw += dy * k
    return s
  }

  let menuAngle = 0.8
  let bob = 0

  function update(frame) {
    const dt = Math.min(0.05, frame.dt || 0.016)
    const now = frame.now || performance.now()
    const snap = frame.snap
    const playing = !!(snap && snap.phase && snap.phase !== 'lobby')
    if (playing) ensureYard()
    const me = playing ? snap.players.find((p) => p.id === frame.selfId) : null
    const pred = frame.predicted

    if (!playing) {
      menuAngle += dt * 0.13
      const stand = POINTS.B.y
      const previewZ = 3.4
      const radius = 3.5
      const camX = Math.sin(menuAngle) * radius
      const camZ = Math.cos(menuAngle) * radius + previewZ
      camera.position.set(camX, stand + 1.55, camZ)
      camera.lookAt(0, stand + 1.25, previewZ)
      viewRoot.visible = false
      const char = frame.menuCharacter || 'vesper'
      if (!preview.actor || preview.id !== char) {
        if (preview.actor) {
          scene.remove(preview.actor.group)
          if (preview.actor.shadow) scene.remove(preview.actor.shadow)
        }
        preview.actor = buildActor(char, 0)
        preview.id = char
        scene.add(preview.actor.group)
        if (preview.actor.shadow) scene.add(preview.actor.shadow)
      }
      preview.actor.group.visible = true
      poseActor(preview.actor, {
        x: 0, y: stand, z: previewZ, yaw: Math.atan2(camX, camZ - previewZ) + 0.62 - Math.PI, vx: 0, vz: 0, alive: true, visible: true, phased: 0, pitch: 0, menu: true,
      }, dt, now)
      for (const actor of actors.values()) {
        actor.group.visible = false
        if (actor.shadow) actor.shadow.visible = false
      }
    } else if (preview.actor) {
      preview.actor.group.visible = false
      if (preview.actor.shadow) preview.actor.shadow.visible = false
    }

    meleeView = Math.max(0, meleeView - dt)
    for (const e of frame.events || []) {
      if (e.type === 'melee') {
        const actor = actors.get(e.id) || (preview.actor && e.id === frame.selfId ? preview.actor : null)
        if (actor) actor.swing = 0.34
        if (e.id === frame.selfId) meleeView = 0.4
      }
    }

    if (playing) {
      const seen = new Set()
      for (const p of snap.players) {
        seen.add(p.id)
        const local = p.id === frame.selfId
        const actor = ensureActor(p.id, p.character, p.team, p.name)
        mountGun(actor, p.weapon)
        const src = local && pred && pred.alive ? pred.pos : null
        const x = src ? src.x : p.x
        const y = src ? src.y : p.y
        const z = src ? src.z : p.z
        const yaw = local ? frame.look.yaw : p.yaw
        const sm = local ? { x, y, z, yaw } : smoothOf(p.id, x, y, z, p.yaw, dt)
        const vx = local && pred ? pred.vel.x : p.vx
        const vz = local && pred ? pred.vel.z : p.vz
        const fps = local && p.alive && frame.engaged && snap.phase !== 'end'
        poseActor(actor, {
          x: sm.x, y: sm.y, z: sm.z, yaw: sm.yaw,
          vx, vz,
          alive: local && pred ? pred.alive : !!p.alive,
          sliding: !!(local && pred ? pred.sliding : p.sliding),
          crouch: !!(local && pred ? pred.crouch : p.crouch),
          phased: p.phased,
          visible: !fps,
          pitch: local ? frame.look.pitch : p.pitch,
          firing: (p.fireCd || 0) > 0 && (p.fireCd || 0) < 0.14,
        }, dt, now)
        if (local && p.phased > 0) actor.group.visible = true
        const reveal = !!(p.marked || p.hunted || (me && me.character === 'nyx' && me.superLeft > 0 && p.team !== me.team && p.alive && !local))
        if (actor.mark) actor.mark.visible = reveal
      }
      for (const [id, actor] of actors) {
        if (!seen.has(id)) {
          scene.remove(actor.group)
          if (actor.shadow) scene.remove(actor.shadow)
          actors.delete(id)
          smooth.delete(id)
        }
      }

      const alive = me && (pred ? pred.alive : me.alive)
      const feet = pred && me && pred.alive ? pred.pos : me ? { x: me.x, y: me.y, z: me.z } : { x: 0, y: 1, z: 6 }
      const crouched = pred ? (pred.sliding || pred.crouch) : me && (me.sliding || me.crouch)
      const eye = (crouched ? 0.9 : 1.56)
      if (snap.phase === 'end' || !alive) {
        const yaw = frame.look.yaw
        const fx = -Math.sin(yaw)
        const fz = -Math.cos(yaw)
        camera.position.set(feet.x - fx * 3.4, feet.y + 2.1, feet.z - fz * 3.4)
        camera.lookAt(feet.x, feet.y + 0.9, feet.z)
        viewRoot.visible = false
      } else {
        camera.position.set(feet.x, feet.y + eye, feet.z)
        camera.up.copy(UP)
        camera.rotation.set(frame.look.pitch, frame.look.yaw, 0, 'YXZ')
        const spec = CHARS[me.character]
        setWeapon(me.character, (pred && pred.weaponId) || me.weapon, me.melee, meleeView > 0)
        viewRoot.visible = frame.engaged
        const speed = pred ? Math.hypot(pred.vel.x, pred.vel.z) : 0
        bob += dt * (3 + speed)
        kick = Math.max(0, kick - dt * 9)
        viewRoot.position.set(
          0.04 + Math.cos(bob * 0.5) * 0.006,
          -0.12 - (crouched ? 0.06 : 0) + Math.abs(Math.sin(bob)) * 0.01 * Math.min(1, speed / 5),
          -0.18 - Math.min(0.015, kick * 0.008),
        )
        const recoil = frame.recoil || { pitch: 0, yaw: 0 }
        viewRoot.rotation.set(recoil.pitch || 0, 0, (recoil.yaw || 0) * 0.5)
      }

      const ids = new Set((snap.shields || []).map((s) => s.id))
      for (const [id, mesh] of shieldMeshes) {
        if (!ids.has(id)) {
          scene.remove(mesh)
          shieldMeshes.delete(id)
        }
      }
      for (const s of snap.shields || []) {
        let obj = shieldMeshes.get(s.id)
        if (!obj) {
          obj = new THREE.Mesh(
            new THREE.BoxGeometry(s.maxX - s.minX, s.maxY - s.minY, s.maxZ - s.minZ),
            new THREE.MeshStandardMaterial({
              color: '#b7dcff', emissive: '#7eb6e8', emissiveIntensity: 0.5,
              transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.05, depthWrite: false,
            }),
          )
          scene.add(obj)
          shieldMeshes.set(s.id, obj)
        }
        obj.position.set((s.minX + s.maxX) / 2, (s.minY + s.maxY) / 2, (s.minZ + s.maxZ) / 2)
      }

      const pixIds = new Set((snap.pixels || []).map((p) => p.id))
      for (const [id, obj] of pixelMeshes) {
        if (!pixIds.has(id)) {
          scene.remove(obj)
          pixelMeshes.delete(id)
        }
      }
      for (const p of snap.pixels || []) {
        let obj = pixelMeshes.get(p.id)
        if (!obj) {
          obj = new THREE.Group()
          const col = PIXELS[p.kind]?.color || '#fff'
          const core = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.2, 1),
            new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8, roughness: 0.2, metalness: 0.1 }),
          )
          const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.36, 0.02, 8, 20),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
          )
          halo.rotation.x = Math.PI / 2
          obj.add(core, halo)
          obj.userData.kind = p.kind
          scene.add(obj)
          pixelMeshes.set(p.id, obj)
        }
        obj.position.set(p.x, p.y + Math.sin(now * 0.003 + p.id) * 0.06, p.z)
        obj.rotation.y += dt * 1.4
      }

      const tagIds = new Set((snap.tags || []).map((t) => t.id))
      for (const [id, obj] of tagMeshes) {
        if (!tagIds.has(id)) {
          scene.remove(obj)
          tagMeshes.delete(id)
        }
      }
      for (const tag of snap.tags || []) {
        let obj = tagMeshes.get(tag.id)
        if (!obj) {
          const mine = me && tag.team === me.team
          const col = mine ? '#9be7ff' : '#ff7d66'
          obj = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.22, 0),
            new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4, roughness: 0.25, metalness: 0.15 }),
          )
          scene.add(obj)
          tagMeshes.set(tag.id, obj)
        }
        obj.position.set(tag.x, tag.y + 0.35 + Math.sin(now * 0.004 + tag.id) * 0.05, tag.z)
        obj.rotation.y += dt * 2
      }

      for (const point of snap.points || []) {
        const beacon = beacons[point.id]
        if (!beacon) continue
        const color = point.contested ? '#ffd0a0' : point.owner === 0 || point.holder === 0 ? '#9be7ff' : point.owner === 1 || point.holder === 1 ? '#ff8d78' : point.id === 'B' ? '#dff25a' : '#efe8d8'
        beacon.torus.material.emissive.set(color)
        beacon.torus.material.color.set(color)
        beacon.beam.material.color.set(color)
        beacon.beam.material.opacity = point.contested ? 0.28 : 0.14
      }

      let ropeIndex = 0
      for (const p of snap.players) {
        const rope = ropes[ropeIndex]
        if (p.grapple && p.alive) {
          const origin = p.id === frame.selfId && pred ? pred.pos : { x: p.x, y: p.y, z: p.z }
          const a = new THREE.Vector3(origin.x, origin.y + 1.2, origin.z)
          const b = new THREE.Vector3(p.grapple.x, p.grapple.y, p.grapple.z)
          const mid = a.clone().add(b).multiplyScalar(0.5)
          const len = a.distanceTo(b)
          rope.visible = true
          rope.position.copy(mid)
          rope.scale.set(1, len, 1)
          rope.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize())
          rope.material.color.set(CHARS[p.character]?.color || '#e8a04a')
          ropeIndex += 1
        }
      }
      for (let i = ropeIndex; i < ropes.length; i++) ropes[i].visible = false

      if (frame.events) {
        for (const e of frame.events) {
          if (e.type === 'shot' && e.id !== frame.selfId && e.impacts) {
            const shooter = snap.players.find((p) => p.id === e.id)
            const color = CHARS[shooter?.character]?.color || '#fff4d2'
            for (const hit of e.impacts) {
              if (e.ox != null) {
                const origin = new THREE.Vector3(e.ox, e.oy, e.oz)
                const end = new THREE.Vector3(hit.x, hit.y, hit.z)
                const dir = end.clone().sub(origin)
                const len = dir.length()
                if (len > 0.2) spawnTracer(origin, dir.multiplyScalar(1 / len), color, len, 0.07)
              }
              if (hit.hit) burst(hit, '#fff', 4, 2.5)
              else burst(hit, '#d0d4da', 3, 1.6)
            }
          } else if (e.type === 'hit' && e.attacker === frame.selfId) {
            burst({ x: e.x, y: e.y, z: e.z }, e.head ? '#ffffff' : '#dff25a', 6, 3)
            floatNumber({ x: e.x, y: e.y + 0.2, z: e.z }, String(Math.round(e.amount)), e.head ? '#ffffff' : '#dff25a')
          } else if (e.type === 'ability' && e.ability === 'blink') {
            burst({ x: e.x, y: e.y + 1, z: e.z }, CHARS.vesper.color, 8, 3)
            burst({ x: e.x2, y: e.y2 + 1, z: e.z2 }, CHARS.vesper.color, 8, 3)
          } else if (e.type === 'super' && e.character === 'sable') {
            seismic.visible = true
            seismic.position.set(e.x, 0.15, e.z)
            seismic.scale.setScalar(0.2)
            seismic.material.opacity = 0.8
            seismicLife = 0.45
          } else if (e.type === 'pixel') {
            burst({ x: e.x, y: e.y, z: e.z }, PIXELS[e.kind]?.color || '#fff', 10, 2)
          }
        }
      }
    }

    for (const item of tracers) {
      if (item.life <= 0) continue
      item.life -= dt
      item.obj.material.opacity = Math.max(0, item.life * 10)
      if (item.life <= 0) item.obj.visible = false
    }
    for (const item of sparks) {
      if (item.life <= 0) continue
      item.life -= dt
      item.obj.position.addScaledVector(item.vel, dt)
      item.vel.y -= dt * 3
      item.obj.material.opacity = Math.max(0, item.life * 4)
      if (item.life <= 0) item.obj.visible = false
    }
    for (const item of numbers) {
      if (item.life <= 0) continue
      item.life -= dt
      item.obj.position.y += dt * 0.7
      item.obj.material.opacity = Math.max(0, item.life * 1.6)
      if (item.life <= 0) item.obj.visible = false
    }
    if (flashLife > 0) {
      flashLife -= dt
      flash.intensity = Math.max(0, flashLife * 28)
    }
    if (seismicLife > 0) {
      seismicLife -= dt
      seismic.scale.setScalar(1 + (0.45 - seismicLife) * 14)
      seismic.material.opacity = Math.max(0, seismicLife)
      if (seismicLife <= 0) seismic.visible = false
    }

    if (playing && snap) syncWorld(snap, dt)
    else {
      for (const mesh of padMeshes.values()) mesh.visible = false
      if (relic) relic.visible = false
      if (driftRing) driftRing.visible = false
    }
    if (arenaRoot) arenaRoot.visible = playing
    menuPad.visible = !playing
    sun.castShadow = playing
    if (!playing) {
      renderer.render(scene, camera)
      return
    }
    if (!matchPixels) {
      matchPixels = true
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.setSize(window.innerWidth, window.innerHeight)
    }
    renderer.render(scene, camera)
  }

  function syncWorld(snap, dt) {
    const pads = snap.armory || []
    const seen = new Set(pads.map((p) => p.id))
    for (const [id, mesh] of padMeshes) {
      if (!seen.has(id)) {
        scene.remove(mesh)
        padMeshes.delete(id)
      }
    }
    for (const pad of pads) {
      if (padMeshes.has(pad.id)) continue
      const mesh = padMesh(pad)
      scene.add(mesh)
      padMeshes.set(pad.id, mesh)
    }
    for (const mesh of padMeshes.values()) mesh.visible = true
    if (snap.relic) {
      if (!relic) {
        relic = relicMesh()
        scene.add(relic)
      }
      relic.visible = true
      relic.position.set(snap.relic.x, snap.relic.y, snap.relic.z)
      relic.rotation.y += dt * 1.4
    } else if (relic) relic.visible = false
    if (snap.drift) {
      if (!driftRing) {
        driftRing = new THREE.Mesh(
          new THREE.TorusGeometry(3.2, 0.05, 8, 36),
          new THREE.MeshStandardMaterial({ color: '#dff25a', emissive: '#dff25a', emissiveIntensity: 0.8, roughness: 0.35 }),
        )
        driftRing.rotation.x = Math.PI / 2
        scene.add(driftRing)
      }
      driftRing.visible = true
      driftRing.position.set(snap.drift.x, 0.08, snap.drift.z)
    } else if (driftRing) driftRing.visible = false
  }

  function localFire(rays, color) {
    if (!muzzle || !rays?.length) return
    const origin = new THREE.Vector3()
    muzzle.getWorldPosition(origin)
    flash.position.copy(origin)
    flashLife = 0.05
    kick = Math.min(1.4, kick + 0.55)
    for (const ray of rays) spawnTracer(origin, ray.dir, color, ray.kind === 'shot' ? 8 : 16, 0.06)
    burst(origin, color, 3, 1.2)
  }

  return { update, resize, localFire }
}
