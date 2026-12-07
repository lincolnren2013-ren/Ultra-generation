import { CHARS, MAP_SCALE, POINTS, WAYPOINTS, blankInput } from './defs.js'
import { approachAngle, difficulty, eyeHeight, losClear, nearestNode, shortestPath, weaponOf, yawTo } from './sim.js'

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

function distXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export function thinkBot(match, bot, dt) {
  if (!bot.ai) {
    bot.ai = {
      think: 0,
      react: 0,
      seen: false,
      errYaw: 0,
      errPitch: 0,
      strafe: Math.random() < 0.5 ? -1 : 1,
      strafeT: 0.4,
      stuck: 0,
      lastX: bot.pos.x,
      lastZ: bot.pos.z,
      jumpHold: 0,
      abilityArm: 0,
      superArm: 0,
      meleeArm: 0,
      slideArm: 0,
    }
  }
  const ai = bot.ai
  const diff = difficulty(match.time || 0)
  ai.think -= dt
  ai.strafeT -= dt
  ai.jumpHold -= dt
  ai.abilityArm -= dt
  ai.superArm -= dt
  ai.meleeArm -= dt
  ai.slideArm -= dt

  if (ai.think <= 0) {
    ai.think = diff.think * (0.75 + Math.random() * 0.5)
    ai.errYaw = (Math.random() * 2 - 1) * diff.aim
    ai.errPitch = (Math.random() * 2 - 1) * diff.aim * 0.65
    if (ai.strafeT <= 0) {
      ai.strafe = Math.random() < 0.5 ? -1 : 1
      ai.strafeT = 0.55 + Math.random() * 0.9
    }
  }

  const cmd = blankInput(bot.yaw, bot.pitch)
  const enemy = visibleEnemy(match, bot)
  if (enemy && !ai.seen) ai.react = diff.reaction
  if (!enemy) ai.seen = false
  else ai.seen = true
  if (ai.react > 0) ai.react -= dt

  if (!ai._fightTick) ai._fightTick = 0
  ai._fightTick -= dt
  if (ai._fightTick <= 0) {
    ai._fightTick = diff.think
    ai.wantFight = !!(enemy && (enemy.dist < 8 || Math.random() < diff.aggro))
  }
  let wantFight = !!(enemy && ai.wantFight)
  if (diff.stack && match.mode !== 'tdm' && match.mode !== 'gungame') {
    if (!enemy || enemy.dist > 6.5) wantFight = false
  }
  if (match.mode === 'koth' || match.mode === 'drift' || match.mode === 'dom') {
    wantFight = !!(enemy && enemy.dist < 6.5)
  } else if (match.mode === 'tdm' || match.mode === 'gungame') {
    wantFight = !!enemy
  }
  if (match.mode === 'hunt' && match.hunt === bot.id) wantFight = !!(enemy && enemy.dist < 6)
  if (match.mode === 'hunt' && match.hunt && match.hunt !== bot.id) {
    const mark = match.players.get(match.hunt)
    if (mark && mark.alive && (!enemy || enemy.enemy.id !== mark.id) && (!enemy || enemy.dist > 7)) wantFight = false
  }

  const goal = wantFight
    ? { x: enemy.enemy.pos.x, y: enemy.enemy.pos.y, z: enemy.enemy.pos.z, kind: 'enemy' }
    : objectiveGoal(match, bot)

  if (ai.force && ai.force.t > 0) {
    ai.force.t -= dt
    goal.x = ai.force.x
    goal.z = ai.force.z
    goal.kind = 'detour'
  }
  const dest = steerPoint(match, bot, goal)
  const weapon = weaponOf(bot)
  const melee = CHARS[bot.character].melee

  let aimX = dest.x
  let aimY = (dest.y ?? 0) + 1.1
  let aimZ = dest.z
  if (enemy && (wantFight || enemy.dist < 18)) {
    aimX = enemy.enemy.pos.x
    aimY = enemy.enemy.pos.y + 1.05
    aimZ = enemy.enemy.pos.z
  }

  const dx = aimX - bot.pos.x
  const dz = aimZ - bot.pos.z
  const distAim = Math.hypot(dx, dz) || 0.001
  const targetYaw = yawTo(dx, dz) + (enemy ? ai.errYaw : ai.errYaw * 0.25)
  const targetPitch = Math.atan2(aimY - (bot.pos.y + eyeHeight(bot)), distAim) + (enemy ? ai.errPitch : 0)
  const turn = diff.turn * dt
  cmd.yaw = approachAngle(bot.yaw, targetYaw, turn)
  cmd.pitch = approachAngle(bot.pitch, Math.max(-1.2, Math.min(1.2, targetPitch)), turn)

  if (wantFight && enemy) {
    const prefer = weapon.prefer
    if (enemy.dist > prefer + 2.5) cmd.forward = 1
    else if (enemy.dist < Math.max(3.2, prefer - 4)) cmd.forward = bot.character === 'nyx' || bot.character === 'sable' ? -0.85 : 0.15
    else cmd.forward = 0.2
    cmd.strafe = ai.strafe * 0.4
    const slack = 0.25 + diff.aim
    const aligned = Math.abs(wrap(cmd.yaw - targetYaw)) < slack && Math.abs(cmd.pitch - targetPitch) < slack
    if (ai.react <= 0 && aligned && enemy.dist < weapon.range * 0.95) cmd.fire = true
    if (enemy.dist < melee.range * 0.9 && ai.meleeArm <= 0) {
      cmd.melee = true
      ai.meleeArm = 0.45
    }
    cmd.aim = enemy.dist > 12 && bot.character === 'nyx'
  } else {
    const dGoal = Math.hypot(goal.x - bot.pos.x, goal.z - bot.pos.z)
    cmd.forward = dGoal > 1.3 ? 1 : 0
    if (dGoal > 8 && ai.slideArm <= 0 && bot.onGround && Math.random() < 0.02) {
      cmd.slide = true
      ai.slideArm = 2.5
    } else if (bot.sliding) cmd.slide = true
    if (enemy && enemy.dist < weapon.range && ai.react <= 0) {
      const slack = 0.25 + diff.aim
      const aligned = Math.abs(wrap(cmd.yaw - targetYaw)) < slack && Math.abs(cmd.pitch - targetPitch) < slack
      if (aligned) cmd.fire = true
    }
  }

  if (bot.mag <= 0) cmd.reload = true

  const moved = Math.hypot(bot.pos.x - ai.lastX, bot.pos.z - ai.lastZ)
  if (cmd.forward > 0.5 && moved < 0.35 * Math.max(dt, 0.05) * 8) ai.stuck += dt
  else ai.stuck = Math.max(0, ai.stuck - dt)
  if (ai.think <= dt) {
    ai.lastX = bot.pos.x
    ai.lastZ = bot.pos.z
  }
  if (ai.stuck > 0.32 && bot.onGround && ai.jumpHold <= 0) {
    cmd.jump = true
    ai.jumpHold = 0.45
    cmd.strafe = ai.strafe
    cmd.forward = 0.4
  }
  if (ai.stuck > 0.95) {
    const wp = WAYPOINTS[(Math.random() * WAYPOINTS.length) | 0]
    ai.force = { x: wp.x, z: wp.z, t: 1.6 }
    ai.stuck = 0
    ai.strafe = -ai.strafe
  }

  if (diff.abilities && bot.phasedLeft <= 0) {
    if (bot.gadgetCd <= 0 && ai.abilityArm <= 0 && (diff.forceAbilities || Math.random() < 0.35)) {
      const key = CHARS[bot.character].gadgetKey
      const useful = key === 'slip' ? distXZ(bot.pos, goal) > 6 : key === 'brace' ? bot.hp < CHARS.sable.hp * 0.7 : !!enemy
      if (diff.forceAbilities || useful || ai.stuck > 0.4) {
        cmd.gadget = true
        ai.abilityArm = 0.8
      }
    }
    if (ai.abilityArm <= 0 && bot.abilityCd <= 0) {
      const use = shouldAbility(match, bot, enemy, goal)
      if (use || diff.forceAbilities) {
        const cast = use || {
          yaw: yawTo(goal.x - bot.pos.x, goal.z - bot.pos.z),
          pitch: 0.12,
        }
        if (cast.yaw != null) cmd.yaw = cast.yaw
        if (cast.pitch != null) cmd.pitch = cast.pitch
        cmd.ability = true
        ai.abilityArm = 0.6
      }
    }
  }

  if (bot.super >= 100 && bot.superLeft <= 0 && ai.superArm <= 0 && bot.phasedLeft <= 0) {
    const close = enemy && enemy.dist < (bot.character === 'nyx' ? 28 : 14)
    const onObj = goal.kind === 'obj' && distXZ(bot.pos, goal) < 5
    if (close || (onObj && enemy)) {
      if (bot.character === 'gaff' && enemy) {
        cmd.yaw = yawTo(enemy.enemy.pos.x - bot.pos.x, enemy.enemy.pos.z - bot.pos.z)
        cmd.pitch = Math.atan2((enemy.enemy.pos.y + 1) - (bot.pos.y + eyeHeight(bot)), enemy.dist)
      }
      cmd.super = true
      ai.superArm = 1.5
    }
  }

  bot.ai.cmd = cmd
}

function shouldAbility(match, bot, enemy, goal) {
  const key = CHARS[bot.character].abilityKey
  if (key === 'blink' || key === 'shear') {
    const d = distXZ(bot.pos, goal)
    if (d > 7 || (enemy && enemy.dist > 5 && enemy.dist < 16)) {
      return {}
    }
  } else if (key === 'grapple') {
    const d = distXZ(bot.pos, goal)
    if (enemy && enemy.dist > 6 && enemy.dist < 22) {
      return {
        yaw: yawTo(enemy.enemy.pos.x - bot.pos.x, enemy.enemy.pos.z - bot.pos.z),
        pitch: Math.atan2((enemy.enemy.pos.y + 1.1) - (bot.pos.y + eyeHeight(bot)), enemy.dist),
      }
    }
    if (d > 10) {
      return {
        yaw: yawTo(goal.x - bot.pos.x, goal.z - bot.pos.z),
        pitch: 0.15,
      }
    }
  } else if (key === 'shield') {
    if (enemy && bot.hp < CHARS.sable.hp * 0.62 && enemy.dist < 18) return {}
  } else if (key === 'lock') {
    if (enemy && enemy.dist < 5.5) return {}
  } else if (key === 'phase') {
    if (enemy && bot.hp < CHARS.nyx.hp * 0.5 && enemy.dist < 16) return {}
  }
  return null
}

function nearestEnemy(match, bot) {
  let best = null
  let bestD = 1e9
  for (const other of match.players.values()) {
    if (other.id === bot.id || !other.alive || other.team === bot.team) continue
    const d = distXZ(bot.pos, other.pos)
    if (d < bestD) {
      bestD = d
      best = other
    }
  }
  return best
}

function objectiveGoal(match, bot) {
  if (match.mode === 'tags') {
    let best = null
    let bestD = 1e9
    for (const tag of match.tags || []) {
      const d = distXZ(bot.pos, tag) - (tag.team === bot.team ? 3 : 0)
      if (d < bestD) {
        bestD = d
        best = tag
      }
    }
    if (best) return { x: best.x, y: best.y || 0, z: best.z, kind: 'obj' }
    const foe = nearestEnemy(match, bot)
    if (foe) return { x: foe.pos.x, y: foe.pos.y, z: foe.pos.z, kind: 'enemy' }
    return { x: bot.team === 0 ? 4 : -4, y: 0, z: 0, kind: 'hunt' }
  }
  if (match.mode === 'hunt') {
    const mark = match.hunt && match.players.get(match.hunt)
    if (mark && mark.alive) {
      if (mark.id === bot.id) {
        let mate = null
        let mateD = 1e9
        for (const other of match.players.values()) {
          if (other.id === bot.id || !other.alive || other.team !== bot.team) continue
          const d = distXZ(bot.pos, other.pos)
          if (d < mateD) {
            mateD = d
            mate = other
          }
        }
        if (mate) return { x: mate.pos.x, y: mate.pos.y, z: mate.pos.z, kind: 'obj' }
        return { x: bot.team === 0 ? -12 : 12, y: 0, z: 4, kind: 'obj' }
      }
      return { x: mark.pos.x, y: mark.pos.y, z: mark.pos.z, kind: 'obj' }
    }
  }
  if (match.mode === 'tdm' || match.mode === 'gungame') {
    let best = null
    let bestD = 1e9
    for (const other of match.players.values()) {
      if (other.id === bot.id || !other.alive || other.team === bot.team) continue
      const d = distXZ(bot.pos, other.pos)
      if (d < bestD) {
        bestD = d
        best = other
      }
    }
    if (best) return { x: best.pos.x, y: best.pos.y, z: best.pos.z, kind: 'enemy' }
    return { x: bot.team === 0 ? 4 : -4, y: 0, z: 0, kind: 'hunt' }
  }
  if (match.mode === 'oddball' && match.relic) {
    const holder = match.relic.holder ? match.players.get(match.relic.holder) : null
    if (holder && holder.alive) {
      if (holder.team === bot.team) return { x: bot.team === 0 ? -10 : 10, y: 0, z: bot.team === 0 ? -4 : 4, kind: 'obj' }
      return { x: holder.pos.x, y: holder.pos.y, z: holder.pos.z, kind: 'obj' }
    }
    return { x: match.relic.x, y: 0, z: match.relic.z, kind: 'obj' }
  }
  if (match.mode === 'drift' && match.drift) return { x: match.drift.x, y: 0, z: match.drift.z, kind: 'obj' }
  if (match.mode === 'koth') {
    const pt = POINTS.B
    const ringIn = 1.7 * MAP_SCALE
    const ringOut = 3.4 * MAP_SCALE
    const ringHold = 3.2 * MAP_SCALE
    let ax = bot.team === 0 ? -2.6 * MAP_SCALE : 2.6 * MAP_SCALE
    let az = 0
    let best = null
    let bestD = 1e9
    for (const other of match.players.values()) {
      if (other.id === bot.id || !other.alive || other.team === bot.team) continue
      const d = distXZ(bot.pos, other.pos)
      if (d < bestD) {
        bestD = d
        best = other
      }
    }
    if (best) {
      ax = best.pos.x
      az = best.pos.z
      const h = Math.hypot(ax - pt.x, az - pt.z) || 0.001
      if (h < ringIn) {
        ax = pt.x + ((ax - pt.x) / h) * ringIn
        az = pt.z + ((az - pt.z) / h) * ringIn
      } else if (h > ringOut) {
        ax = pt.x + ((ax - pt.x) / h) * ringHold
        az = pt.z + ((az - pt.z) / h) * ringHold
      }
    }
    return { x: ax, y: pt.y || 0, z: az, kind: 'obj' }
  }
  let best = null
  let bestD = 1e9
  const ids = Object.keys(match.points)
  for (const id of ids) {
    const st = match.points[id]
    if (st.owner === bot.team && ids.some((other) => match.points[other].owner !== bot.team)) continue
    const pt = POINTS[id]
    const d = distXZ(bot.pos, pt)
    if (d < bestD) {
      bestD = d
      best = { x: pt.x, y: pt.y || 0, z: pt.z, kind: 'obj' }
    }
  }
  if (!best) {
    const pt = POINTS.B
    best = { x: pt.x, y: pt.y || 0, z: pt.z, kind: 'obj' }
  }
  return best
}

function steerPoint(match, bot, goal) {
  const eyeY = bot.pos.y + eyeHeight(bot)
  const see = losClear(match, bot.pos.x, eyeY, bot.pos.z, goal.x, (goal.y || 0) + 1.1, goal.z, bot.id)
  if (see) return goal
  const start = nearestNode(bot.pos.x, bot.pos.z)
  const end = nearestNode(goal.x, goal.z)
  const path = shortestPath(start.id, end.id)
  const nextId = path.length > 1 ? path[1] : path[0]
  return WAYPOINTS.find((w) => w.id === nextId) || goal
}

function visibleEnemy(match, bot) {
  let best = null
  let bestD = 1e9
  const eyeY = bot.pos.y + eyeHeight(bot)
  for (const other of match.players.values()) {
    if (other.id === bot.id || !other.alive || other.team === bot.team || other.phasedLeft > 0) continue
    const d = distXZ(bot.pos, other.pos)
    if (d > 40) continue
    if (!losClear(match, bot.pos.x, eyeY, bot.pos.z, other.pos.x, other.pos.y + 1.05, other.pos.z, bot.id)) continue
    if (d < bestD) {
      bestD = d
      best = other
    }
  }
  return best ? { enemy: best, dist: bestD } : null
}
