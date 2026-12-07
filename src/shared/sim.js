import {
  ARMORY, BOXES, CHARS, CROUCH_EYE, CROUCH_H, DT, EYE, GRAVITY, GUN_LADDER, HEIGHT, JUMP_V,
  LINKS, MAP_SCALE, MELEES, MODES, PIXEL_KINDS, PIXEL_PADS, PIXELS, POINTS, RADIUS, SPAWNS,
  STEP, WAYPOINTS, WEAPONS, blankInput,
} from './defs.js'

export { blankInput, DT }

const BTN = ['jump', 'slide', 'fire', 'aim', 'reload', 'ability', 'gadget', 'melee', 'super']

export function weaponOf(p) {
  return WEAPONS[p.weaponId] || WEAPONS[CHARS[p.character]?.weapon] || WEAPONS.smg
}

export function meleeOf(p) {
  return MELEES[p.meleeId] || MELEES[CHARS[p.character]?.meleeId] || MELEES.filament
}

function equip(p, weaponId) {
  const w = WEAPONS[weaponId] || weaponOf(p)
  p.weaponId = w.id
  p.mag = w.mag
  p.reserve = w.reserve
  p.reloadLeft = 0
  p.fireCd = 0
  p.burstLeft = 0
}

export function lookDir(yaw, pitch) {
  const cp = Math.cos(pitch)
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp }
}

export function flatForward(yaw) {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) }
}

export function flatRight(yaw) {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) }
}

export function yawTo(dx, dz) {
  return Math.atan2(-dx, -dz)
}

export function approachAngle(current, target, maxDelta) {
  let d = target - current
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  if (d > maxDelta) d = maxDelta
  if (d < -maxDelta) d = -maxDelta
  return current + d
}

export function bodyHeight(p) {
  return p.sliding || p.crouch ? CROUCH_H : HEIGHT
}

export function eyeHeight(p) {
  return p.sliding || p.crouch ? CROUCH_EYE : EYE
}

/** 66s clock: Light, Even, Crushing, Even, then Light clutch. A 180s match ends in Crushing. */
export function difficulty(time) {
  const cycle = 66
  const t = Math.max(0, time || 0)
  const cycleIndex = Math.floor(t / cycle)
  const local = t - cycleIndex * cycle
  let word = 'Even'
  let clutch = false
  if (local < 20) {
    word = 'Light'
    clutch = cycleIndex > 0
  } else if (local < 30) word = 'Even'
  else if (local < 55) word = 'Crushing'
  else word = 'Even'
  const k = word === 'Light' ? (clutch ? 0.22 : 0.16) : word === 'Even' ? 0.5 : 0.9
  return {
    k,
    word,
    clutch,
    aim: word === 'Crushing' ? 0.12 : word === 'Even' ? 0.24 : 0.36,
    think: word === 'Crushing' ? 0.32 : word === 'Even' ? 0.45 : 0.7,
    aggro: word === 'Crushing' ? 0.62 : clutch ? 0.16 : word === 'Even' ? 0.34 : 0.22,
    reaction: word === 'Crushing' ? 0.42 : word === 'Even' ? 0.55 : 0.85,
    turn: word === 'Crushing' ? 1.45 : word === 'Even' ? 1.1 : 0.72,
    speed: word === 'Crushing' ? 0.88 : word === 'Even' ? 0.78 : 0.68,
    damage: word === 'Crushing' ? 0.8 : word === 'Even' ? 0.58 : 0.5,
    abilities: !(word === 'Light' && cycleIndex === 0),
    forceAbilities: word === 'Crushing',
    stack: word === 'Crushing',
  }
}

function teamRate(match, team) {
  const spec = MODES[match.mode]
  const diff = difficulty(match.time || 0)
  let mul = 1
  if (diff.clutch) mul = team === 0 ? 1.75 : 1
  else if (team === 0) mul = diff.word === 'Light' ? 1.2 : diff.word === 'Crushing' ? 0.82 : 1
  else mul = diff.word === 'Crushing' ? 1.4 : diff.word === 'Light' ? 0.75 : 1
  return spec.rate * mul
}

function paceCd(n) {
  return n * 0.58
}

function paceScore(match, team, base) {
  const diff = difficulty(match.time || 0)
  if (diff.clutch && team === 0) return base * 2
  return base
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v))
}

function len3(x, y, z) {
  return Math.hypot(x, y, z)
}

export function createMatch(modeId = 'koth') {
  const mode = Object.hasOwn(MODES, modeId) ? modeId : 'koth'
  const spec = MODES[mode]
  const points = {}
  for (const id of spec.points) {
    points[id] = { id, owner: -1, cap: 0, holder: -1, contested: false }
  }
  return {
    mode,
    phase: 'lobby',
    time: 0,
    timeLeft: spec.time,
    countdownLeft: 0,
    score: [0, 0],
    overtime: false,
    winner: null,
    players: new Map(),
    shields: [],
    pixels: [],
    points,
    events: [],
    nextPixel: 2.5,
    pixelSeq: 1,
    shieldSeq: 1,
    spawnCursor: [0, 0],
    botSerial: 1,
    authoritative: true,
    silent: false,
    think: null,
    boxes: BOXES,
    armory: ARMORY.map((pad) => ({ ...pad, cool: 0 })),
    relic: { x: 0, y: 1.7, z: 2.55, holder: null },
    drift: { x: 0, z: 6, y: 0, r: 3.2 },
    tags: [],
    tagSeq: 1,
    hunt: null,
    firstBlood: false,
  }
}

export function spawnFighter(match, opts) {
  const character = Object.hasOwn(CHARS, opts.character) ? opts.character : 'vesper'
  const team = opts.team === 1 ? 1 : 0
  const spot = takeSpawn(match, team)
  const w = WEAPONS[CHARS[character].weapon]
  const p = {
    weaponId: w.id,
    meleeId: CHARS[character].meleeId,
    tier: 0,
    burstLeft: 0,
    gadgetCd: 0,
    brace: 0,
    focus: 0,
    marked: 0,
    id: opts.id,
    name: opts.name || 'Runner',
    team,
    character,
    isBot: !!opts.isBot,
    pos: { x: spot.x, y: spot.y, z: spot.z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: spot.yaw,
    pitch: 0,
    hp: CHARS[character].hp,
    shield: 0,
    alive: true,
    respawnLeft: 0,
    invuln: 1.4,
    onGround: true,
    sliding: false,
    slideLeft: 0,
    crouch: false,
    coyote: 0.1,
    jumpBuf: 0,
    mag: w.mag,
    reserve: w.reserve,
    fireCd: 0,
    reloadLeft: 0,
    meleeCd: 0,
    shotIndex: 0,
    abilityCd: 0,
    super: 0,
    superLeft: 0,
    phasedLeft: 0,
    stillTime: 0,
    swift: 0,
    surge: 0,
    mend: 0,
    aegisT: 0,
    speedBoost: 0,
    slow: 0,
    meleeRecent: 0,
    grapple: null,
    pulled: 0,
    pullerId: null,
    pullX: 0,
    pullY: 0,
    pullZ: 0,
    riftHit: 0,
    kills: 0,
    deaths: 0,
    damage: 0,
    presence: 0,
    kept: null,
    stays: {},
    lifeHs: 0,
    lifeKills: 0,
    lifeMelees: 0,
    lifePixels: 0,
    lifeObj: 0,
    haloUsed: false,
    sunUsed: false,
    courierUsed: false,
    tempId: null,
    tempLeft: 0,
    returnGun: null,
    hsStamp: -1,
    lastCast: -99,
    lastSlot: null,
    prevBtn: emptyBtn(),
    lastSeq: 0,
    lastInput: null,
    inbox: [],
    ai: null,
    justShot: null,
    justBlink: null,
    justAbility: null,
    justMelee: null,
    justSuper: null,
    aimPunch: 0,
  }
  match.players.set(p.id, p)
  return p
}

export function removeFighter(match, id) {
  match.players.delete(id)
  match.shields = match.shields.filter((s) => s.ownerId !== id)
}

export function pushInput(player, raw) {
  const input = sanitizeInput(raw, player)
  if (!input) return
  if (input.seq && player.lastSeq && input.seq <= player.lastSeq && player.inbox.length) return
  player.inbox.push(input)
  if (player.inbox.length > 12) player.inbox.splice(0, player.inbox.length - 12)
}

function sanitizeInput(raw, player) {
  if (!raw || typeof raw !== 'object') return null
  const yaw = Number(raw.yaw)
  const pitch = Number(raw.pitch)
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return null
  const num = (v) => clamp(Number(v) || 0, -1, 1)
  return {
    seq: raw.seq | 0,
    forward: num(raw.forward),
    strafe: num(raw.strafe),
    jump: !!raw.jump,
    slide: !!raw.slide,
    fire: !!raw.fire,
    aim: !!raw.aim,
    reload: !!raw.reload,
    ability: !!raw.ability,
    gadget: !!raw.gadget,
    melee: !!raw.melee,
    super: !!raw.super,
    yaw,
    pitch: clamp(pitch, -1.45, 1.45),
  }
}

export function startCountdown(match, seconds = 3.2) {
  const spec = MODES[match.mode]
  match.phase = 'countdown'
  match.countdownLeft = seconds
  match.time = 0
  match.timeLeft = spec.time
  match.score = [0, 0]
  match.overtime = false
  match.winner = null
  match.events = []
  match.shields = []
  match.pixels = []
  match.armory = ARMORY.map((pad) => ({ ...pad, cool: 0 }))
  match.relic = { x: 0, y: 1.7, z: 2.55, holder: null }
  match.drift = { x: 0, z: 6, y: 0, r: 3.2 }
  match.nextPixel = 1.2
  for (const id of spec.points) {
    match.points[id] = { id, owner: -1, cap: 0, holder: -1, contested: false }
  }
  for (const p of match.players.values()) prepareLife(match, p, true)
  seedPixels(match, 2)
  emit(match, { type: 'countdown' })
}

export function resetMatch(match) {
  startCountdown(match, 3.2)
}

function prepareLife(match, p, fresh) {
  const c = CHARS[p.character]
  if (fresh) {
    p.tier = 0
    p.kept = null
    p.stays = {}
  }
  p.lifeHs = 0
  p.lifeKills = 0
  p.lifeMelees = 0
  p.lifePixels = 0
  p.lifeObj = 0
  p.hillHold = 0
  p.hillPaid = false
  p.denies = 0
  p.denyPaid = false
  p.pixelPaid = false
  p.haloUsed = false
  p.sunUsed = false
  p.courierUsed = false
  p.tempId = null
  p.tempLeft = 0
  p.returnGun = null
  p.hsStamp = -1
  if (match.mode === 'gungame') equip(p, GUN_LADDER[Math.min(p.tier || 0, GUN_LADDER.length - 1)])
  else if (p.kept && WEAPONS[p.kept]) equip(p, p.kept)
  else equip(p, c.weapon)
  if (fresh || !MELEES[p.meleeId]) p.meleeId = c.meleeId
  const w = weaponOf(p)
  const spot = takeSpawn(match, p.team)
  p.pos = { x: spot.x, y: spot.y, z: spot.z }
  p.vel = { x: 0, y: 0, z: 0 }
  p.yaw = spot.yaw
  p.pitch = 0
  p.hp = c.hp
  p.shield = 0
  p.alive = true
  p.respawnLeft = 0
  p.invuln = fresh ? 1.5 : 1.7
  p.onGround = true
  p.sliding = false
  p.slideLeft = 0
  p.crouch = false
  p.mag = w.mag
  p.reserve = w.reserve
  p.fireCd = 0
  p.reloadLeft = 0
  p.meleeCd = 0
  p.abilityCd = 0
  p.gadgetCd = 0
  p.brace = 0
  p.focus = 0
  p.marked = 0
  p.burstLeft = 0
  p.superLeft = 0
  p.phasedLeft = 0
  p.stillTime = 0
  p.swift = 0
  p.surge = 0
  p.mend = 0
  p.aegisT = 0
  p.speedBoost = 0
  p.slow = 0
  p.meleeRecent = 0
  p.grapple = null
  p.pulled = 0
  p.pullerId = null
  p.riftHit = 0
  p.prevBtn = emptyBtn()
  p.lastInput = null
  if (fresh) {
    p.super = 0
    p.kills = 0
    p.deaths = 0
    p.damage = 0
    p.presence = 0
  }
  match.shields = match.shields.filter((s) => s.ownerId !== p.id)
}

function takeSpawn(match, team) {
  const list = SPAWNS[team]
  const i = match.spawnCursor[team] % list.length
  match.spawnCursor[team] = i + 1
  const base = list[i]
  const word = difficulty(match.time || 0, match.score).word
  let spot = base
  if (word === 'Crushing') {
    spot = team === 0
      ? { ...base, z: i % 2 ? 5.1 : -5.1 }
      : { x: team === 1 ? 9.1 : -9.1, y: 0, z: i % 2 ? 6.4 : -6.4, yaw: base.yaw }
  }
  if (spot !== base && overlapsMap(spot.x, 0.05, spot.z)) return base
  return spot
}

export function stepMatch(match, dt = DT) {
  if (match.phase === 'lobby' || match.phase === 'end') return

  if (match.phase === 'countdown') {
    match.countdownLeft -= dt
    if (match.countdownLeft <= 0) {
      match.phase = 'play'
      match.countdownLeft = 0
      for (const p of match.players.values()) if (p.alive) p.invuln = Math.max(p.invuln, 1.15)
      emit(match, { type: 'fight' })
    }
  } else if (match.phase === 'play' || match.phase === 'ot') {
    match.time += dt
    if (match.phase === 'play') match.timeLeft -= dt
  }

  const order = [...match.players.values()]
  const inputs = new Map()
  for (const p of order) {
    p.justShot = null
    p.justBlink = null
    p.justAbility = null
    p.justMelee = null
    p.justSuper = null
    if (!p.alive) {
      tickDead(match, p, dt)
      continue
    }
    let input
    if (p.isBot) {
      if (match.think) match.think(match, p, dt)
      input = p.ai?.cmd || blankInput(p.yaw, p.pitch)
    } else {
      input = takeHumanInput(p)
    }
    inputs.set(p.id, input)
    tickCooldowns(p, dt)
    p.yaw = input.yaw
    p.pitch = input.pitch
    castAbilities(match, p, input)
  }
  for (const p of order) {
    if (!p.alive) continue
    const input = inputs.get(p.id) || blankInput(p.yaw, p.pitch)
    movePlayer(match, p, input, dt)
  }
  for (const p of order) {
    if (!p.alive) continue
    const input = inputs.get(p.id) || blankInput(p.yaw, p.pitch)
    weaponsAndMelee(match, p, input, dt)
    p.prevBtn = snapshotBtn(input)
  }

  if (match.phase === 'play' || match.phase === 'ot') {
    stepPixels(match, dt)
    stepArmory(match, dt)
    stepShields(match, dt)
    stepSecrets(match, dt)
    if (MODES[match.mode].points.length) stepObjectives(match, dt)
    if (match.mode === 'oddball') stepRelic(match, dt)
    if (match.mode === 'drift') stepDrift(match, dt)
    if (match.mode === 'tags') stepTags(match, dt)
    if (match.mode === 'hunt') stepHunt(match, dt)
    stepWin(match)
  } else {
    stepShields(match, dt)
  }
}

/** Local prediction: self movement, self casts, ammo. No damage. */
export function predictStep(match, player, input, dt = DT) {
  player.justShot = null
  player.justBlink = null
  player.justAbility = null
  player.justMelee = null
  player.justSuper = null
  if (!player.alive) return
  tickCooldowns(player, dt)
  player.yaw = input.yaw
  player.pitch = input.pitch
  castAbilities(match, player, input)
  movePlayer(match, player, input, dt)
  weaponsAndMelee(match, player, input, dt)
  player.prevBtn = snapshotBtn(input)
}

function takeHumanInput(p) {
  if (p.inbox.length) {
    const inp = p.inbox.shift()
    p.lastInput = inp
    if (inp.seq) p.lastSeq = inp.seq
    return inp
  }
  if (p.lastInput) return p.lastInput
  return blankInput(p.yaw, p.pitch)
}

function emptyBtn() {
  return { jump: false, slide: false, fire: false, aim: false, reload: false, ability: false, gadget: false, melee: false, super: false }
}

function snapshotBtn(input) {
  const b = {}
  for (const k of BTN) b[k] = !!input[k]
  return b
}

function edge(p, input, key) {
  return !!input[key] && !p.prevBtn[key]
}

function combatOn(match) {
  return match.phase === 'play' || match.phase === 'ot'
}

function tickDead(match, p, dt) {
  if (match.phase !== 'play' && match.phase !== 'ot') return
  p.respawnLeft -= dt
  if (p.respawnLeft <= 0) prepareLife(match, p, false)
}

function tickCooldowns(p, dt) {
  const dec = (k) => {
    if (p[k] > 0) p[k] = Math.max(0, p[k] - dt)
  }
  dec('fireCd')
  dec('abilityCd')
  dec('gadgetCd')
  dec('brace')
  dec('focus')
  dec('marked')
  dec('meleeCd')
  dec('invuln')
  dec('superLeft')
  dec('phasedLeft')
  dec('swift')
  dec('surge')
  dec('slow')
  dec('speedBoost')
  dec('meleeRecent')
  dec('slideLeft')
  dec('aegisT')
  dec('pulled')
  if (p._shieldFromPixel && p.aegisT <= 0) {
    p.shield = 0
    p._shieldFromPixel = false
  }
  if (p.mend > 0) {
    p.mend -= dt
    const c = CHARS[p.character]
    p.hp = Math.min(c.hp, p.hp + 9 * dt)
    if (p.mend < 0) p.mend = 0
  }
  if (p.reloadLeft > 0) {
    p.reloadLeft -= dt
    if (p.reloadLeft <= 0) finishReload(p)
  }
  const sp = Math.hypot(p.vel.x, p.vel.z)
  if (p.onGround && sp < 0.45) p.stillTime += dt
  else p.stillTime = 0
  if (p.slideLeft <= 0) p.sliding = false
}

function finishReload(p) {
  const w = weaponOf(p)
  const need = w.mag - p.mag
  const take = Math.min(need, p.reserve)
  p.mag += take
  p.reserve -= take
  p.reloadLeft = 0
}

export function deriveStats(p, match) {
  const c = CHARS[p.character]
  const w = weaponOf(p)
  const diff = difficulty(match?.time || 0)
  let speed = c.speed * 0.82
  let dmg = 1
  let spread = 1
  let dr = 0
  if (p.character === 'sable' || p.character === 'holt') dr = p.hp < c.hp * 0.5 ? 0.22 : 0.12
  if (p.brace > 0) dr += 0.16
  dr = Math.min(0.42, dr)
  if (p.character === 'vesper' && (p.sliding || !p.onGround)) speed *= 1.1
  if (p.speedBoost > 0) speed *= 1.18
  if (p.swift > 0) speed *= 1.2
  if (p.slow > 0) speed *= 0.62
  if (p.surge > 0) dmg *= 1.15
  if (p.focus > 0) spread *= 0.55
  if (p.superLeft > 0 && (p.character === 'vesper' || p.character === 'quill')) speed *= 1.32
  if (p.superLeft > 0 && p.character === 'nyx') {
    dmg *= 1.32
    spread *= 0.25
  }
  if (p.character === 'nyx' && p.stillTime > 0.75 && p.onGround) {
    dmg *= 1.12
    spread *= 0.1
  }
  if (p.phasedLeft > 0) speed *= 1.38
  dmg = Math.min(dmg, 1.55)
  if (p.isBot && match) speed *= diff.speed
  if (p.aiming) {
    spread *= 0.42
    speed *= 0.74
  }
  if (!p.onGround) spread *= 1.62
  else if (Math.hypot(p.vel.x, p.vel.z) > 3.2) spread *= 1.28
  if (p.crouch || p.sliding) spread *= 0.78
  let rate = 1
  if (p.superLeft > 0 && (p.character === 'vesper' || p.character === 'quill')) rate *= 1.28
  return { speed, dmg, spread, dr, rate, weapon: w, melee: meleeOf(p), air: c.air || 1, maxHp: c.hp }
}

function castAbilities(match, player, input) {
  if (!combatOn(match) || player.phasedLeft > 0) return
  if (edge(player, input, 'ability') && player.abilityCd <= 0) {
    const key = CHARS[player.character].abilityKey
    if (key === 'blink') castBlink(match, player, input, 6.05)
    else if (key === 'shear') castBlink(match, player, input, 4.25)
    else if (key === 'grapple') castGrapple(match, player, input, false)
    else if (key === 'shield') castShield(match, player)
    else if (key === 'lock') castLock(match, player)
    else if (key === 'phase') castPhase(match, player)
    noteCast(match, player, 'ability')
  }
  if (edge(player, input, 'gadget') && player.gadgetCd <= 0 && player.phasedLeft <= 0) {
    castGadget(match, player, input)
    noteCast(match, player, 'gadget')
  }
  if (edge(player, input, 'super') && player.super >= 100 && player.superLeft <= 0 && player.phasedLeft <= 0) {
    castSuper(match, player, input)
  }
}

function wishDir(player, input) {
  const f = flatForward(player.yaw)
  const r = flatRight(player.yaw)
  let x = f.x * input.forward + r.x * input.strafe
  let z = f.z * input.forward + r.z * input.strafe
  const l = Math.hypot(x, z)
  if (l > 1) {
    x /= l
    z /= l
  }
  return { x, z, l }
}

function castBlink(match, player, input, dist) {
  const wish = wishDir(player, input)
  const f = flatForward(player.yaw)
  const dirx = wish.l > 0.2 ? wish.x : f.x
  const dirz = wish.l > 0.2 ? wish.z : f.z
  const from = { ...player.pos }
  const traveled = blinkMove(player, dirx, dirz, dist, bodyHeight(player), match.boxes)
  player.justBlink = { x: from.x, y: from.y, z: from.z, x2: player.pos.x, y2: player.pos.y, z2: player.pos.z }
  player.justAbility = player.character === 'quill' ? 'shear' : 'blink'
  player.invuln = Math.max(player.invuln, 0.16)
  player.abilityCd = paceCd(traveled < 0.8 ? 2 : CHARS[player.character].abilityCd)
  player.sliding = false
  emit(match, { type: 'ability', id: player.id, ability: 'blink', x: from.x, y: from.y, z: from.z, x2: player.pos.x, y2: player.pos.y, z2: player.pos.z })
}

function castLock(match, player) {
  player.brace = Math.max(player.brace, 1.5)
  player.abilityCd = paceCd(CHARS[player.character].abilityCd)
  player.justAbility = 'lock'
  for (const other of match.players.values()) {
    if (other.id === player.id || !other.alive || other.team === player.team || other.phasedLeft > 0) continue
    const d = Math.hypot(other.pos.x - player.pos.x, other.pos.z - player.pos.z)
    if (d < 4.6) other.slow = Math.max(other.slow, 1.2)
  }
  emit(match, { type: 'ability', id: player.id, ability: 'lock', x: player.pos.x, y: player.pos.y, z: player.pos.z })
}

function castGadget(match, player, input) {
  const spec = CHARS[player.character]
  player.gadgetCd = paceCd(spec.gadgetCd || 6)
  player.justAbility = spec.gadgetKey
  if (spec.gadgetKey === 'slip') {
    const wish = wishDir(player, input)
    const f = flatForward(player.yaw)
    const from = { ...player.pos }
    blinkMove(player, wish.l > 0.2 ? wish.x : f.x, wish.l > 0.2 ? wish.z : f.z, 3.4, bodyHeight(player), match.boxes)
    player.justBlink = { x: from.x, y: from.y, z: from.z, x2: player.pos.x, y2: player.pos.y, z2: player.pos.z }
    emit(match, { type: 'ability', id: player.id, ability: 'slip', x: from.x, y: from.y, z: from.z, x2: player.pos.x, y2: player.pos.y, z2: player.pos.z })
    return
  }
  if (spec.gadgetKey === 'tug') {
    let best = null
    let bestD = 8
    for (const other of match.players.values()) {
      if (other.id === player.id || !other.alive || other.team === player.team || other.phasedLeft > 0) continue
      const d = Math.hypot(other.pos.x - player.pos.x, other.pos.z - player.pos.z)
      if (d < bestD) {
        bestD = d
        best = other
      }
    }
    if (best) {
      best.pulled = 0.32
      best.pullerId = player.id
      best.pullX = player.pos.x
      best.pullY = player.pos.y
      best.pullZ = player.pos.z
      best.slow = Math.max(best.slow, 0.45)
      emit(match, { type: 'ability', id: player.id, ability: 'tug', x: best.pos.x, y: best.pos.y, z: best.pos.z })
      return
    }
    castGrapple(match, player, input, false)
    player.abilityCd = 0
    player.gadgetCd = paceCd(spec.gadgetCd || 6)
    return
  }
  if (spec.gadgetKey === 'brace') {
    player.brace = 2.5
    emit(match, { type: 'ability', id: player.id, ability: 'brace' })
    return
  }
  let marked = 0
  const eye = eyeOf(player)
  const aim = lookDir(player.yaw, player.pitch)
  for (const other of match.players.values()) {
    if (other.id === player.id || !other.alive || other.team === player.team || other.phasedLeft > 0) continue
    const dx = other.pos.x - eye.x
    const dy = other.pos.y + 1 - eye.y
    const dz = other.pos.z - eye.z
    const d = Math.hypot(dx, dy, dz)
    if (d > 32 || d < 0.2) continue
    const dot = (dx / d) * aim.x + (dy / d) * aim.y + (dz / d) * aim.z
    if (dot < 0.62) continue
    other.marked = 4
    marked += 1
  }
  emit(match, { type: 'ability', id: player.id, ability: 'ping', n: marked })
}

function blinkMove(player, dirx, dirz, dist, height, boxes) {
  const l = Math.hypot(dirx, dirz) || 1
  const dx = dirx / l
  const dz = dirz / l
  let traveled = 0
  let last = { x: player.pos.x, y: player.pos.y, z: player.pos.z }
  while (traveled < dist - 1e-4) {
    const n = Math.min(0.25, dist - traveled)
    player.pos.x += dx * n
    player.pos.z += dz * n
    traveled += n
    if (overlapsAny(player, height, boxes)) {
      player.pos.x = last.x
      player.pos.y = last.y
      player.pos.z = last.z
      traveled -= n
      break
    }
    last = { x: player.pos.x, y: player.pos.y, z: player.pos.z }
  }
  return Math.max(0, traveled)
}

function castGrapple(match, player, input, rift) {
  const eye = eyeOf(player)
  const dir = lookDir(player.yaw, player.pitch)
  const range = rift ? 40 : 32
  const hit = raycastScene(eye, dir, range, match, player.id, { players: true, shields: false })
  if (hit && hit.type === 'player' && hit.player.team !== player.team && hit.player.alive && hit.player.phasedLeft <= 0) {
    player.grapple = {
      kind: 'enemy',
      targetId: hit.player.id,
      time: rift ? 0.55 : 0.72,
      x: hit.point.x,
      y: hit.point.y,
      z: hit.point.z,
      rift: !!rift,
      didDamage: false,
    }
    player.abilityCd = rift ? 0 : grappleCd(player)
    player.justAbility = 'grapple'
    emit(match, { type: 'ability', id: player.id, ability: 'grapple', x: hit.point.x, y: hit.point.y, z: hit.point.z, target: hit.player.id })
    return true
  }
  if (hit && hit.type === 'world') {
    player.grapple = {
      kind: 'world',
      time: rift ? 1.15 : 1.28,
      x: hit.point.x,
      y: hit.point.y,
      z: hit.point.z,
      rift: !!rift,
    }
    player.abilityCd = rift ? 0 : grappleCd(player)
    player.justAbility = 'grapple'
    emit(match, { type: 'ability', id: player.id, ability: 'grapple', x: hit.point.x, y: hit.point.y, z: hit.point.z })
    return true
  }
  player.abilityCd = rift ? 0 : paceCd(1.5)
  player.justAbility = 'whiff'
  emit(match, { type: 'ability', id: player.id, ability: 'whiff' })
  return false
}

function grappleCd(player) {
  return paceCd(player.meleeRecent > 0 ? 5.8 : CHARS.gaff.abilityCd)
}

function castShield(match, player) {
  match.shields = match.shields.filter((s) => s.ownerId !== player.id)
  const f = flatForward(player.yaw)
  const alongZ = Math.abs(f.x) >= Math.abs(f.z)
  const cx = player.pos.x + f.x * 1.65
  const cz = player.pos.z + f.z * 1.65
  const cy = player.pos.y + 1.2
  const b = alongZ
    ? { minX: cx - 0.12, maxX: cx + 0.12, minY: cy - 1.15, maxY: cy + 1.15, minZ: cz - 1.65, maxZ: cz + 1.65 }
    : { minX: cx - 1.65, maxX: cx + 1.65, minY: cy - 1.15, maxY: cy + 1.15, minZ: cz - 0.12, maxZ: cz + 0.12 }
  const shield = {
    id: match.shieldSeq++,
    ownerId: player.id,
    team: player.team,
    life: 4.4,
    yaw: player.yaw,
    box: b,
  }
  match.shields.push(shield)
  player.abilityCd = paceCd(CHARS.sable.abilityCd)
  player.justAbility = 'shield'
  emit(match, { type: 'ability', id: player.id, ability: 'shield', x: cx, y: cy, z: cz, yaw: player.yaw })
}

function castPhase(match, player) {
  player.phasedLeft = 1.15
  player.abilityCd = paceCd(CHARS.nyx.abilityCd)
  player.reloadLeft = 0
  player.justAbility = 'phase'
  emit(match, { type: 'ability', id: player.id, ability: 'phase', id2: player.id })
}

function castSuper(match, player, input) {
  player.super = 0
  player.justSuper = player.character
  if (player.character === 'vesper' || player.character === 'quill') {
    player.superLeft = 8
    emit(match, { type: 'super', id: player.id, character: player.character })
  } else if (player.character === 'gaff') {
    const hooked = castGrapple(match, player, input, true)
    if (player.grapple) player.grapple.rift = true
    emit(match, { type: 'super', id: player.id, character: 'gaff', hooked })
  } else if (player.character === 'sable' || player.character === 'holt') {
    emit(match, { type: 'super', id: player.id, character: player.character, x: player.pos.x, y: player.pos.y, z: player.pos.z })
    if (!match.authoritative) return
    for (const other of match.players.values()) {
      if (other.id === player.id || !other.alive || other.team === player.team || other.phasedLeft > 0) continue
      const dx = other.pos.x - player.pos.x
      const dz = other.pos.z - player.pos.z
      const d = Math.hypot(dx, dz)
      if (d > 5.6 || Math.abs(other.pos.y - player.pos.y) > 2.2) continue
      const mul = 1 - d / 6.2
      applyDamage(match, other, player, 34 * mul, false, { x: other.pos.x, y: other.pos.y + 1, z: other.pos.z })
      const n = d > 0.2 ? d : 1
      other.vel.x += (dx / n) * 11
      other.vel.z += (dz / n) * 11
      other.vel.y = Math.max(other.vel.y, 5.2)
      other.slow = Math.max(other.slow, 1.15)
      other.onGround = false
    }
  } else if (player.character === 'nyx') {
    player.superLeft = 6
    emit(match, { type: 'super', id: player.id, character: 'nyx' })
  }
}

function movePlayer(match, player, input, dt) {
  const stats = deriveStats(player, match)
  player.aiming = !!input.aim && player.phasedLeft <= 0
  player.yaw = input.yaw
  player.pitch = input.pitch

  const wish = wishDir(player, input)
  let maxSpeed = stats.speed
  if (player.sliding) maxSpeed *= 1.08
  if (player.crouch && !player.sliding) maxSpeed *= 0.58

  const pulledHard = player.pulled > 0 && player.pullerId
  if (pulledHard) {
    const dx = player.pullX - player.pos.x
    const dy = player.pullY - (player.pos.y + 1)
    const dz = player.pullZ - player.pos.z
    const dist = len3(dx, dy, dz) || 1
    const spd = player.riftHit ? 16 : 13.5
    player.vel.x = (dx / dist) * spd
    player.vel.z = (dz / dist) * spd
    player.vel.y = Math.max(player.vel.y, 3.2)
    if (dist < 2.15) player.pulled = 0
  } else {
    const accel = player.onGround ? (player.sliding ? 18 : 64) : 30 * stats.air
    accelerate(player, wish.x * maxSpeed, wish.z * maxSpeed, accel, dt)
    if (player.onGround) {
      const fr = player.sliding ? 1.35 : 8.2
      const spd = Math.hypot(player.vel.x, player.vel.z)
      if (spd > 0) {
        const drop = fr * spd * dt
        const ns = Math.max(0, spd - drop) / spd
        player.vel.x *= ns
        player.vel.z *= ns
      }
    }
  }

  const jumpEdge = edge(player, input, 'jump')
  const slideEdge = edge(player, input, 'slide')
  if (player.onGround) player.coyote = 0.1
  else player.coyote = Math.max(0, player.coyote - dt)
  if (jumpEdge) player.jumpBuf = 0.12
  else player.jumpBuf = Math.max(0, player.jumpBuf - dt)

  const speedNow = Math.hypot(player.vel.x, player.vel.z)
  if (slideEdge && player.onGround && speedNow > 3.6 && !pulledHard) {
    player.sliding = true
    player.slideLeft = 0.9
    const boost = Math.min(8.4, speedNow + 1.6)
    player.vel.x = (player.vel.x / speedNow) * boost
    player.vel.z = (player.vel.z / speedNow) * boost
  }
  if (player.sliding && !input.slide && player.slideLeft < 0.55) player.sliding = false
  player.crouch = !!input.slide && player.onGround && !player.sliding && player.phasedLeft <= 0

  if (player.jumpBuf > 0 && (player.onGround || player.coyote > 0) && !pulledHard) {
    player.vel.y = JUMP_V * (player.sliding ? 1 : 1)
    player.onGround = false
    player.sliding = false
    player.slideLeft = 0
    player.coyote = 0
    player.jumpBuf = 0
  }
  if (!input.jump && player.vel.y > 0 && !player.onGround) player.vel.y -= player.vel.y * Math.min(1, dt * 5)

  if (player.grapple && player.grapple.kind === 'world') {
    const g = player.grapple
    const dx = g.x - player.pos.x
    const dy = g.y - (player.pos.y + 1.15)
    const dz = g.z - player.pos.z
    const dist = len3(dx, dy, dz) || 1
    const pull = g.rift ? 78 : 64
    player.vel.x += (dx / dist) * pull * dt
    player.vel.y += (dy / dist) * pull * dt
    player.vel.z += (dz / dist) * pull * dt
    const sp = len3(player.vel.x, player.vel.y, player.vel.z)
    const cap = g.rift ? 22 : 17.5
    if (sp > cap) {
      const k = cap / sp
      player.vel.x *= k
      player.vel.y *= k
      player.vel.z *= k
    }
    player.onGround = false
    g.time -= dt
    if (dist < 1.65 || g.time <= 0) player.grapple = null
  } else if (player.grapple && player.grapple.kind === 'enemy') {
    const g = player.grapple
    const victim = match.players.get(g.targetId)
    if (!victim || !victim.alive || victim.phasedLeft > 0) {
      player.grapple = null
    } else if (match.authoritative !== false) {
      victim.pulled = Math.max(victim.pulled, dt * 2)
      victim.pullerId = player.id
      victim.pullX = player.pos.x
      victim.pullY = player.pos.y + 1
      victim.pullZ = player.pos.z
      victim.riftHit = g.rift ? 1 : 0
      victim.onGround = false
      const dx = victim.pos.x - player.pos.x
      const dz = victim.pos.z - player.pos.z
      const dist = Math.hypot(dx, dz)
      g.x = victim.pos.x
      g.y = victim.pos.y + 1
      g.z = victim.pos.z
      if (g.rift && !g.didDamage) {
        applyDamage(match, victim, player, 26, false, { x: victim.pos.x, y: victim.pos.y + 1.1, z: victim.pos.z })
        g.didDamage = true
      } else if (!g.rift && !g.didDamage) {
        applyDamage(match, victim, player, 10, false, { x: victim.pos.x, y: victim.pos.y + 1.1, z: victim.pos.z })
        g.didDamage = true
      }
      if (dist < 2.2 && g.rift) {
        applyDamage(match, victim, player, 22, false, { x: victim.pos.x, y: victim.pos.y + 1, z: victim.pos.z })
        victim.slow = Math.max(victim.slow, 0.7)
        player.grapple = null
        victim.pulled = 0
      }
      g.time -= dt
      if (g.time <= 0) player.grapple = null
    } else {
      g.time -= dt
      if (g.time <= 0) player.grapple = null
    }
  }

  if (!player.onGround) player.vel.y -= GRAVITY * dt

  const height = standHeight(player)
  collide(player, dt, height, match.boxes)
  stickToGround(player, match.boxes)

  if (player.crouch || player.sliding) {
    /* already short */
  } else if (overlapsAny(player, HEIGHT, match.boxes)) {
    player.crouch = true
  }
}

function standHeight(player) {
  return player.sliding || player.crouch ? CROUCH_H : HEIGHT
}

function accelerate(player, wishX, wishZ, accel, dt) {
  const wishSpd = Math.hypot(wishX, wishZ)
  if (wishSpd < 0.001) return
  const nx = wishX / wishSpd
  const nz = wishZ / wishSpd
  const current = player.vel.x * nx + player.vel.z * nz
  const add = wishSpd - current
  if (add <= 0) return
  let a = accel * dt * wishSpd
  if (a > add) a = add
  player.vel.x += nx * a
  player.vel.z += nz * a
}

function collide(player, dt, height, boxes) {
  let dx = player.vel.x * dt
  let dy = player.vel.y * dt
  let dz = player.vel.z * dt
  const dist = Math.hypot(dx, dy, dz)
  const steps = Math.max(1, Math.ceil(dist / 0.18))
  dx /= steps
  dy /= steps
  dz /= steps
  for (let s = 0; s < steps; s++) {
    moveAxis(player, 'x', dx, height, boxes)
    moveAxis(player, 'z', dz, height, boxes)
    moveAxis(player, 'y', dy, height, boxes)
  }
  if (player.pos.y < 0) {
    player.pos.y = 0
    if (player.vel.y < 0) player.vel.y = 0
    player.onGround = true
  }
}

function moveAxis(player, axis, delta, height, boxes) {
  if (Math.abs(delta) < 1e-9) return
  player.pos[axis] += delta
  for (let guard = 0; guard < 4; guard++) {
    const hit = firstOverlap(player, height, boxes)
    if (!hit) return
    if (axis !== 'y' && (player.onGround || player.vel.y <= 0.01) && tryStep(player, hit, height, boxes)) {
      continue
    }
    if (axis === 'x') {
      player.pos.x = delta > 0 ? hit.minX - RADIUS - 0.001 : hit.maxX + RADIUS + 0.001
      player.vel.x = 0
    } else if (axis === 'z') {
      player.pos.z = delta > 0 ? hit.minZ - RADIUS - 0.001 : hit.maxZ + RADIUS + 0.001
      player.vel.z = 0
    } else if (delta > 0) {
      player.pos.y = hit.minY - height - 0.001
      player.vel.y = 0
    } else {
      player.pos.y = hit.maxY + 0.001
      if (player.vel.y < 0) player.vel.y = 0
      player.onGround = true
    }
    if (!overlapsAny(player, height, boxes)) return
  }
}

function tryStep(player, hit, height, boxes) {
  const rise = hit.maxY - player.pos.y
  if (rise <= 0.001 || rise > STEP) return false
  const saved = player.pos.y
  player.pos.y = hit.maxY + 0.001
  if (overlapsAny(player, height, boxes)) {
    player.pos.y = saved
    return false
  }
  player.onGround = true
  return true
}

function stickToGround(player, boxes) {
  if (player.vel.y > 0.35) {
    player.onGround = false
    return
  }
  let best = null
  for (const b of boxes) {
    if (player.pos.x + RADIUS <= b.minX || player.pos.x - RADIUS >= b.maxX) continue
    if (player.pos.z + RADIUS <= b.minZ || player.pos.z - RADIUS >= b.maxZ) continue
    const top = b.maxY
    if (top <= player.pos.y + 0.02 && top >= player.pos.y - 0.16) {
      if (best == null || top > best) best = top
    }
  }
  if (best != null) {
    player.pos.y = best
    if (player.vel.y < 0) player.vel.y = 0
    player.onGround = true
    return
  }
  if (player.pos.y <= 0.08) {
    player.pos.y = 0
    if (player.vel.y < 0) player.vel.y = 0
    player.onGround = true
    return
  }
  player.onGround = false
}

function overlapsAny(player, height, boxes) {
  return !!firstOverlap(player, height, boxes)
}

function firstOverlap(player, height, boxes) {
  for (const b of boxes) {
    if (overlapPlayer(player, height, b)) return b
  }
  return null
}

function overlapPlayer(player, height, b) {
  const x = player.pos.x
  const y = player.pos.y
  const z = player.pos.z
  return x + RADIUS > b.minX && x - RADIUS < b.maxX &&
    y + height > b.minY && y < b.maxY &&
    z + RADIUS > b.minZ && z - RADIUS < b.maxZ
}

export function overlapsMap(x, y, z, height = HEIGHT) {
  return overlapsAny({ pos: { x, y, z } }, height, BOXES)
}

function weaponsAndMelee(match, player, input, dt) {
  if (player.phasedLeft > 0) return
  const stats = deriveStats(player, match)
  const w = stats.weapon
  const on = combatOn(match)

  if (on && edge(player, input, 'melee') && player.meleeCd <= 0) {
    doMelee(match, player, stats)
  }

  if (on && edge(player, input, 'reload') && player.reloadLeft <= 0 && player.mag < w.mag && player.reserve > 0) {
    player.reloadLeft = w.reload
  }

  if (!on) return
  if (player.reloadLeft > 0) return

  const bursting = player.burstLeft > 0
  if (!input.fire && !bursting) return
  if (player.fireCd > 0) return
  if (player.mag <= 0) {
    if (player.reserve > 0) player.reloadLeft = w.reload
    else if (edge(player, input, 'fire')) emit(match, { type: 'dry', id: player.id })
    return
  }

  player.mag -= 1
  if (w.kind === 'burst') {
    if (!bursting) player.burstLeft = (w.burst || 3) - 1
    else player.burstLeft -= 1
    player.fireCd = player.burstLeft > 0 ? (w.burstGap || 0.05) : w.interval / stats.rate
  } else {
    player.burstLeft = 0
    player.fireCd = w.interval / stats.rate
  }
  player.shotIndex += 1
  if (player.invuln > 0) player.invuln = 0
  const shots = computePellets(player, w, stats)
  player.justShot = shots
  if (match.authoritative === false) {
    emit(match, { type: 'shot', id: player.id, shots })
    return
  }
  const impacts = []
  for (const ray of shots) {
    const hit = raycastScene(ray.origin, ray.dir, w.range, match, player.id, { players: true, shields: true })
    if (!hit) {
      const end = {
        x: ray.origin.x + ray.dir.x * Math.min(w.range, 40),
        y: ray.origin.y + ray.dir.y * Math.min(w.range, 40),
        z: ray.origin.z + ray.dir.z * Math.min(w.range, 40),
      }
      impacts.push({ ...end, hit: false })
      continue
    }
    impacts.push({ x: hit.point.x, y: hit.point.y, z: hit.point.z, hit: hit.type === 'player', id: hit.player?.id || null, head: !!hit.head })
    if (hit.type === 'player') {
      const fall = falloff(hit.t, w)
      const head = !!hit.head
      const amount = w.damage * fall * stats.dmg * (head ? w.hs : 1)
      applyDamage(match, hit.player, player, amount, head, hit.point)
    }
  }
  emit(match, { type: 'shot', id: player.id, impacts, ox: shots[0].origin.x, oy: shots[0].origin.y, oz: shots[0].origin.z })
}

function doMelee(match, player, stats) {
  const m = stats.melee
  player.meleeCd = m.cd
  player.reloadLeft = 0
  const f = flatForward(player.yaw)
  player.vel.x += f.x * m.lunge
  player.vel.z += f.z * m.lunge
  player.justMelee = true
  if (match.authoritative === false) {
    emit(match, { type: 'melee', id: player.id })
    return
  }
  let best = null
  let bestD = m.range
  for (const other of match.players.values()) {
    if (other.id === player.id || !other.alive || other.team === player.team || other.phasedLeft > 0 || other.invuln > 0) continue
    const dx = other.pos.x - player.pos.x
    const dz = other.pos.z - player.pos.z
    const d = Math.hypot(dx, dz)
    if (d > m.range || d < 0.001) continue
    const dot = (dx / d) * f.x + (dz / d) * f.z
    if (dot < Math.cos(m.arc)) continue
    const eye = eyeOf(player)
    const target = { x: other.pos.x, y: other.pos.y + 1, z: other.pos.z }
    const dir = norm3(target.x - eye.x, target.y - eye.y, target.z - eye.z)
    const wall = raycastScene(eye, dir, d, match, player.id, { players: false, shields: true })
    if (wall && wall.type !== 'player' && wall.t < d - 0.3) continue
    if (d < bestD) {
      bestD = d
      best = other
    }
  }
  emit(match, { type: 'melee', id: player.id, x: player.pos.x, y: player.pos.y, z: player.pos.z })
  if (!best) return
  const mul = Math.min(stats.dmg, 1.25)
  player._meleeHit = true
  applyDamage(match, best, player, m.damage * mul, false, { x: best.pos.x, y: best.pos.y + 1.1, z: best.pos.z })
  player._meleeHit = false
  player.lifeMelees = (player.lifeMelees || 0) + 1
  if (player.lifeMelees >= 3 && !player.stays?.riot) grantStay(match, player, 'riot')
  if (player.character === 'gaff') {
    best.slow = Math.max(best.slow, 0.85)
    player.meleeRecent = 4
  }
}

function computePellets(player, w, stats) {
  const origin = eyeOf(player)
  const base = lookDir(player.yaw, player.pitch)
  const rng = mulberry32(hashShot(player.id, player.shotIndex))
  const spread = w.spread * stats.spread
  const up = { x: 0, y: 1, z: 0 }
  let right = cross(base, up)
  if (len3(right.x, right.y, right.z) < 1e-4) right = { x: 1, y: 0, z: 0 }
  right = norm3(right.x, right.y, right.z)
  const cup = norm3(
    right.y * base.z - right.z * base.y,
    right.z * base.x - right.x * base.z,
    right.x * base.y - right.y * base.x,
  )
  const rays = []
  const n = w.pellets
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2
    const r = spread * Math.sqrt(rng())
    const dir = norm3(
      base.x + right.x * Math.cos(a) * r + cup.x * Math.sin(a) * r,
      base.y + right.y * Math.cos(a) * r + cup.y * Math.sin(a) * r,
      base.z + right.z * Math.cos(a) * r + cup.z * Math.sin(a) * r,
    )
    rays.push({ origin, dir })
  }
  return rays
}

function hashShot(id, index) {
  let h = 2166136261
  const s = String(id) + ':' + index
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

function norm3(x, y, z) {
  const l = len3(x, y, z) || 1
  return { x: x / l, y: y / l, z: z / l }
}

function falloff(dist, w) {
  if (dist <= w.falloffStart) return 1
  if (dist >= w.falloffEnd) return w.falloffMin
  const t = (dist - w.falloffStart) / (w.falloffEnd - w.falloffStart)
  return 1 - (1 - w.falloffMin) * t
}

function noteCast(match, player, slot) {
  player.lastCast = match.time || 0
  player.lastSlot = slot
}

function grantStay(match, p, id) {
  p.stays = p.stays || {}
  if (p.stays[id]) return
  p.stays[id] = true
  p.kept = id
  if (match.mode === 'gungame') return
  if (p.tempId) p.returnGun = id
  else equip(p, id)
  emit(match, { type: 'secret', id: p.id, gun: id, stay: 1 })
}

function grantTemp(match, p, id, seconds) {
  if (match.mode === 'gungame' || !WEAPONS[id]) return
  if (!p.tempId) p.returnGun = p.weaponId
  p.tempId = id
  p.tempLeft = seconds
  equip(p, id)
  emit(match, { type: 'secret', id: p.id, gun: id, left: seconds, stay: 0 })
}

function holdingObjective(match, p) {
  if (!p.alive || p.phasedLeft > 0) return false
  if (match.mode === 'oddball' && match.relic?.holder === p.id) return true
  if (match.mode === 'drift' && match.drift) {
    const dx = p.pos.x - match.drift.x
    const dz = p.pos.z - match.drift.z
    if (dx * dx + dz * dz <= match.drift.r * match.drift.r) return true
  }
  const ids = new Set(MODES[match.mode].points)
  ids.add('B')
  for (const id of ids) {
    if (POINTS[id] && onPoint(p, POINTS[id])) return true
  }
  return false
}

function stepSecrets(match, dt) {
  for (const p of match.players.values()) {
    if (!p.alive) continue
    if (p.tempLeft > 0) {
      p.tempLeft -= dt
      if (p.tempLeft <= 0) {
        const back = p.returnGun || p.kept || CHARS[p.character].weapon
        p.tempId = null
        p.tempLeft = 0
        p.returnGun = null
        if (match.mode !== 'gungame') equip(p, back)
        emit(match, { type: 'secret', id: p.id, break: 1 })
      }
    }
    if (holdingObjective(match, p)) {
      p.lifeObj = (p.lifeObj || 0) + dt
      if (p.lifeObj >= 20 && !p.haloUsed) {
        p.haloUsed = true
        grantTemp(match, p, 'halo', 14)
      }
    }
    if (match.mode === 'koth' && POINTS.B && onPoint(p, POINTS.B) && !p.hillPaid) {
      p.hillHold = (p.hillHold || 0) + dt
      if (p.hillHold >= 10) {
        p.hillPaid = true
        p.shield = Math.max(p.shield || 0, 40)
        emit(match, { type: 'task', id: p.id, task: 'hill' })
      }
    }
  }
}

function stepTags(match, dt) {
  void dt
  for (const tag of [...(match.tags || [])]) {
    for (const p of match.players.values()) {
      if (!p.alive || p.phasedLeft > 0) continue
      if (Math.hypot(p.pos.x - tag.x, p.pos.z - tag.z) > 1.2) continue
      if (Math.abs(p.pos.y - tag.y) > 1.7) continue
      if (p.team === tag.team) {
        match.score[p.team] += paceScore(match, p.team, 1)
        emit(match, { type: 'tag', id: p.id, team: p.team, confirm: 1, x: tag.x, z: tag.z })
      } else {
        p.denies = (p.denies || 0) + 1
        if (p.denies >= 2 && !p.denyPaid) {
          p.denyPaid = true
          p.abilityCd = 0
          p.gadgetCd = 0
          emit(match, { type: 'task', id: p.id, task: 'deny' })
        }
        emit(match, { type: 'tag', id: p.id, team: p.team, confirm: 0, x: tag.x, z: tag.z })
      }
      match.tags = match.tags.filter((t) => t.id !== tag.id)
      break
    }
  }
}

function stepHunt(match) {
  const living = [...match.players.values()].filter((p) => p.alive)
  const cur = match.hunt ? match.players.get(match.hunt) : null
  if (cur && cur.alive) return
  match.hunt = living.length ? living[(Math.random() * living.length) | 0].id : null
}

function clearLife(p) {
  p.lifeHs = 0
  p.lifeKills = 0
  p.lifeMelees = 0
  p.lifePixels = 0
  p.lifeObj = 0
  p.hillHold = 0
  p.hillPaid = false
  p.denies = 0
  p.denyPaid = false
  p.pixelPaid = false
  p.haloUsed = false
  p.sunUsed = false
  p.courierUsed = false
  p.tempId = null
  p.tempLeft = 0
  p.returnGun = null
  p.hsStamp = -1
}

function onSecretKill(match, attacker, victim) {
  attacker.lifeKills = (attacker.lifeKills || 0) + 1
  if ((attacker.kills || 0) >= 4 && (attacker.deaths || 0) === 0 && !attacker.stays?.whisper) {
    grantStay(match, attacker, 'whisper')
  }
  if (attacker.lifeKills >= 5 && !attacker.sunUsed) {
    attacker.sunUsed = true
    grantTemp(match, attacker, 'sunspike', 18)
  }
  if (difficulty(match.time || 0).word === 'Crushing') {
    attacker.super = Math.min(100, attacker.super + 70)
    emit(match, { type: 'secret', id: attacker.id, activity: 'blackout' })
  }
  if (attacker.lastSlot && (match.time || 0) - (attacker.lastCast ?? -99) <= 3) {
    if (attacker.lastSlot === 'gadget') attacker.gadgetCd = 0
    else attacker.abilityCd = 0
    emit(match, { type: 'secret', id: attacker.id, activity: 'relay', slot: attacker.lastSlot })
  }
  if (match.mode === 'tags') {
    match.tags = match.tags || []
    match.tags.push({
      id: match.tagSeq++,
      team: attacker.team,
      x: victim.pos.x,
      y: victim.pos.y + 0.4,
      z: victim.pos.z,
    })
  }
  if (match.mode === 'hunt' && match.hunt === victim.id) {
    match.score[attacker.team] += paceScore(match, attacker.team, 2)
    match.hunt = attacker.alive ? attacker.id : null
    emit(match, { type: 'hunt', id: attacker.id, victim: victim.id })
  }
}

function noteStrike(match, victim, attacker) {
  if (!attacker || attacker.id === victim.id) return
  victim.struck = victim.struck || {}
  victim.struck[attacker.id] = match.time || 0
}

function payKillTasks(match, attacker, victim) {
  if (!match.firstBlood) {
    match.firstBlood = true
    match.score[attacker.team] += 2
    emit(match, { type: 'task', id: attacker.id, task: 'blood' })
  }
  const hitAt = attacker.struck?.[victim.id]
  if (hitAt != null && (match.time || 0) - hitAt <= 8) {
    attacker.shield = (attacker.shield || 0) + 35
    attacker.duels = (attacker.duels || 0) + 1
    emit(match, { type: 'task', id: attacker.id, task: 'duel' })
  }
  if (attacker._meleeHit) grantTemp(match, attacker, 'pistol', 8)
}

function applyDamage(match, victim, attacker, amount, head, point) {
  if (!victim.alive || victim.invuln > 0 || victim.phasedLeft > 0) return
  if (attacker && victim.team === attacker.team) return
  if (amount > 0) noteStrike(match, victim, attacker)
  const stats = deriveStats(victim, match)
  let dmg = amount * (1 - stats.dr)
  if (attacker?.isBot) dmg *= difficulty(match.time).damage
  if (dmg < 0) dmg = 0
  const maxHp = CHARS[victim.character].hp
  if (victim.hp >= maxHp - 0.5 && victim.shield <= 0 && dmg >= victim.hp) dmg = Math.max(0, victim.hp - 1)
  if (victim.shield > 0) {
    const s = Math.min(victim.shield, dmg)
    victim.shield -= s
    dmg -= s
  }
  victim.hp -= dmg
  if (attacker && attacker.id !== victim.id) {
    attacker.damage += dmg
    if (combatOn(match)) attacker.super = Math.min(100, attacker.super + dmg * 0.55)
    if (head && dmg > 0 && attacker.hsStamp !== attacker.shotIndex) {
      attacker.hsStamp = attacker.shotIndex
      attacker.lifeHs = (attacker.lifeHs || 0) + 1
      if (attacker.lifeHs >= 8 && !attacker.stays?.glassbow) grantStay(match, attacker, 'glassbow')
    }
  }
  emit(match, {
    type: 'hit',
    attacker: attacker?.id || null,
    victim: victim.id,
    amount: Math.round(dmg * 10) / 10,
    head: !!head,
    x: point?.x ?? victim.pos.x,
    y: point?.y ?? victim.pos.y + 1,
    z: point?.z ?? victim.pos.z,
    ax: attacker?.pos.x,
    ay: attacker?.pos.y,
    az: attacker?.pos.z,
  })
  if (victim.hp <= 0) {
    victim.hp = 0
    victim.alive = false
    victim.deaths += 1
    victim.respawnLeft = 1.85
    victim.vel = { x: 0, y: 0, z: 0 }
    victim.grapple = null
    victim.pulled = 0
    victim.phasedLeft = 0
    victim.sliding = false
    victim.superLeft = 0
    victim.swift = 0
    victim.surge = 0
    victim.mend = 0
    victim.shield = 0
    victim._shieldFromPixel = false
    clearLife(victim)
    if (match.relic?.holder === victim.id) {
      match.relic.holder = null
      match.relic.x = victim.pos.x
      match.relic.y = victim.pos.y + 0.45
      match.relic.z = victim.pos.z
    }
    if (attacker && attacker.id !== victim.id) {
      attacker.kills += 1
      attacker.super = Math.min(100, attacker.super + 22)
      if (attacker.character === 'vesper') attacker.speedBoost = 3
      if (match.mode === 'tdm') match.score[attacker.team] += paceScore(match, attacker.team, 1)
      onSecretKill(match, attacker, victim)
      payKillTasks(match, attacker, victim)
      if (match.mode === 'gungame') {
        attacker.tier = (attacker.tier || 0) + 1
        if (attacker.tier >= GUN_LADDER.length) match.score[attacker.team] = MODES.gungame.goal
        else {
          equip(attacker, GUN_LADDER[attacker.tier])
          let best = 0
          for (const mate of match.players.values()) if (mate.team === attacker.team) best = Math.max(best, mate.tier || 0)
          match.score[attacker.team] = best
        }
        emit(match, { type: 'gunup', id: attacker.id, tier: attacker.tier, gun: attacker.weaponId })
      }
    }
    emit(match, {
      type: 'kill',
      attacker: attacker?.id || null,
      victim: victim.id,
      x: victim.pos.x,
      y: victim.pos.y,
      z: victim.pos.z,
    })
  }
}

function eyeOf(p) {
  return { x: p.pos.x, y: p.pos.y + eyeHeight(p), z: p.pos.z }
}

export function raycastScene(origin, dir, maxDist, match, ignoreId, opts = {}) {
  const players = opts.players !== false
  const shields = opts.shields !== false
  let bestT = maxDist
  let best = null
  for (const b of match.boxes) {
    const t = rayBox(origin, dir, b, bestT)
    if (t != null && t < bestT) {
      bestT = t
      best = { type: 'world', t, point: pointAt(origin, dir, t), box: b }
    }
  }
  if (shields) {
    for (const s of match.shields) {
      if (ignoreId && s.ownerId === ignoreId) continue
      const owner = match.players.get(s.ownerId)
      if (owner && ignoreId) {
        const attacker = match.players.get(ignoreId)
        if (attacker && attacker.team === s.team) continue
      }
      const t = rayBox(origin, dir, s.box, bestT)
      if (t != null && t < bestT) {
        bestT = t
        best = { type: 'world', t, point: pointAt(origin, dir, t), shield: true }
      }
    }
  }
  if (players) {
    for (const other of match.players.values()) {
      if (other.id === ignoreId || !other.alive || other.phasedLeft > 0 || other.invuln > 0) continue
      const hit = rayCapsule(origin, dir, other, bestT)
      if (hit && hit.t < bestT) {
        bestT = hit.t
        best = { type: 'player', t: hit.t, point: hit.point, player: other, head: hit.head }
      }
    }
  }
  return best
}

function pointAt(o, d, t) {
  return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }
}

function rayBox(ro, rd, box, maxT) {
  let tmin = 0
  let tmax = maxT
  const min = [box.minX, box.minY, box.minZ]
  const max = [box.maxX, box.maxY, box.maxZ]
  const o = [ro.x, ro.y, ro.z]
  const d = [rd.x, rd.y, rd.z]
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-8) {
      if (o[i] < min[i] || o[i] > max[i]) return null
    } else {
      let t1 = (min[i] - o[i]) / d[i]
      let t2 = (max[i] - o[i]) / d[i]
      if (t1 > t2) {
        const s = t1
        t1 = t2
        t2 = s
      }
      if (t1 > tmin) tmin = t1
      if (t2 < tmax) tmax = t2
      if (tmin > tmax) return null
    }
  }
  if (tmax < 0) return null
  const t = tmin >= 0 ? tmin : tmax
  if (t < 0 || t > maxT) return null
  return t
}

function rayCapsule(ro, rd, player, maxT) {
  const height = bodyHeight(player)
  const a = { x: player.pos.x, y: player.pos.y + 0.36, z: player.pos.z }
  const b = { x: player.pos.x, y: player.pos.y + height - 0.2, z: player.pos.z }
  const radius = 0.4
  const hit = rayCapsuleMath(ro, rd, a, b, radius, maxT)
  if (!hit) return null
  const head = hit.point.y >= player.pos.y + height - 0.42
  return { t: hit.t, point: hit.point, head }
}

function rayCapsuleMath(ro, rd, a, b, radius, maxT) {
  const ba = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
  const oa = { x: ro.x - a.x, y: ro.y - a.y, z: ro.z - a.z }
  const baba = dot(ba, ba) || 1e-6
  const bard = dot(ba, rd)
  const baoa = dot(ba, oa)
  const rdoa = dot(rd, oa)
  const oaoa = dot(oa, oa)
  const aa = baba - bard * bard
  const bb = baba * rdoa - baoa * bard
  const cc = baba * oaoa - baoa * baoa - radius * radius * baba
  const h = bb * bb - aa * cc
  if (Math.abs(aa) > 1e-6 && h >= 0) {
    const t = (-bb - Math.sqrt(h)) / aa
    const y = baoa + t * bard
    if (t >= 0 && t <= maxT && y > 0 && y < baba) return { t, point: pointAt(ro, rd, t) }
  }
  const caps = [a, b]
  let best = null
  for (const c of caps) {
    const t = raySphere(ro, rd, c, radius, maxT)
    if (t != null && (best == null || t < best)) best = t
  }
  if (best == null) return null
  return { t: best, point: pointAt(ro, rd, best) }
}

function raySphere(ro, rd, c, radius, maxT) {
  const ocx = ro.x - c.x
  const ocy = ro.y - c.y
  const ocz = ro.z - c.z
  const b = ocx * rd.x + ocy * rd.y + ocz * rd.z
  const c2 = ocx * ocx + ocy * ocy + ocz * ocz - radius * radius
  const h = b * b - c2
  if (h < 0) return null
  const t = -b - Math.sqrt(h)
  if (t >= 0 && t <= maxT) return t
  return null
}

function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function stepPixels(match, dt) {
  match.nextPixel -= dt
  if (match.nextPixel <= 0) {
    match.nextPixel = 8
    if (match.pixels.length < 3) spawnPixel(match)
  }
  for (const pix of [...match.pixels]) {
    for (const p of match.players.values()) {
      if (!p.alive || p.phasedLeft > 0) continue
      const d = Math.hypot(p.pos.x - pix.x, p.pos.z - pix.z)
      if (d < 1.25 && Math.abs(p.pos.y - pix.y) < 1.6) {
        grantPixel(match, p, pix.kind)
        emit(match, { type: 'pixel', id: p.id, kind: pix.kind, x: pix.x, y: pix.y, z: pix.z })
        match.pixels = match.pixels.filter((q) => q.id !== pix.id)
        break
      }
    }
  }
}

function seedPixels(match, n) {
  match.pixels = []
  for (let i = 0; i < n; i++) spawnPixel(match)
}

function spawnPixel(match) {
  const used = new Set(match.pixels.map((p) => p.pad))
  const open = PIXEL_PADS.filter((p) => !used.has(p.id))
  if (!open.length) return
  const pad = open[(Math.random() * open.length) | 0]
  const kind = PIXEL_KINDS[(Math.random() * PIXEL_KINDS.length) | 0]
  match.pixels.push({ id: match.pixelSeq++, pad: pad.id, kind, x: pad.x, y: pad.y + 0.55, z: pad.z })
}

function grantPixel(match, p, kind) {
  if (kind === 'swift') p.swift = 8
  else if (kind === 'surge') p.surge = 8
  else if (kind === 'aegis') {
    p.shield = 45
    p.aegisT = 12
    p._shieldFromPixel = true
  } else if (kind === 'mend') {
    p.hp = Math.min(CHARS[p.character].hp, p.hp + 40)
    p.mend = 6
  } else if (kind === 'focus') p.focus = 8
  p.lifePixels = (p.lifePixels || 0) + 1
  if (p.lifePixels >= 3 && !p.courierUsed) {
    p.courierUsed = true
    p.shield = Math.max(p.shield || 0, 50)
    p.aegisT = Math.max(p.aegisT || 0, 12)
    p._shieldFromPixel = true
    emit(match, { type: 'secret', id: p.id, activity: 'courier' })
  }
  if (p.lifePixels >= 3 && !p.pixelPaid) {
    p.pixelPaid = true
    match.score[p.team] += 1
    emit(match, { type: 'task', id: p.id, task: 'pixels' })
  }
}

function stepShields(match, dt) {
  for (const s of match.shields) s.life -= dt
  match.shields = match.shields.filter((s) => s.life > 0)
}

function onPoint(p, pt) {
  if (!p.alive || p.phasedLeft > 0) return false
  const dx = p.pos.x - pt.x
  const dz = p.pos.z - pt.z
  if (dx * dx + dz * dz > pt.r * pt.r) return false
  if (pt.yMin != null && p.pos.y < pt.yMin) return false
  if (Math.abs(p.pos.y - (pt.y || 0)) > (pt.yTol ?? 3)) return false
  return true
}

function stepArmory(match, dt) {
  if (match.mode === 'gungame' || !match.armory) return
  for (const pad of match.armory) {
    if (pad.cool > 0) {
      pad.cool -= dt
      continue
    }
    for (const p of match.players.values()) {
      if (!p.alive || p.phasedLeft > 0) continue
      if (Math.hypot(p.pos.x - pad.x, p.pos.z - pad.z) > 1.15 || Math.abs(p.pos.y - pad.y) > 1.6) continue
      if (pad.gun && p.weaponId !== pad.gun) {
        p.tempId = null
        p.tempLeft = 0
        p.returnGun = null
        equip(p, pad.gun)
        pad.cool = 14
        emit(match, { type: 'arm', id: p.id, gun: pad.gun, x: pad.x, z: pad.z })
      } else if (pad.melee && p.meleeId !== pad.melee) {
        p.meleeId = pad.melee
        pad.cool = 14
        emit(match, { type: 'arm', id: p.id, melee: pad.melee, x: pad.x, z: pad.z })
      }
      break
    }
  }
}

function stepRelic(match, dt) {
  const relic = match.relic
  if (!relic) return
  const spec = MODES.oddball
  const holder = relic.holder ? match.players.get(relic.holder) : null
  if (!holder || !holder.alive || holder.phasedLeft > 0) {
    if (holder) relic.holder = null
    let best = null
    let bestD = 1.2
    for (const p of match.players.values()) {
      if (!p.alive || p.phasedLeft > 0) continue
      const d = Math.hypot(p.pos.x - relic.x, p.pos.z - relic.z)
      if (d < bestD && Math.abs(p.pos.y - (relic.y - 0.4)) < 1.8) {
        bestD = d
        best = p
      }
    }
    if (best) {
      relic.holder = best.id
      emit(match, { type: 'relic', id: best.id, team: best.team })
    }
  }
  const live = relic.holder ? match.players.get(relic.holder) : null
  if (live && live.alive) {
    relic.x = live.pos.x
    relic.y = live.pos.y + 1.35
    relic.z = live.pos.z
    match.score[live.team] += teamRate(match, live.team) * dt
    live.presence += dt
    live.super = Math.min(100, live.super + 4 * dt)
  }
}

function stepDrift(match, dt) {
  const spec = MODES.drift
  const ang = (match.time || 0) * 0.28
  const orbit = 7.4 * MAP_SCALE
  const pt = { x: Math.cos(ang) * orbit, z: Math.sin(ang) * orbit, y: 0, r: 3.25, yTol: 2.4 }
  match.drift = pt
  let a = 0
  let b = 0
  for (const p of match.players.values()) {
    if (!onPoint(p, pt)) continue
    if (p.team === 0) a += 1
    else b += 1
    p.presence += dt
    p.super = Math.min(100, p.super + 3.2 * dt)
  }
  if (a > 0 && b === 0) match.score[0] += teamRate(match, 0) * dt
  else if (b > 0 && a === 0) match.score[1] += teamRate(match, 1) * dt
  match.points.M = {
    id: 'M', owner: -1, cap: a && b ? 0.5 : a || b ? 1 : 0,
    holder: a && b ? 2 : a ? 0 : b ? 1 : -1, contested: !!(a && b),
  }
}

function stepObjectives(match, dt) {
  const spec = MODES[match.mode]
  for (const id of spec.points) {
    const pt = POINTS[id]
    const st = match.points[id]
    let a = 0
    let b = 0
    for (const p of match.players.values()) {
      if (!onPoint(p, pt)) continue
      if (p.team === 0) a++
      else b++
      p.presence += dt
      p.super = Math.min(100, p.super + 3.2 * dt)
    }
    if (match.mode === 'koth') {
      const only = a > 0 && b === 0 ? 0 : b > 0 && a === 0 ? 1 : -1
      st.contested = a > 0 && b > 0
      if (st.contested) {
        /* both teams present: capture and tickets stay put */
      } else if (only === -1) {
        if (st.owner === -1) st.cap = Math.max(0, st.cap - dt / spec.capTime)
      } else if (st.owner === only) {
        st.cap = 1
      } else if (st.owner !== -1 && st.owner !== only) {
        st.cap -= dt / spec.capTime
        if (st.cap <= 0) {
          st.owner = -1
          st.cap = 0
          emit(match, { type: 'hill', holder: -1 })
        }
      } else {
        st.cap += dt / spec.capTime
        if (st.cap >= 1 - 1e-4) {
          st.owner = only
          st.cap = 1
          emit(match, { type: 'hill', holder: only })
        }
      }
      st.holder = st.contested ? 2 : st.owner
      if (!st.contested && st.owner === only && only !== -1) {
        match.score[st.owner] += teamRate(match, st.owner) * dt
      }
    } else {
      const only = a > 0 && b === 0 ? 0 : b > 0 && a === 0 ? 1 : -1
      st.contested = a > 0 && b > 0
      if (st.contested) {
        /* freeze */
      } else if (only === -1) {
        if (st.owner === -1) st.cap = Math.max(0, st.cap - dt / spec.capTime)
      } else if (st.owner === only) {
        st.cap = 1
      } else if (st.owner !== -1 && st.owner !== only) {
        st.cap -= dt / spec.capTime
        if (st.cap <= 0) {
          st.owner = -1
          st.cap = 0
          emit(match, { type: 'point', id, team: -1, prev: only === 0 ? 1 : 0 })
        }
      } else {
        st.cap += dt / spec.capTime
        if (st.cap >= 1) {
          const prev = st.owner
          st.owner = only
          st.cap = 1
          emit(match, { type: 'point', id, team: only, prev })
        }
      }
      if (st.owner === 0 || st.owner === 1) match.score[st.owner] += teamRate(match, st.owner) * dt
    }
  }
}

function stepWin(match) {
  const spec = MODES[match.mode]
  const a = match.score[0]
  const b = match.score[1]
  if (a >= spec.goal || b >= spec.goal) {
    endMatch(match, a === b ? -1 : a > b ? 0 : 1)
    return
  }
  if (match.phase === 'play' && match.timeLeft <= 0) {
    if (Math.abs(a - b) < 0.75) {
      match.phase = 'ot'
      match.overtime = true
      match.timeLeft = 0
      emit(match, { type: 'overtime' })
    } else endMatch(match, a > b ? 0 : 1)
    return
  }
  if (match.phase === 'ot' && Math.abs(a - b) >= 1) endMatch(match, a > b ? 0 : 1)
}

function endMatch(match, winner) {
  match.phase = 'end'
  match.winner = winner
  emit(match, { type: 'end', winner, score: [...match.score] })
}

function emit(match, evt) {
  if (match.silent) return
  match.events.push(evt)
  if (match.events.length > 80) match.events.splice(0, match.events.length - 80)
}

const r3 = (n) => Math.round(n * 1000) / 1000
const r2 = (n) => Math.round(n * 100) / 100

export function snapshot(match, selfId) {
  const players = []
  for (const p of match.players.values()) {
    const c = CHARS[p.character]
    players.push({
      id: p.id,
      name: p.name,
      team: p.team,
      character: p.character,
      bot: p.isBot ? 1 : 0,
      x: r3(p.pos.x), y: r3(p.pos.y), z: r3(p.pos.z),
      vx: r3(p.vel.x), vy: r3(p.vel.y), vz: r3(p.vel.z),
      yaw: r3(p.yaw), pitch: r3(p.pitch),
      hp: Math.round(p.hp),
      maxHp: c.hp,
      shield: Math.round(p.shield),
      alive: p.alive ? 1 : 0,
      mag: p.mag,
      reserve: p.reserve,
      reload: r2(p.reloadLeft),
      abilityCd: r2(p.abilityCd),
      abilityMax: c.abilityCd,
      gadgetCd: r2(p.gadgetCd || 0),
      weapon: p.weaponId,
      melee: p.meleeId,
      tier: p.tier || 0,
      marked: p.marked > 0 ? 1 : 0,
      super: r2(p.super),
      superLeft: r2(p.superLeft),
      sliding: p.sliding ? 1 : 0,
      crouch: p.crouch ? 1 : 0,
      phased: r2(p.phasedLeft),
      invuln: r2(p.invuln),
      grapple: p.grapple ? { x: r3(p.grapple.x), y: r3(p.grapple.y), z: r3(p.grapple.z), kind: p.grapple.kind } : null,
      buffs: buffsOf(p),
      kills: p.kills,
      deaths: p.deaths,
      damage: Math.round(p.damage),
      presence: r2(p.presence),
      respawn: r2(Math.max(0, p.respawnLeft)),
      seq: p.lastSeq | 0,
      shot: p.shotIndex | 0,
      fireCd: r2(p.fireCd),
      pulled: r2(p.pulled),
      puller: p.pullerId,
      pullX: r3(p.pullX), pullY: r3(p.pullY), pullZ: r3(p.pullZ),
      aiming: p.aiming ? 1 : 0,
      onGround: p.onGround ? 1 : 0,
      btn: p.prevBtn,
      hunted: match.mode === 'hunt' && match.hunt === p.id ? 1 : 0,
      goals: {
        hs: p.lifeHs || 0,
        kills: p.kills || 0,
        deaths: p.deaths || 0,
        lifeKills: p.lifeKills || 0,
        melee: p.lifeMelees || 0,
        pixels: p.lifePixels || 0,
        obj: r2(p.lifeObj || 0),
        kept: p.kept || '',
        temp: p.tempId || '',
        tempLeft: r2(p.tempLeft || 0),
        glass: p.stays?.glassbow ? 1 : 0,
        whisper: p.stays?.whisper ? 1 : 0,
        riot: p.stays?.riot ? 1 : 0,
        blood: match.firstBlood ? 1 : 0,
        hill: r2(p.hillHold || 0),
        hillDone: p.hillPaid ? 1 : 0,
        denies: p.denies || 0,
        denyDone: p.denyPaid ? 1 : 0,
        duels: p.duels || 0,
        pixelDone: p.pixelPaid ? 1 : 0,
        flick: p.tempId === 'pistol' ? 1 : 0,
      },
    })
  }
  const events = match.events.splice(0, match.events.length)
  const spec = MODES[match.mode]
  return {
    t: 'state',
    mode: match.mode,
    phase: match.phase,
    time: r2(match.time),
    timeLeft: Math.max(0, r2(match.timeLeft)),
    countdown: r2(Math.max(0, match.countdownLeft)),
    score: [r2(match.score[0]), r2(match.score[1])],
    goal: spec.goal,
    overtime: match.overtime ? 1 : 0,
    winner: match.winner,
    selfId,
    points: spec.points.map((id) => {
      const s = match.points[id]
      return { id, owner: s.owner, cap: r2(s.cap), holder: s.holder, contested: s.contested ? 1 : 0 }
    }),
    pixels: match.pixels.map((p) => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, z: p.z })),
    armory: (match.armory || []).filter((pad) => pad.cool <= 0).map((pad) => ({ id: pad.id, x: pad.x, y: pad.y, z: pad.z, gun: pad.gun || null, melee: pad.melee || null })),
    relic: match.mode === 'oddball' && match.relic ? { x: r3(match.relic.x), y: r3(match.relic.y), z: r3(match.relic.z), holder: match.relic.holder } : null,
    drift: match.mode === 'drift' && match.drift ? { x: r2(match.drift.x), z: r2(match.drift.z), r: match.drift.r } : null,
    tags: (match.tags || []).map((t) => ({ id: t.id, team: t.team, x: r2(t.x), y: r2(t.y), z: r2(t.z) })),
    hunt: match.hunt || null,
    shields: match.shields.map((s) => ({
      id: s.id,
      team: s.team,
      yaw: r2(s.yaw),
      life: r2(s.life),
      minX: r2(s.box.minX), maxX: r2(s.box.maxX),
      minY: r2(s.box.minY), maxY: r2(s.box.maxY),
      minZ: r2(s.box.minZ), maxZ: r2(s.box.maxZ),
    })),
    players,
    events,
  }
}

function buffsOf(p) {
  const b = []
  if (p.swift > 0) b.push('swift')
  if (p.surge > 0) b.push('surge')
  if (p.aegisT > 0) b.push('aegis')
  if (p.mend > 0) b.push('mend')
  if (p.focus > 0) b.push('focus')
  if (p.brace > 0) b.push('brace')
  return b
}

export function graph() {
  const g = new Map()
  for (const w of WAYPOINTS) g.set(w.id, [])
  for (const [a, b] of LINKS) {
    g.get(a).push(b)
    g.get(b).push(a)
  }
  return g
}

export const NAV = {
  waypoints: WAYPOINTS,
  graph: graph(),
}

export function nearestNode(x, z) {
  let best = WAYPOINTS[0]
  let bestD = Infinity
  for (const w of WAYPOINTS) {
    const d = (w.x - x) ** 2 + (w.z - z) ** 2
    if (d < bestD) {
      bestD = d
      best = w
    }
  }
  return best
}

export function shortestPath(fromId, toId) {
  if (fromId === toId) return [fromId]
  const g = NAV.graph
  const q = [fromId]
  const prev = new Map([[fromId, null]])
  while (q.length) {
    const cur = q.shift()
    for (const n of g.get(cur) || []) {
      if (prev.has(n)) continue
      prev.set(n, cur)
      if (n === toId) {
        const path = [n]
        let p = cur
        while (p) {
          path.push(p)
          p = prev.get(p)
        }
        path.reverse()
        return path
      }
      q.push(n)
    }
  }
  return [fromId]
}

export function losClear(match, ax, ay, az, bx, by, bz, ignoreId) {
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const dist = len3(dx, dy, dz)
  if (dist < 0.05) return true
  const dir = { x: dx / dist, y: dy / dist, z: dz / dist }
  const hit = raycastScene({ x: ax, y: ay, z: az }, dir, dist, match, ignoreId, { players: false, shields: false })
  return !hit || hit.t > dist - 0.35
}
