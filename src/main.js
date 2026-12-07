import { BOXES, CHAR_ORDER, CHARS, MELEES, MODES, WEAPONS } from './shared/defs.js'
import { createMatch, predictStep, pushInput, snapshot, spawnFighter, startCountdown, stepMatch } from './shared/sim.js'
import { thinkBot } from './shared/bots.js'
import { createView } from './render.js'
import { createAudio } from './audio.js'
import { bindHud } from './hud.js'

const params = new URLSearchParams(location.search)
const debug = params.has('debug')
const canvas = document.getElementById('view')
const view = createView(canvas)
const audio = createAudio()
const hud = bindHud()

const nameInput = document.getElementById('name')
const codeInput = document.getElementById('code')
const menu = document.getElementById('menu')
const lobby = document.getElementById('lobby')
const hudEl = document.getElementById('hud')
const gate = document.getElementById('gate')
const pauseEl = document.getElementById('pause')
const errorEl = document.getElementById('menu-error')

let mode = localStorage.getItem('ug-mode') || 'koth'
let character = localStorage.getItem('ug-char') || 'vesper'
if (!Object.hasOwn(CHARS, character)) character = 'vesper'
if (!Object.hasOwn(MODES, mode)) mode = 'koth'
nameInput.value = localStorage.getItem('ug-name') || 'Runner'
if (params.get('room')) codeInput.value = params.get('room').toUpperCase()

let sens = Number(localStorage.getItem('ug-sens')) || 0.00215
const sensInput = document.getElementById('sens')
sensInput.value = String(sens)
document.getElementById('mute').textContent = audio.muted ? 'Unmute' : 'Mute'

const keys = {}
const buttons = { fire: false, aim: false }
const look = { yaw: 0, pitch: 0 }
let engaged = false
let paused = false
let playing = false
let wantMatch = false
let roomCode = null
let resumes = 0
let seekMatchAt = 0
let localMatch = null
const BOT_NAMES = ['Moth', 'Pike', 'Quarry', 'Flick', 'Harrow', 'Lattice']
let snap = null
let selfId = null
let predicted = null
let pending = []
let seq = 0
let ws = null
let outbox = null
let ping = 0
let hurt = 0
let introUntil = 0
let visualEvents = []
const ghost = {
  phase: 'play',
  time: 0,
  mode: 'koth',
  players: new Map(),
  shields: [],
  boxes: BOXES,
  events: [],
  authoritative: false,
  silent: true,
  points: {},
  score: [0, 0],
}

function showError(text) {
  errorEl.textContent = text || ''
  document.getElementById('deploy').disabled = false
  document.getElementById('host').disabled = false
}

function buildModes() {
  const root = document.getElementById('modes')
  root.innerHTML = ''
  for (const id of ['tags', 'hunt', 'koth', 'dom', 'tdm', 'oddball', 'gungame', 'drift']) {
    const spec = MODES[id]
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = id === mode ? 'on' : ''
    btn.innerHTML = `<strong>${spec.short}</strong><span>${spec.name}</span>`
    btn.addEventListener('click', () => {
      mode = id
      localStorage.setItem('ug-mode', id)
      buildModes()
      audio.ui()
    })
    root.appendChild(btn)
  }
}

function buildRoster() {
  const root = document.getElementById('roster')
  root.innerHTML = ''
  for (const id of CHAR_ORDER) {
    const spec = CHARS[id]
    const weapon = WEAPONS[spec.weapon]
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `card ${id === character ? 'on' : ''}`
    btn.innerHTML = `<span class="role">${spec.role}</span><strong>${spec.name}</strong>${id === character ? `<p class="kit"><b>${spec.ability}</b> · ${weapon.name}</p>` : ''}`
    btn.addEventListener('click', () => {
      character = id
      localStorage.setItem('ug-char', id)
      buildRoster()
      audio.ui()
    })
    root.appendChild(btn)
  }
}

buildModes()
buildRoster()
connect()

function connect() {
  if (ws && (ws.readyState === 0 || ws.readyState === 1)) return
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  ws = new WebSocket(`${proto}://${location.host}/api/ws`)
  ws.addEventListener('open', () => {
    audio.unlock()
    const msg = outbox || (wantMatch && !playing ? ticket() : null)
    if (msg) {
      ws.send(JSON.stringify(msg))
      outbox = null
    }
  })
  ws.addEventListener('message', (ev) => {
    let msg
    try { msg = JSON.parse(ev.data) } catch { return }
    if (msg.t === 'state') onState(msg)
    else if (msg.t === 'lobby') onLobby(msg)
    else if (msg.t === 'error') {
      if (wantMatch && roomCode && /room/i.test(msg.message || '')) {
        roomCode = null
        send({ t: 'create', quick: true, name: nameInput.value, character, mode })
        return
      }
      showError(msg.message)
      if (!wantMatch) restoreMenu()
    } else if (msg.t === 'pong' && msg.at) ping = performance.now() - msg.at
  })
  ws.addEventListener('close', () => {
    if (localMatch) return
    if (wantMatch) {
      if (playing) hud.announce('Link lost')
      setTimeout(resumeMatch, 150)
      return
    }
    if (menu.hidden) restoreMenu()
  })
}

function ticket() {
  return roomCode
    ? { t: 'join', code: roomCode, name: nameInput.value, character }
    : { t: 'create', quick: true, name: nameInput.value, character, mode }
}

function resumeMatch() {
  if (localMatch || !wantMatch) return
  if (ws && ws.readyState === 1) {
    if (!playing) ws.send(JSON.stringify(ticket()))
    return
  }
  if (ws && ws.readyState === 0) return
  resumes += 1
  outbox = ticket()
  setTimeout(connect, Math.min(1000, 150 * resumes))
}

function restoreMenu() {
  if (localMatch || wantMatch) return
  engaged = false
  menu.hidden = false
  hudEl.hidden = true
  gate.hidden = true
  document.getElementById('deploy').disabled = false
  document.getElementById('host').disabled = false
}

function send(msg) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(msg))
    return
  }
  if (msg.t === 'input' || msg.t === 'ping' || msg.t === 'pause') {
    if (wantMatch) resumeMatch()
    return
  }
  outbox = msg
  connect()
}

function armQuickMatch() {
  const match = createMatch(mode)
  match.think = thinkBot
  const me = spawnFighter(match, {
    id: 'you',
    name: nameInput.value.trim() || 'Runner',
    team: 0,
    character,
    isBot: false,
  })
  let n = 0
  for (const team of [0, 1]) {
    while ([...match.players.values()].filter((p) => p.team === team).length < 2) {
      const taken = new Set([...match.players.values()].map((p) => p.character))
      const pick = CHAR_ORDER.find((id) => !taken.has(id)) || 'gaff'
      spawnFighter(match, {
        id: `b${n}`,
        name: BOT_NAMES[n % BOT_NAMES.length],
        team,
        character: pick,
        isBot: true,
      })
      n += 1
    }
  }
  startCountdown(match, 3.2)
  const spawned = match.players.get(me.id)
  localMatch = match
  selfId = spawned.id
  predicted = spawned
  look.yaw = spawned.yaw
  look.pitch = spawned.pitch
  snap = snapshot(match, selfId)
  playing = true
  introUntil = performance.now() + 6500
  resumes = 0
}

function deploy(quick) {
  showError('')
  localStorage.setItem('ug-name', nameInput.value.trim() || 'Runner')
  document.getElementById('deploy').disabled = true
  if (quick) {
    wantMatch = true
    seekMatchAt = performance.now()
    armQuickMatch()
    return
  }
  wantMatch = false
  localMatch = null
  send({
    t: 'create',
    quick: false,
    name: nameInput.value,
    character,
    mode,
  })
}

document.getElementById('deploy').addEventListener('click', () => {
  audio.ui()
  engaged = true
  gate.hidden = true
  menu.hidden = true
  hudEl.hidden = false
  askLock()
  deploy(true)
})
document.getElementById('host').addEventListener('click', () => { audio.ui(); deploy(false) })
document.getElementById('join').addEventListener('submit', (e) => {
  e.preventDefault()
  audio.ui()
  send({
    t: 'join',
    code: codeInput.value,
    name: nameInput.value,
    character,
  })
})

function onLobby(msg) {
  selfId = msg.selfId
  lobby.hidden = false
  menu.hidden = true
  document.getElementById('lobby-code').textContent = msg.code
  document.getElementById('lobby-list').innerHTML = msg.players.map((p) => {
    const spec = CHARS[p.character]
    return `<li><span>${p.name}</span><span>${spec.name} · ${p.team === 0 ? 'West' : 'East'}</span></li>`
  }).join('')
  const host = msg.hostId === msg.selfId
  document.getElementById('lobby-start').hidden = !host
  document.getElementById('deploy').disabled = false
  document.getElementById('host').disabled = false
}

document.getElementById('lobby-start').addEventListener('click', () => send({ t: 'start' }))
document.getElementById('lobby-leave').addEventListener('click', () => {
  send({ t: 'leave' })
  lobby.hidden = true
  menu.hidden = false
})

function copyFromSnap(p, s) {
  p.pos.x = s.x
  p.pos.y = s.y
  p.pos.z = s.z
  p.vel.x = s.vx
  p.vel.y = s.vy
  p.vel.z = s.vz
  p.hp = s.hp
  p.shield = s.shield
  p.alive = !!s.alive
  p.onGround = !!s.onGround
  p.sliding = !!s.sliding
  p.slideLeft = s.sliding ? 0.4 : 0
  p.crouch = !!s.crouch
  p.mag = s.mag
  p.reserve = s.reserve
  p.reloadLeft = s.reload || 0
  p.abilityCd = s.abilityCd || 0
  p.gadgetCd = s.gadgetCd || 0
  p.weaponId = s.weapon || p.weaponId
  p.meleeId = s.melee || p.meleeId
  p.tier = s.tier || 0
  p.marked = s.marked ? 2 : 0
  p.brace = s.buffs?.includes('brace') ? 1 : 0
  p.focus = s.buffs?.includes('focus') ? 2 : 0
  p.burstLeft = 0
  p.super = s.super || 0
  p.superLeft = s.superLeft || 0
  p.phasedLeft = s.phased || 0
  p.invuln = s.invuln || 0
  p.fireCd = s.fireCd || 0
  p.shotIndex = s.shot || 0
  p.grapple = s.grapple ? { ...s.grapple, time: 0.45, rift: false, didDamage: true } : null
  p.pulled = s.pulled || 0
  p.pullerId = s.puller || null
  p.pullX = s.pullX || 0
  p.pullY = s.pullY || 0
  p.pullZ = s.pullZ || 0
  p.swift = s.buffs?.includes('swift') ? 2 : 0
  p.surge = s.buffs?.includes('surge') ? 2 : 0
  p.mend = s.buffs?.includes('mend') ? 1 : 0
  p.aegisT = s.buffs?.includes('aegis') ? 2 : 0
  p._shieldFromPixel = !!s.buffs?.includes('aegis')
  p.kills = s.kills
  p.deaths = s.deaths
  p.damage = s.damage
  p.presence = s.presence
  p.respawnLeft = s.respawn || 0
  p.character = s.character
  p.team = s.team
  p.name = s.name
  p.prevBtn = { jump: false, slide: false, fire: false, aim: false, reload: false, ability: false, gadget: false, melee: false, super: false, ...(s.btn || {}) }
}

function bootPredicted(me, mode) {
  const temp = createMatch(mode || 'koth')
  return spawnFighter(temp, { id: me.id, name: me.name, team: me.team, character: me.character })
}

function syncGhost(msg, me) {
  ghost.phase = msg.phase
  ghost.time = msg.time
  ghost.mode = msg.mode
  ghost.shields = (msg.shields || []).map((s) => ({
    id: s.id,
    ownerId: me.id,
    team: s.team,
    life: s.life,
    box: s,
  }))
  ghost.players = new Map()
  for (const p of msg.players) {
    if (p.id === me.id) ghost.players.set(p.id, predicted)
    else {
      ghost.players.set(p.id, {
        id: p.id,
        team: p.team,
        alive: !!p.alive,
        pos: { x: p.x, y: p.y, z: p.z },
        crouch: !!p.crouch,
        sliding: !!p.sliding,
        phasedLeft: p.phased || 0,
        invuln: p.invuln || 0,
        character: p.character,
      })
    }
  }
}

function reconcile(msg) {
  const me = msg.players.find((p) => p.id === msg.selfId)
  if (!me) return
  if (!predicted || predicted.id !== me.id || predicted.character !== me.character) {
    predicted = bootPredicted(me, msg.mode)
    look.yaw = me.yaw
    look.pitch = me.pitch
    pending = []
  }
  const rest = pending.filter((input) => input.seq > (me.seq || 0))
  pending = rest
  copyFromSnap(predicted, me)
  syncGhost(msg, me)
  if (predicted.alive && msg.phase !== 'end') {
    for (const input of rest) predictStep(ghost, predicted, input, 1 / 60)
  }
}

function onState(msg) {
  if (localMatch) return
  if (msg.t !== 'state' && !msg.players) return
  const previousId = selfId
  selfId = msg.selfId
  if (previousId && previousId !== selfId) {
    predicted = null
    pending = []
    if (!wantMatch) engaged = false
  }
  resumes = 0
  if (msg.code) roomCode = msg.code
  try {
    reconcile(msg)
  } catch (err) {
    console.error(err)
  }
  const events = msg.events || []
  snap = msg
  playing = true
  menu.hidden = true
  lobby.hidden = true
  hudEl.hidden = false
  gate.hidden = engaged || msg.phase === 'end'
  if (msg.phase === 'play' && introUntil === 0) {
    const me = msg.players.find((p) => p.id === selfId)
    if (me && CHARS[me.character]) introUntil = performance.now() + 6500
  }
  visualEvents.push(...events)
  handleEvents(events)
}

function handleEvents(events) {
  const me = snap?.players?.find((p) => p.id === selfId)
  for (const e of events) {
    if (e.type === 'shot') {
      const shooter = snap.players.find((p) => p.id === e.id)
      if (e.id !== selfId) {
        const gun = WEAPONS[shooter?.weapon] || WEAPONS[CHARS[shooter?.character || 'vesper'].weapon]
        audio.shot(gun.audio || gun.id)
      }
    } else if (e.type === 'hit') {
      if (e.attacker === selfId) {
        audio.hit(e.head)
        hud.hitMarker(e.head)
      }
      if (e.victim === selfId) {
        audio.hurt()
        hurt = 1
        const dx = (e.ax ?? 0) - (predicted?.pos.x ?? 0)
        const dz = (e.az ?? 0) - (predicted?.pos.z ?? 0)
        const incoming = Math.atan2(-dx, -dz)
        let rel = incoming - look.yaw
        while (rel > Math.PI) rel -= Math.PI * 2
        while (rel < -Math.PI) rel += Math.PI * 2
        hud.hurtFrom(rel)
      }
    } else if (e.type === 'kill') {
      const a = snap.players.find((p) => p.id === e.attacker)
      const v = snap.players.find((p) => p.id === e.victim)
      if (a && v) {
        const weapon = (WEAPONS[a.weapon] || WEAPONS[CHARS[a.character].weapon]).name
        hud.pushFeed(`${a.name} · ${weapon} · ${v.name}`)
      }
      if (e.attacker === selfId || e.victim === selfId) audio.kill()
    } else if (e.type === 'arm' && e.id === selfId) {
      const label = e.gun ? WEAPONS[e.gun]?.name : e.melee
      hud.announce(label || 'Gear')
      audio.pickup()
    } else if (e.type === 'gunup' && e.id === selfId) {
      hud.announce(e.tier >= 12 ? 'Ladder clear' : (WEAPONS[e.gun]?.name || 'Next gun'))
      audio.pickup()
    } else if (e.type === 'relic') {
      hud.announce(e.team === me?.team ? 'Relic is yours' : 'Relic taken')
      audio.announce()
    } else if (e.type === 'pixel') {
      if (e.id === selfId) audio.pickup()
      const who = snap.players.find((p) => p.id === e.id)
      if (who) hud.pushFeed(`${who.name} took ${e.kind}`)
    } else if (e.type === 'ability' && e.id === selfId && e.ability !== 'whiff') audio.ability()
    else if (e.type === 'super' && e.id === selfId) audio.super()
    else if (e.type === 'melee' && e.id === selfId) audio.melee()
    else if (e.type === 'dry' && e.id === selfId) audio.dry()
    else if (e.type === 'point') {
      const mine = me?.team
      hud.announce(e.team === -1 ? `${e.id} open` : e.team === mine ? `${e.id} secured` : `${e.id} lost`)
      audio.announce()
    } else if (e.type === 'hill') {
      if (e.holder === me?.team) hud.announce('Hill secured')
      else if (e.holder === (me?.team ^ 1)) hud.announce('Hill lost')
      else if (e.holder < 0) hud.announce('Hill open')
    } else if (e.type === 'fight') {
      hud.announce('Fight')
      audio.announce()
    } else if (e.type === 'overtime') {
      hud.announce('Overtime')
      audio.announce()
    } else if (e.type === 'secret' && e.id === selfId) {
      const gun = e.gun ? WEAPONS[e.gun]?.name : ''
      const act = e.activity === 'courier' ? 'Courier shield' : e.activity === 'blackout' ? 'Blackout' : e.activity === 'relay' ? 'Relay' : ''
      hud.announce(e.break ? 'Weapon broke' : gun ? (e.stay ? `${gun} stays` : gun) : act)
    } else if (e.type === 'tag' && e.id === selfId) {
      hud.announce(e.confirm ? 'Tag confirmed' : 'Tag denied')
    } else if (e.type === 'hunt') {
      hud.announce('Mark moved')
    } else if (e.type === 'end') {
      hud.announce(e.winner === me?.team ? 'Victory' : e.winner === -1 ? 'Draw' : 'Defeat')
    }
  }
}

const kick = { pitch: 0, yaw: 0, recover: 8 }

function settleKick(dt) {
  if (!kick.pitch && !kick.yaw) return
  const k = 1 - Math.exp(-kick.recover * dt)
  kick.pitch -= kick.pitch * k
  kick.yaw -= kick.yaw * k
  if (Math.abs(kick.pitch) < 0.0004) kick.pitch = 0
  if (Math.abs(kick.yaw) < 0.0004) kick.yaw = 0
}

function addKick(weapon, aim) {
  const p = weapon.recoil * (aim ? 0.008 : 0.014)
  const y = (Math.random() * 2 - 1) * weapon.recoilYaw * 0.03
  kick.pitch = Math.min(0.05, kick.pitch + p)
  kick.yaw = Math.max(-0.03, Math.min(0.03, kick.yaw + y))
  kick.recover = weapon.recover || 8
}

function sampleInput() {
  const control = engaged && !paused
  const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)
  const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)
  return {
    seq: 0,
    forward: control ? forward : 0,
    strafe: control ? strafe : 0,
    jump: !!(control && keys.Space),
    slide: !!(control && (keys.ShiftLeft || keys.ShiftRight)),
    fire: !!(control && buttons.fire),
    aim: !!(control && buttons.aim),
    reload: !!(control && keys.KeyR),
    ability: !!(control && keys.KeyF),
    gadget: !!(control && keys.KeyC),
    melee: !!(control && keys.KeyV),
    super: !!(control && keys.KeyQ),
    yaw: look.yaw,
    pitch: look.pitch,
  }
}

function simTick() {
  if (!playing || !snap || !predicted || paused || document.hidden) return
  if (snap.phase === 'end' || snap.phase === 'lobby') return
  settleKick(1 / 60)
  if (localMatch) {
    const me = localMatch.players.get(selfId)
    if (!me) return
    const input = sampleInput()
    input.seq = ++seq
    pushInput(me, input)
    stepMatch(localMatch, 1 / 60)
    const shot = snapshot(localMatch, selfId)
    snap = shot
    predicted = localMatch.players.get(selfId)
    if (shot.events && shot.events.length) {
      visualEvents.push(...shot.events)
      handleEvents(shot.events)
    }
    if (predicted && predicted.justShot) {
      const spec = CHARS[predicted.character]
      view.localFire(predicted.justShot, spec.color)
      const weapon = WEAPONS[predicted.weaponId] || WEAPONS[spec.weapon]
      audio.shot(weapon.audio || weapon.id)
      addKick(weapon, input.aim)
    }
    return
  }
  const input = sampleInput()
  input.seq = ++seq
  pending.push(input)
  if (pending.length > 40) pending.shift()
  send({ t: 'input', ...input })
  if (!predicted.alive) return
  syncGhost(snap, snap.players.find((p) => p.id === selfId) || predicted)
  ghost.players.set(predicted.id, predicted)
  predictStep(ghost, predicted, input, 1 / 60)
  if (predicted.justShot) {
    const spec = CHARS[predicted.character]
    view.localFire(predicted.justShot, spec.color)
    const weapon = WEAPONS[predicted.weaponId] || WEAPONS[spec.weapon]
    audio.shot(weapon.audio || weapon.id)
    addKick(weapon, input.aim)
  }
}

window.addEventListener('keydown', (e) => {
  keys[e.code] = true
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
  if (e.code === 'Tab') hud.board(snap, currentMe(), true)
  if (e.code === 'KeyM') document.getElementById('mute').textContent = audio.toggle() ? 'Unmute' : 'Mute'
  if (e.code === 'Escape' && playing) {
    paused = true
    pauseEl.hidden = false
    gate.hidden = true
    send({ t: 'pause', paused: true })
    document.exitPointerLock?.()
  }
  if (e.code === 'ArrowLeft') look.yaw += 0.06
  if (e.code === 'ArrowRight') look.yaw -= 0.06
  if (e.code === 'ArrowUp') look.pitch = Math.min(1.2, look.pitch + 0.04)
  if (e.code === 'ArrowDown') look.pitch = Math.max(-1.2, look.pitch - 0.04)
})
window.addEventListener('keyup', (e) => {
  keys[e.code] = false
  if (e.code === 'Tab') hud.board(snap, currentMe(), false)
})
let swallowLook = 0

function askLock() {
  if (document.pointerLockElement === canvas) return
  if (typeof canvas.requestPointerLock !== 'function') {
    if (playing && !paused) gate.hidden = false
    return
  }
  swallowLook = 2
  const lock = canvas.requestPointerLock()
  if (lock && typeof lock.catch === 'function') {
    lock.catch(() => {
      swallowLook = 0
      if (playing && !paused && document.pointerLockElement !== canvas) gate.hidden = false
    })
  }
}

function showAimGate() {
  const title = gate.querySelector('h2')
  if (title) title.textContent = 'Click to aim'
  gate.hidden = false
}

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    swallowLook = 2
    return
  }
  if (playing && !paused && snap && snap.phase !== 'end' && snap.phase !== 'lobby') showAimGate()
})

canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerdown', (e) => {
  if (!playing || paused) return
  if (canvas.setPointerCapture) {
    try { canvas.setPointerCapture(e.pointerId) } catch { /* the lock owns the pointer */ }
  }
  engage()
  if (e.button === 0) buttons.fire = true
  if (e.button === 2) buttons.aim = true
})
function releasePointer(e) {
  if (e.button === 0 && (e.buttons & 1)) return
  if (e.button === 2 && (e.buttons & 2)) return
  if (e.button === 0) buttons.fire = false
  if (e.button === 2) buttons.aim = false
}
canvas.addEventListener('pointerup', releasePointer)
canvas.addEventListener('pointercancel', releasePointer)
canvas.addEventListener('mousemove', (e) => {
  if (!playing || paused) return
  const locked = document.pointerLockElement === canvas
  if (!locked && !debug) return
  if (swallowLook > 0) {
    if (e.movementX || e.movementY) swallowLook -= 1
    return
  }
  look.yaw -= e.movementX * sens
  look.pitch -= e.movementY * sens
  look.pitch = Math.max(-1.35, Math.min(1.35, look.pitch))
})
canvas.addEventListener('click', () => {
  if (playing && !paused) engage()
})
gate.addEventListener('click', () => {
  if (playing && !paused) engage()
})

function engage() {
  if (!playing || paused) return
  engaged = true
  gate.hidden = true
  audio.unlock()
  askLock()
}

document.getElementById('resume').addEventListener('click', () => {
  paused = false
  pauseEl.hidden = true
  send({ t: 'pause', paused: false })
  engage()
})
document.getElementById('quit').addEventListener('click', leaveMatch)
document.getElementById('end-leave').addEventListener('click', leaveMatch)
document.getElementById('rematch').addEventListener('click', () => {
  if (localMatch) {
    pauseEl.hidden = true
    engaged = true
    gate.hidden = true
    armQuickMatch()
    return
  }
  send({ t: 'rematch' })
  pauseEl.hidden = true
  engaged = false
  gate.hidden = false
})
document.getElementById('mute').addEventListener('click', () => {
  document.getElementById('mute').textContent = audio.toggle() ? 'Unmute' : 'Mute'
})
sensInput.addEventListener('input', () => {
  sens = Number(sensInput.value)
  localStorage.setItem('ug-sens', String(sens))
})

function leaveMatch() {
  localMatch = null
  wantMatch = false
  roomCode = null
  send({ t: 'leave' })
  playing = false
  engaged = false
  paused = false
  snap = null
  predicted = null
  pending = []
  selfId = null
  hudEl.hidden = true
  pauseEl.hidden = true
  lobby.hidden = true
  menu.hidden = false
  document.exitPointerLock?.()
  document.getElementById('deploy').disabled = false
  document.getElementById('host').disabled = false
}

function currentMe() {
  if (!snap) return null
  return snap.players.find((p) => p.id === selfId) || null
}

function displayMe() {
  const server = currentMe()
  if (!server) return null
  if (!predicted) return server
  return {
    ...server,
    hp: server.hp,
    shield: server.shield,
    alive: server.alive,
    mag: predicted.mag,
    reserve: predicted.reserve,
    abilityCd: predicted.abilityCd,
    super: Math.max(server.super, predicted.super),
    superLeft: server.superLeft,
    buffs: server.buffs,
    character: server.character,
    team: server.team,
    reload: predicted.reloadLeft,
  }
}

let last = performance.now()
let acc = 0
let pingAt = 0
document.addEventListener('visibilitychange', () => {
  last = performance.now()
  acc = 0
})
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (playing && snap && snap.phase !== 'end' && snap.phase !== 'lobby') {
    acc += dt
    while (acc >= 1 / 60) {
      simTick()
      acc -= 1 / 60
    }
  }
  hurt = Math.max(0, hurt - dt * 1.4)
  const me = displayMe()
  const spec = me && CHARS[me.character]
  const speed = predicted ? Math.hypot(predicted.vel.x, predicted.vel.z) : 0
  view.update({
    dt,
    now,
    snap: playing ? snap : null,
    selfId,
    predicted: engaged ? predicted : null,
    look,
    recoil: { pitch: kick.pitch, yaw: kick.yaw },
    engaged,
    menuCharacter: character,
    events: visualEvents,
  })
  visualEvents = []
  if (playing && me) {
    const intro = spec && performance.now() < introUntil
      ? `${spec.name} · ${spec.role}. ${spec.ability} is ${spec.abilityKey === 'blink' ? 'a short blink' : spec.abilityKey === 'grapple' ? 'a hook' : spec.ability}. ${spec.passive} is always on.`
      : ''
    hud.update(snap, { ...me, abilityCd: me.abilityCd, mag: me.mag }, {
      predicted,
      wide: speed > 6 || buttons.fire,
      hurt,
      reloading: (predicted?.reloadLeft || 0) > 0,
      weaponName: (WEAPONS[me.weapon] || (spec && WEAPONS[spec.weapon]))?.name || '',
      meleeName: MELEES[me.melee]?.name || spec?.melee?.name || 'Melee',
      gadgetName: spec?.gadget || 'Gadget',
      intro: me.alive ? intro : `Respawn ${Math.ceil(currentMe()?.respawn || 0)}`,
    })
    hud.endScreen(snap, me)
    if (!me.alive) gate.hidden = true
  }
  if (now > pingAt && ws && ws.readyState === 1) {
    pingAt = now + 1000
    send({ t: 'ping', at: now })
    if (wantMatch && !playing && performance.now() - seekMatchAt > 1500) send(ticket())
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if (debug) {
  window.__UG = {
    engage() { playing && engage() },
    look(dx, dy) {
      look.yaw -= dx
      look.pitch = Math.max(-1.2, Math.min(1.2, look.pitch - dy))
    },
    setKey(code, down) { keys[code] = down },
    fire(v) { buttons.fire = !!v },
    aim(v) { buttons.aim = !!v },
    state() {
      return {
        snap,
        selfId,
        room: snap?.code,
        predicted: predicted && { x: predicted.pos.x, y: predicted.pos.y, z: predicted.pos.z, hp: predicted.hp, alive: predicted.alive, character: predicted.character, yaw: look.yaw, pitch: look.pitch },
        me: currentMe(),
        ping,
      }
    },
    stand(x, z, yaw) {
      if (!localMatch || !predicted) return
      predicted.pos.x = x
      predicted.pos.z = z
      predicted.vel.x = 0
      predicted.vel.y = 0
      predicted.vel.z = 0
      if (typeof yaw === 'number') look.yaw = yaw
      snap = snapshot(localMatch, selfId)
    },
    stillTarget(x, z, yaw) {
      if (!localMatch) return null
      const bot = [...localMatch.players.values()].find((p) => p.team !== predicted.team && p.alive)
      if (!bot) return null
      bot.pos.x = x
      bot.pos.z = z
      bot.pos.y = 0
      bot.vel = { x: 0, y: 0, z: 0 }
      if (typeof yaw === 'number') bot.yaw = yaw
      bot.invuln = 0
      bot.isBot = false
      snap = snapshot(localMatch, selfId)
      return { name: bot.name, hp: bot.hp }
    },
    pump(steps) {
      if (!localMatch) return null
      const n = Math.max(0, Math.min(600, steps | 0))
      for (let i = 0; i < n; i++) {
        const me = localMatch.players.get(selfId)
        if (!me) break
        const input = sampleInput()
        input.seq = ++seq
        pushInput(me, input)
        stepMatch(localMatch, 1 / 60)
      }
      snap = snapshot(localMatch, selfId)
      predicted = localMatch.players.get(selfId)
      return snap.phase
    },
  }
}
