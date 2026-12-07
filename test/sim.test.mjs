import test from 'node:test'
import assert from 'node:assert/strict'
import { CHAR_ORDER, CHARS, DT, LINKS, POINTS, SPAWNS, WAYPOINTS, WEAPONS } from '../src/shared/defs.js'
import { thinkBot } from '../src/shared/bots.js'
import {
  createMatch, difficulty, lookDir, overlapsMap, shortestPath, spawnFighter, stepMatch, yawTo,
} from '../src/shared/sim.js'

function play(mode = 'koth') {
  const match = createMatch(mode)
  match.phase = 'play'
  match.timeLeft = 180
  match.think = thinkBot
  return match
}

function hold(player, partial, frames) {
  const match = player._match
  for (let i = 0; i < frames; i++) {
    const input = {
      seq: i + 1,
      forward: 0,
      strafe: 0,
      jump: false,
      slide: false,
      fire: false,
      aim: false,
      reload: false,
      ability: false,
      melee: false,
      super: false,
      yaw: player.yaw,
      pitch: player.pitch,
      ...partial,
    }
    player.inbox = [input]
    player.prevBtn = player.prevBtn || { jump: false, slide: false, fire: false, aim: false, reload: false, ability: false, melee: false, super: false }
    stepMatch(match, DT)
  }
}

test('waypoints sit in open space and the graph connects both bases to the hill', () => {
  const ids = new Set(WAYPOINTS.map((w) => w.id))
  for (const [a, b] of LINKS) {
    assert.ok(ids.has(a) && ids.has(b), `${a}-${b}`)
  }
  for (const w of WAYPOINTS) {
    assert.equal(overlapsMap(w.x, w.y, w.z), false, w.id)
  }
  for (const team of SPAWNS) {
    for (const s of team) assert.equal(overlapsMap(s.x, s.y, s.z), false, `spawn ${s.x}`)
  }
  const path = shortestPath('as1', 'top')
  assert.ok(path.includes('top'))
  assert.ok(path.length > 2)
  assert.ok(shortestPath('bs2', 'cp').includes('cp'))
})

test('stairs carry a runner onto the hill', () => {
  const match = play()
  const p = spawnFighter(match, { id: 'p', name: 'P', team: 0, character: 'sable' })
  p._match = match
  p.pos = { x: 15, y: 0, z: 0 }
  p.yaw = yawTo(-1, 0)
  let maxY = 0
  for (let i = 0; i < 100; i++) {
    p.inbox = [{
      seq: i + 1, forward: 1, strafe: 0, jump: false, slide: false, fire: false, aim: false,
      reload: false, ability: false, melee: false, super: false, yaw: p.yaw, pitch: 0,
    }]
    stepMatch(match, DT)
    maxY = Math.max(maxY, p.pos.y)
  }
  assert.ok(maxY > 1, `climbed ${maxY}`)
  assert.ok(p.pos.y > 0.9, `height ${p.pos.y.toFixed(2)} at x ${p.pos.x.toFixed(2)}`)
})

test('the hill scores for the team standing on it and pauses when contested', () => {
  const match = play('koth')
  const a = spawnFighter(match, { id: 'a', name: 'A', team: 0, character: 'vesper' })
  a.pos = { x: 4.2, y: POINTS.B.y, z: 2.6 }
  a.invuln = 0
  a._match = match
  hold(a, { yaw: 0 }, 60)
  assert.equal(match.points.B.owner, -1)
  assert.ok(match.score[0] < 0.05, `tickets before capture ${match.score[0]}`)
  hold(a, { yaw: 0 }, 240)
  assert.equal(match.points.B.owner, 0)
  const owned = match.score[0]
  hold(a, { yaw: 0 }, 60)
  assert.ok(match.score[0] > owned + 0.6, `hill tickets ${match.score[0]}`)
  const b = spawnFighter(match, { id: 'b', name: 'B', team: 1, character: 'gaff' })
  b.pos = { x: 3.4, y: POINTS.B.y, z: 2.2 }
  b.invuln = 0
  const before = match.score[0]
  const cap = match.points.B.cap
  hold(a, { yaw: 0 }, 40)
  assert.ok(match.score[0] - before < 0.05, 'contested hill should not tick')
  assert.equal(match.points.B.cap, cap)
})

test('domination capture takes time and then scores', () => {
  const match = play('dom')
  const a = spawnFighter(match, { id: 'a', name: 'A', team: 0, character: 'sable' })
  a.pos = { x: POINTS.A.x, y: POINTS.A.y, z: POINTS.A.z }
  a.invuln = 0
  a._match = match
  hold(a, {}, 30)
  assert.equal(match.points.A.owner, -1)
  hold(a, {}, 160)
  assert.equal(match.points.A.owner, 0)
  const s0 = match.score[0]
  hold(a, {}, 60)
  assert.ok(match.score[0] > s0)
})

test('blink and grapple move their kits differently', () => {
  const match = play()
  const v = spawnFighter(match, { id: 'v', name: 'V', team: 0, character: 'vesper' })
  v.pos = { x: -15.2, y: 0, z: 9.2 }
  v.invuln = 0
  v.yaw = yawTo(1, 0)
  v._match = match
  const x0 = v.pos.x
  hold(v, { ability: true, yaw: v.yaw, forward: 1 }, 1)
  assert.ok(v.pos.x - x0 > 4, `blink dx ${v.pos.x - x0}`)

  const g = spawnFighter(match, { id: 'g', name: 'G', team: 1, character: 'gaff' })
  g.pos = { x: -16, y: 0, z: 0 }
  g.invuln = 0
  g.yaw = yawTo(1, 0)
  g.pitch = 0.05
  g._match = match
  const gx = g.pos.x
  hold(g, { ability: true, yaw: g.yaw, pitch: g.pitch }, 1)
  assert.ok(g.grapple && g.grapple.kind === 'world', 'grapple should catch the hill')
  hold(g, { yaw: g.yaw, pitch: g.pitch }, 40)
  assert.ok(g.pos.x > gx + 2, `grapple pull ${g.pos.x - gx}`)
})

test('no weapon, melee, or super hit one-shots any full health kit', () => {
  for (const atkId of CHAR_ORDER) {
    for (const defId of CHAR_ORDER) {
      const match = play()
      const atk = spawnFighter(match, { id: 'atk', name: 'Atk', team: 0, character: atkId })
      const def = spawnFighter(match, { id: 'def', name: 'Def', team: 1, character: defId })
      atk.invuln = 0
      def.invuln = 0
      atk.pos = { x: 0, y: 0, z: 16 }
      def.pos = { x: 0, y: 0, z: 17.45 }
      const dx = def.pos.x - atk.pos.x
      const dz = def.pos.z - atk.pos.z
      atk.yaw = yawTo(dx, dz)
      atk.pitch = Math.atan2((def.pos.y + 1.05) - (atk.pos.y + 1.56), Math.hypot(dx, dz))
      atk.surge = 8
      atk.stillTime = 2
      atk.onGround = true
      atk.super = 100
      atk.superLeft = atkId === 'nyx' || atkId === 'vesper' ? 6 : 0
      atk._match = match
      const before = def.hp
      hold(atk, { fire: true, yaw: atk.yaw, pitch: atk.pitch }, 1)
      assert.ok(def.hp < before - 4, `${atkId} gun missed ${defId} (${before} -> ${def.hp})`)
      assert.ok(def.alive, `${atkId} gun downed ${defId} from ${before} to ${def.hp}`)

      if (def.alive) {
        def.hp = CHARS[defId].hp
        def.shield = 0
        atk.meleeCd = 0
        atk.prevBtn = { ...atk.prevBtn, melee: false, super: false }
        hold(atk, { melee: true, yaw: atk.yaw, pitch: atk.pitch }, 1)
        assert.ok(def.alive, `${atkId} melee downed ${defId} hp ${def.hp}`)
      }
    }
  }
})

test('a pixel buffs the fighter who walks over it', () => {
  const match = play()
  const p = spawnFighter(match, { id: 'p', name: 'P', team: 0, character: 'nyx' })
  p.invuln = 0
  match.pixels.push({ id: 99, pad: 'p3', kind: 'swift', x: p.pos.x, y: 0.55, z: p.pos.z })
  p._match = match
  hold(p, {}, 2)
  assert.ok(p.swift > 0)
  assert.equal(match.pixels.length, 0)
})

test('bots stay finite and pressure the hill as the clock advances', () => {
  assert.equal(difficulty(0).word, 'Light')
  assert.equal(difficulty(0).abilities, false)
  assert.equal(difficulty(0).clutch, false)
  assert.equal(difficulty(20).word, 'Even')
  assert.equal(difficulty(20).abilities, true)
  assert.equal(difficulty(30).word, 'Crushing')
  assert.equal(difficulty(30).forceAbilities, true)
  assert.equal(difficulty(55).word, 'Even')
  assert.equal(difficulty(66).word, 'Light')
  assert.equal(difficulty(66).clutch, true)
  assert.equal(difficulty(180).word, 'Crushing')
  assert.ok(difficulty(34).damage < 1)
  assert.ok(difficulty(34).aim < difficulty(2).aim)
  const match = play()
  spawnFighter(match, { id: 'h', name: 'You', team: 0, character: 'vesper' })
  const bot = spawnFighter(match, { id: 'b', name: 'Moth', team: 1, character: 'gaff', isBot: true })
  bot.pos = { x: 12, y: 0, z: 0 }
  for (let i = 0; i < 600; i++) stepMatch(match, DT)
  assert.ok(Number.isFinite(bot.pos.x + bot.pos.y + bot.pos.z))
  assert.ok(Math.hypot(bot.pos.x, bot.pos.z) < 21)
})

function difficultyOf(time) {
  const match = play()
  match.time = time
  const p = spawnFighter(match, { id: 'b', name: 'B', team: 1, character: 'sable', isBot: true })
  p._match = match
  return { aim: thinkAim(match), damage: match.time }
}

function thinkAim(match) {
  let seen = 0
  const bot = [...match.players.values()][0]
  bot.pos = { x: 0, y: 0, z: 0 }
  const foe = spawnFighter(match, { id: 'f', name: 'F', team: 0, character: 'vesper' })
  foe.pos = { x: 0, y: 0, z: -8 }
  foe.invuln = 0
  for (let i = 0; i < 30; i++) stepMatch(match, DT)
  const dir = lookDir(bot.yaw, bot.pitch)
  const dx = foe.pos.x - bot.pos.x
  const dz = foe.pos.z - bot.pos.z
  const l = Math.hypot(dx, dz) || 1
  seen = Math.acos(Math.min(1, Math.max(-1, dir.x * (dx / l) + dir.z * (dz / l))))
  return seen
}

test('shields stop enemy rounds and ignore the owner', () => {
  const match = play()
  const s = spawnFighter(match, { id: 's', name: 'S', team: 0, character: 'sable' })
  const e = spawnFighter(match, { id: 'e', name: 'E', team: 1, character: 'nyx' })
  s.invuln = 0
  e.invuln = 0
  s.pos = { x: -2, y: 0, z: 18 }
  e.pos = { x: 5, y: 0, z: 18 }
  s.yaw = yawTo(1, 0)
  s._match = match
  hold(s, { ability: true, yaw: s.yaw }, 1)
  assert.ok(match.shields.length === 1)
  const hp = s.hp
  e.yaw = yawTo(s.pos.x - e.pos.x, s.pos.z - e.pos.z)
  e.pitch = 0
  e._match = match
  hold(e, { fire: true, yaw: e.yaw, pitch: 0 }, 8)
  assert.equal(s.hp, hp)
})

function placeDuel(match, mode) {
  const a = spawnFighter(match, { id: 'a', name: 'A', team: 0, character: 'vesper' })
  const b = spawnFighter(match, { id: 'b', name: 'B', team: 1, character: 'nyx' })
  a.invuln = 0
  b.invuln = 0
  a.pos = { x: -2, y: 0, z: 18 }
  b.pos = { x: 1.2, y: 0, z: 18 }
  b.hp = 8
  const dx = b.pos.x - a.pos.x
  const dz = b.pos.z - a.pos.z
  a.yaw = yawTo(dx, dz)
  a.pitch = Math.atan2((b.pos.y + 1.05) - (a.pos.y + 1.56), Math.hypot(dx, dz))
  a._match = match
  return { a, b }
}

test('tags confirm for the killer team and a deny removes the drop', () => {
  const match = play('tags')
  const { a, b } = placeDuel(match)
  hold(a, { fire: true, yaw: a.yaw, pitch: a.pitch }, 6)
  assert.equal(b.alive, false)
  assert.equal(match.score[0], 2)
  assert.equal(match.tags.length, 1)
  const tag = match.tags[0]
  assert.equal(tag.team, 0)
  const c = spawnFighter(match, { id: 'c', name: 'C', team: 1, character: 'gaff' })
  c.invuln = 0
  c.pos = { x: tag.x, y: 0, z: tag.z }
  c._match = match
  hold(c, {}, 4)
  assert.equal(match.tags.length, 0)
  assert.equal(match.score[0], 2)
})

test('a tag pickup scores, and a hunt mark is worth two then jumps', () => {
  const tags = play('tags')
  const { a, b } = placeDuel(tags)
  hold(a, { fire: true, yaw: a.yaw, pitch: a.pitch }, 6)
  const tag = tags.tags[0]
  a.pos = { x: tag.x, y: 0, z: tag.z }
  hold(a, {}, 4)
  assert.ok(tags.score[0] >= 1)
  assert.equal(tags.tags.length, 0)

  const hunt = play('hunt')
  hunt.hunt = 'b'
  const duel = placeDuel(hunt)
  hold(duel.a, { fire: true, yaw: duel.a.yaw, pitch: duel.a.pitch }, 6)
  assert.equal(hunt.score[0], 4)
  assert.equal(hunt.hunt, 'a')
})

test('secret goals stay, break, and pay out activities', () => {
  const match = play('koth')
  const { a, b } = placeDuel(match)
  a.kills = 3
  a.lifeKills = 4
  a.deaths = 0
  a.lastCast = match.time
  a.lastSlot = 'ability'
  a.abilityCd = 4
  hold(a, { fire: true, yaw: a.yaw, pitch: a.pitch }, 6)
  assert.equal(b.alive, false)
  assert.equal(a.stays.whisper, true)
  assert.equal(a.weaponId, 'sunspike')
  assert.ok(a.tempLeft > 17)
  assert.equal(a.abilityCd, 0)
  match.time = 34
  const c = spawnFighter(match, { id: 'c', name: 'C', team: 1, character: 'sable' })
  c.invuln = 0
  c.pos = { x: 1.2, y: 0, z: 18 }
  c.hp = 8
  a.pos = { x: -2, y: 0, z: 18 }
  a.super = 0
  a.mag = 8
  a.fireCd = 0
  hold(a, { fire: true, yaw: a.yaw, pitch: a.pitch }, 4)
  assert.ok(a.super >= 70, `super ${a.super}`)

  const bow = play('koth')
  const shot = placeDuel(bow)
  shot.b.hp = CHARS.nyx.hp
  shot.a.lifeHs = 7
  shot.a.weaponId = 'dmr'
  shot.a.mag = 8
  const eye = 1.56
  const headY = shot.b.pos.y + 1.55
  const dist = Math.hypot(shot.b.pos.x - shot.a.pos.x, shot.b.pos.z - shot.a.pos.z)
  shot.a.pitch = Math.atan2(headY - (shot.a.pos.y + eye), dist)
  hold(shot.a, { fire: true, yaw: shot.a.yaw, pitch: shot.a.pitch }, 2)
  assert.equal(shot.a.stays.glassbow, true)
  assert.equal(shot.a.weaponId, 'glassbow')

  const full = play('koth')
  const spike = placeDuel(full)
  spike.b.hp = CHARS.nyx.hp
  spike.a.weaponId = 'sunspike'
  spike.a.mag = 4
  spike.a.fireCd = 0
  hold(spike.a, { fire: true, yaw: spike.a.yaw, pitch: spike.a.pitch }, 1)
  assert.equal(spike.b.alive, true)
  assert.ok(spike.b.hp >= 1)
  assert.ok(spike.b.hp < CHARS.nyx.hp)

  const mail = play('koth')
  const p = spawnFighter(mail, { id: 'p', name: 'P', team: 0, character: 'vesper' })
  p.invuln = 0
  p._match = mail
  for (let i = 0; i < 3; i++) {
    mail.pixels.push({ id: 50 + i, pad: `x${i}`, kind: 'focus', x: p.pos.x, y: 0.55, z: p.pos.z })
    hold(p, {}, 2)
  }
  assert.ok(p.shield >= 50)
  assert.equal(p.courierUsed, true)
})

test('bots skip abilities in the opening Light and use them while Crushing', () => {
  const quiet = play('koth')
  quiet.time = 2
  const bot = spawnFighter(quiet, { id: 'b', name: 'Moth', team: 1, character: 'vesper', isBot: true })
  const foe = spawnFighter(quiet, { id: 'f', name: 'F', team: 0, character: 'gaff' })
  bot.pos = { x: 0, y: 0, z: 0 }
  foe.pos = { x: 0, y: 0, z: -10 }
  foe.invuln = 0
  bot.invuln = 0
  for (let i = 0; i < 30; i++) stepMatch(quiet, DT)
  assert.equal(bot.ai.cmd.ability, false)
  assert.equal(bot.ai.cmd.gadget, false)

  const hard = play('hunt')
  hard.time = 34
  const hunter = spawnFighter(hard, { id: 'h', name: 'H', team: 1, character: 'sable', isBot: true })
  const mark = spawnFighter(hard, { id: 'm', name: 'M', team: 0, character: 'nyx' })
  hard.hunt = 'm'
  hunter.pos = { x: 4, y: 0, z: 0 }
  mark.pos = { x: -6, y: 0, z: 0 }
  hunter.invuln = 0
  mark.invuln = 0
  let pressed = false
  for (let i = 0; i < 40; i++) {
    stepMatch(hard, DT)
    if (hunter.ai?.cmd?.ability || hunter.ai?.cmd?.gadget) pressed = true
  }
  assert.equal(pressed, true)
  assert.equal(hard.hunt === 'm' || hard.hunt === 'h' || hard.players.has(hard.hunt), true)
})

test('inherited object keys are not modes or characters', () => {
  for (const key of ['constructor', '__proto__', 'toString']) {
    const match = createMatch(key)
    assert.equal(match.mode, 'koth')
    const fighter = spawnFighter(match, { id: 'p', name: 'P', team: 0, character: key })
    assert.equal(fighter.character, 'vesper')
  }
})

test('teammates do not spawn on top of each other', () => {
  const match = createMatch('koth')
  const spawned = []
  for (const team of [0, 1]) {
    for (let n = 0; n < 2; n++) {
      spawned.push(spawnFighter(match, {
        id: `p${team}${n}`,
        name: `P${team}${n}`,
        team,
        character: CHAR_ORDER[team * 2 + n],
      }))
    }
  }
  for (let i = 0; i < spawned.length; i++) {
    for (let j = i + 1; j < spawned.length; j++) {
      const gap = Math.hypot(spawned[i].pos.x - spawned[j].pos.x, spawned[i].pos.z - spawned[j].pos.z)
      assert.ok(gap > 1, `fighters ${i} and ${j} are ${gap.toFixed(2)} apart`)
    }
  }
  for (const fighter of spawned) {
    assert.equal(overlapsMap(fighter.pos.x, 0.9, fighter.pos.z), false)
  }
})

function shotsInOneSecond(interval) {
  let cd = 0
  let n = 0
  for (let i = 0; i < 60; i++) {
    cd = Math.max(0, cd - DT)
    if (cd <= 0) {
      n += 1
      cd = interval
    }
  }
  return n
}

function bodyTtk(id, hp = 120) {
  const w = WEAPONS[id]
  const per = w.damage * w.pellets
  const shots = Math.ceil(hp / per)
  return (Math.max(1, shots) - 1) * w.interval
}

test('a held trigger fires on the weapon interval', () => {
  const match = play('tdm')
  const p = spawnFighter(match, { id: 'p', name: 'P', team: 0, character: 'vesper' })
  p.invuln = 0
  p._match = match
  const before = p.mag
  hold(p, { fire: true, pitch: 0 }, 60)
  const spent = before - p.mag
  assert.equal(spent, shotsInOneSecond(WEAPONS.smg.interval))
  assert.ok(spent > 8, `wisp spent ${spent}`)
})

test('primary and secret body time to kill stays in band', () => {
  for (const id of ['smg', 'coil', 'ar', 'breaker']) {
    const t = bodyTtk(id)
    assert.ok(t >= 0.95 && t <= 1.25, `${id} ttk ${t}`)
  }
  const dmr = bodyTtk('dmr')
  assert.ok(dmr >= 1.2 && dmr <= 1.5, `dmr ttk ${dmr}`)
  const closeShot = bodyTtk('shot')
  assert.ok(closeShot < bodyTtk('ar') && closeShot < bodyTtk('dmr'), `shotgun close ${closeShot}`)
  for (const id of ['halo', 'sunspike', 'whisper']) {
    const t = bodyTtk(id)
    assert.ok(t >= 0.85, `${id} ttk ${t}`)
  }
  for (const id of CHAR_ORDER) {
    assert.ok(CHARS[id].hp >= 110 && CHARS[id].hp <= 140, `${id} hp ${CHARS[id].hp}`)
  }
  assert.ok(difficulty(0).damage >= 0.45 && difficulty(0).damage <= 0.55)
  assert.ok(difficulty(0).aim > difficulty(34).aim)
  assert.ok(difficulty(34).damage >= 0.75 && difficulty(34).damage <= 0.85)
  assert.ok(difficulty(34).reaction >= 0.35)
  const match = play('tdm')
  const atk = spawnFighter(match, { id: 'a', name: 'A', team: 0, character: 'gaff' })
  const def = spawnFighter(match, { id: 'd', name: 'D', team: 1, character: 'sable' })
  atk.invuln = 0
  def.invuln = 0
  atk.weaponId = 'shot'
  atk.mag = 6
  atk._match = match
  function blast(dist) {
    atk.pos = { x: -2, y: 0, z: 22 }
    def.pos = { x: -2, y: 0, z: 22 - dist }
    def.hp = 140
    def.shield = 0
    def.alive = true
    atk.yaw = yawTo(0, -1)
    atk.pitch = Math.atan2(1.05 - 1.56, dist)
    atk.fireCd = 0
    atk.shotIndex = 3
    const before = def.hp
    hold(atk, { fire: true, yaw: atk.yaw, pitch: atk.pitch }, 1)
    return before - def.hp
  }
  const near = blast(2.2)
  const mid = blast(12)
  assert.ok(near > 40, `close shotgun ${near}`)
  assert.ok(mid < near * 0.55, `mid shotgun ${mid} vs close ${near}`)
})

test('enemy bots walk the hill and shoot a visible player', () => {
  const match = play('koth')
  const you = spawnFighter(match, { id: 'you', name: 'You', team: 0, character: 'vesper' })
  you.invuln = 0
  you.pos = { x: POINTS.B.x + 4.2, y: POINTS.B.y, z: POINTS.B.z + 2.4 }
  you._match = match
  const foes = [0, 1].map((n) => spawnFighter(match, {
    id: `e${n}`,
    name: `E${n}`,
    team: 1,
    character: n ? 'gaff' : 'sable',
    isBot: true,
  }))
  const start = foes.map((b) => Math.hypot(b.pos.x, b.pos.z))
  const hp0 = you.hp
  for (let i = 0; i < 20 * 60; i++) {
    you.inbox = [{
      seq: i + 1, forward: 0, strafe: 0, jump: false, slide: false, fire: false, aim: false,
      reload: false, ability: false, gadget: false, melee: false, super: false, yaw: 0, pitch: 0,
    }]
    stepMatch(match, DT)
  }
  const nearer = foes.some((b, i) => Math.hypot(b.pos.x, b.pos.z) < start[i] - 4)
  const dealt = you.hp < hp0 || foes.some((b) => b.damage > 0)
  assert.ok(nearer, `bots stayed out ${foes.map((b) => Math.hypot(b.pos.x, b.pos.z).toFixed(1)).join(',')}`)
  assert.ok(dealt, `no damage hp ${you.hp} from ${hp0}`)
  assert.ok(match.score[0] < 40, `tickets ${match.score[0]}`)
})

test('look direction matches yaw zero as north', () => {
  const d = lookDir(0, 0)
  assert.ok(Math.abs(d.x) < 1e-6)
  assert.ok(d.z < -0.9)
  const weaponIds = Object.keys(WEAPONS)
  assert.ok(weaponIds.length >= 10)
  for (const id of ['smg', 'shot', 'ar', 'dmr', 'pistol', 'lmg']) assert.ok(weaponIds.includes(id))
})
