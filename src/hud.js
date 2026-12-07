import { BOXES, CHARS, PIXELS } from './shared/defs.js'
import { difficulty } from './shared/sim.js'

export function bindHud() {
  const $ = (id) => document.getElementById(id)
  const announceEl = $('announce')
  const feed = $('feed')
  const map = $('minimap')
  const ctx = map.getContext('2d')
  const feedItems = []
  let announceUntil = 0
  const arrows = []

  function announce(text) {
    announceEl.textContent = text
    announceEl.classList.remove('show')
    void announceEl.offsetWidth
    announceEl.classList.add('show')
    announceUntil = performance.now() + 900
  }

  function pushFeed(text) {
    feedItems.push({ text, until: performance.now() + 5200 })
  }

  function clock(seconds) {
    const s = Math.max(0, Math.ceil(seconds))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  }

  function drawMap(snap, me, pred) {
    const w = map.width
    const h = map.height
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(12,14,18,0.55)'
    ctx.fillRect(0, 0, w, h)
    const scale = 3.55
    const cx = w / 2
    const cy = h / 2
    const X = (x) => cx + x * scale
    const Z = (z) => cy + z * scale
    ctx.strokeStyle = 'rgba(235,230,220,0.35)'
    ctx.lineWidth = 2
    ctx.strokeRect(X(-18), Z(-15.2), 36 * scale, 30.4 * scale)
    ctx.fillStyle = 'rgba(223,242,90,0.18)'
    ctx.fillRect(X(-4.5), Z(-4.5), 9 * scale, 9 * scale)
    for (const box of BOXES) {
      if (box.tag !== 'cover' && box.tag !== 'pillar') continue
      if (box.minY > 2) continue
      ctx.fillStyle = 'rgba(235,230,220,0.28)'
      ctx.fillRect(X(box.minX), Z(box.minZ), (box.maxX - box.minX) * scale, (box.maxZ - box.minZ) * scale)
    }
    if (snap) {
      for (const point of snap.points) {
        const px = point.id === 'A' ? -11 : point.id === 'C' ? 11 : 0
        const pz = point.id === 'A' ? -9.55 : point.id === 'C' ? 9.55 : 0
        ctx.beginPath()
        ctx.arc(X(px), Z(pz), point.id === 'B' ? 10 : 7, 0, Math.PI * 2)
        ctx.fillStyle = point.contested ? '#ffd0a0' : point.owner === me?.team || point.holder === me?.team ? '#9be7ff' : point.owner >= 0 || (point.holder >= 0 && point.holder < 2) ? '#ff8d78' : '#efe8d8'
        ctx.fill()
      }
      for (const p of snap.players) {
        if (!p.alive) continue
        const local = p.id === me?.id && pred?.alive
        const x = local ? pred.pos.x : p.x
        const z = local ? pred.pos.z : p.z
        ctx.beginPath()
        ctx.arc(X(x), Z(z), p.id === me?.id ? 4 : 3, 0, Math.PI * 2)
        ctx.fillStyle = p.team === me?.team ? '#9be7ff' : '#ff7d66'
        ctx.fill()
      }
    }
  }

  function update(snap, me, extra) {
    if (!snap || !me) return
    const mine = me.team
    $('score-me').textContent = Math.floor(snap.score[mine])
    $('score-them').textContent = Math.floor(snap.score[mine ^ 1])
    const modeNames = { koth: 'King of the Hill', dom: 'Domination', tdm: 'Team Deathmatch', oddball: 'Oddball', gungame: 'Gun Game', drift: 'Moving Hill', tags: 'Tags', hunt: 'Hunt' }
    $('mode-label').textContent = modeNames[snap.mode] || snap.mode
    $('timer').textContent = snap.phase === 'ot' ? 'OT' : snap.phase === 'countdown' ? String(Math.ceil(snap.countdown || 0)) : clock(snap.timeLeft)
    $('phase-label').textContent = snap.phase === 'ot' ? 'Overtime' : snap.phase === 'countdown' ? 'Deploying' : ''
    const press = difficulty(snap.time || 0, snap.score)
    const pressure = $('pressure')
    $('pressure-fill').style.width = `${Math.round(press.k * 100)}%`
    $('pressure-label').textContent = press.word
    pressure.classList.toggle('light', press.word === 'Light')
    pressure.classList.toggle('even', press.word === 'Even')
    pressure.classList.toggle('crush', press.word === 'Crushing')
    pressure.classList.toggle('clutch', !!press.clutch)
    const goals = $('goals')
    if (goals) {
      const g = me.goals || {}
      const line = (name, text, on) => `<span class="${on ? 'on' : ''}"><b>${name}</b> ${text}</span>`
      const rows = []
      const add = (name, text, on) => {
        if (rows.length >= 4) return
        rows.push(line(name, text, on))
      }
      if (g.temp === 'sunspike') add('Sunspike', `${Math.ceil(g.tempLeft || 0)}s`, true)
      else if (g.temp === 'halo') add('Halo', `${Math.ceil(g.tempLeft || 0)}s`, true)
      else if (g.temp === 'pistol') add('Flick', `${Math.ceil(g.tempLeft || 0)}s`, true)
      if (g.blood) add('First blood', '+2', true)
      if (g.hillDone) add('Your hold', '40 shield', true)
      else if ((g.hill || 0) > 0) add('Your hold', `${Math.min(10, Math.floor(g.hill))}/10`, false)
      if (g.denyDone) add('Deny', 'cleared', true)
      else if ((g.denies || 0) > 0) add('Deny', `${Math.min(2, g.denies)}/2`, false)
      if (g.pixelDone) add('Pixels', '+1', true)
      else if ((g.pixels || 0) > 0) add('Pixels', `${Math.min(3, g.pixels)}/3`, false)
      if (g.glass) add('Glassbow', 'stays', true)
      else if ((g.hs || 0) > 0) add('Glassbow', `${g.hs}/8`, false)
      if (g.whisper) add('Whisper', 'stays', true)
      else if ((g.kills || 0) > 0 && !g.deaths) add('Whisper', `${Math.min(4, g.kills)}/4`, false)
      if (g.riot) add('Riot', 'stays', true)
      else if ((g.melee || 0) > 0) add('Riot', `${g.melee}/3`, false)
      if ((g.duels || 0) > 0) add('Duel', '35 shield', true)
      if ((g.lifeKills || 0) > 0 && g.temp !== 'sunspike') add('Sunspike', `${Math.min(5, g.lifeKills)}/5`, false)
      if ((g.obj || 0) > 0 && g.temp !== 'halo') add('Halo', `${Math.min(20, Math.floor(g.obj))}/20`, false)
      if (press.word === 'Crushing') add('Blackout', 'live', true)
      if (!g.blood) add('First blood', 'open', false)
      if (!g.hillDone && !(g.hill > 0) && (snap.mode === 'koth' || snap.mode === 'drift')) add('Your hold', '0/10', false)
      if (!g.glass && !(g.hs > 0)) add('Glassbow', '0/8', false)
      goals.innerHTML = rows.join('')
    }
    const spec = CHARS[me.character]
    const hp = me.hp
    const max = me.maxHp || spec.hp
    $('hp-num').textContent = Math.max(0, Math.round(hp))
    $('hp-fill').style.width = `${Math.max(0, Math.min(100, (hp / max) * 100))}%`
    $('hp-fill').style.background = hp / max < 0.3 ? '#ff5a45' : '#ebe6dc'
    $('sh-fill').style.width = `${Math.max(0, Math.min(100, (me.shield / max) * 100))}%`
    $('char-line').textContent = `${spec.name} · ${spec.role}`
    $('ability-name').textContent = spec.ability
    $('super-name').textContent = spec.superName
    const cd = me.abilityCd || 0
    $('ability-cd').textContent = cd > 0.05 ? cd.toFixed(1) : ''
    $('ability').classList.toggle('ready', cd <= 0.05 && me.alive)
    const superPct = Math.max(0, Math.min(100, me.super || 0))
    $('super-fill').style.width = `${superPct}%`
    $('super').classList.toggle('ready', superPct >= 100)
    $('mag').textContent = me.alive ? me.mag : '—'
    $('reserve').textContent = me.reserve ?? ''
    $('weapon-name').textContent = extra.reloading ? 'Reloading' : (extra.weaponName || '')
    const meleeLabel = document.querySelector('.keycap.melee em')
    if (meleeLabel && extra.meleeName) meleeLabel.textContent = extra.meleeName
    const gadget = $('gadget')
    if (gadget) {
      const gcd = me.gadgetCd || 0
      $('gadget-cd').textContent = gcd > 0.05 ? gcd.toFixed(1) : ''
      gadget.classList.toggle('ready', gcd <= 0.05 && me.alive)
      $('gadget-name').textContent = extra.gadgetName || 'Gadget'
    }
    $('room-pill').textContent = snap.code ? `Room ${snap.code} · second tab can join` : ''
    $('cross').classList.toggle('wide', extra.wide)
    document.body.classList.toggle('dead', !me.alive)
    $('vignette').style.opacity = String(Math.max(extra.hurt || 0, me.alive && hp / max < 0.28 ? 0.45 : 0))
    const buffs = $('buffs')
    buffs.innerHTML = ''
    for (const id of me.buffs || []) {
      const pix = PIXELS[id] || (id === 'brace' ? { name: 'Brace', color: '#9ecbff' } : null)
      if (!pix) continue
      const el = document.createElement('div')
      el.className = 'buff'
      el.textContent = pix.name
      el.style.borderColor = pix.color
      el.style.color = pix.color
      buffs.appendChild(el)
    }
    const obj = $('objectives')
    obj.innerHTML = ''
    if (snap.mode === 'tdm') {
      obj.innerHTML = `<div class="obj ally"><b>Kills</b><div>${Math.floor(snap.score[mine])} / ${snap.goal}</div></div>`
    } else if (snap.mode === 'oddball') {
      obj.innerHTML = `<div class="obj ${snap.relic?.holder ? 'hot' : ''}"><b>Relic</b><div>${snap.relic?.holder ? 'Held' : 'Loose'}</div></div>`
    } else if (snap.mode === 'gungame') {
      obj.innerHTML = `<div class="obj ally"><b>Ladder</b><div>${me.tier || 0} / ${snap.goal}</div></div>`
    } else if (snap.mode === 'drift') {
      obj.innerHTML = `<div class="obj hot"><b>Zone</b><div>Moving</div></div>`
    } else if (snap.mode === 'tags') {
      const loose = (snap.tags || []).length
      obj.innerHTML = `<div class="obj ${loose ? 'hot' : ''}"><b>Tags</b><div>${loose} loose</div></div>`
    } else if (snap.mode === 'hunt') {
      const mark = (snap.players || []).find((p) => p.hunted)
      obj.innerHTML = `<div class="obj hot"><b>Hunt</b><div>${mark ? mark.name : '—'}</div></div>`
    }
    for (const point of snap.points || []) {
      const row = document.createElement('div')
      const ownedByUs = point.owner === mine || point.holder === mine
      const ownedByThem = point.owner === (mine ^ 1) || (point.holder === (mine ^ 1))
      row.className = `obj ${point.contested ? 'hot' : ownedByUs ? 'ally' : ownedByThem ? 'enemy' : ''}`
      const label = point.id === 'B' && snap.mode === 'koth' ? 'Hill' : point.id
      const cap = point.contested ? 1 : point.holder === mine || point.owner === mine ? 1 : point.cap || 0
      row.innerHTML = `<b>${label}</b><div><div class="meter"><i style="width:${Math.round(cap * 100)}%"></i></div></div>`
      obj.appendChild(row)
    }
    const now = performance.now()
    for (let i = feedItems.length - 1; i >= 0; i--) if (feedItems[i].until < now) feedItems.splice(i, 1)
    feed.innerHTML = feedItems.slice(-5).map((item) => `<p>${item.text}</p>`).join('')
    drawMap(snap, me, extra.predicted)
    for (let i = arrows.length - 1; i >= 0; i--) {
      if (arrows[i].until < now) arrows.splice(i, 1)
    }
    $('arrows').innerHTML = arrows.map((a) => `<i class="arrow" style="transform: rotate(${a.ang}rad)"></i>`).join('')
    $('intro').textContent = extra.intro || ''
  }

  function hitMarker(head) {
    const el = document.getElementById('hitmark')
    el.classList.add('on')
    el.classList.toggle('head', !!head)
    clearTimeout(hitMarker._t)
    hitMarker._t = setTimeout(() => el.classList.remove('on', 'head'), 90)
  }

  function hurtFrom(angle) {
    arrows.push({ ang: angle, until: performance.now() + 400 })
  }

  function board(snap, me, show) {
    const el = document.getElementById('board')
    el.hidden = !show || !snap
    if (!show || !snap) return
    const rows = [...snap.players].sort((a, b) => a.team - b.team || b.kills - a.kills)
    document.getElementById('board-body').innerHTML = rows.map((p) => {
      const spec = CHARS[p.character]
      return `<tr class="${p.id === me?.id ? 'me' : ''}"><td>${p.name} · ${spec.name}</td><td>${p.kills}</td><td>${p.deaths}</td><td>${p.damage}</td><td>${Math.round(p.presence)}s</td></tr>`
    }).join('')
  }

  function endScreen(snap, me) {
    const panel = document.getElementById('end')
    const over = snap.phase === 'end'
    panel.hidden = !over
    if (!over) return
    const win = snap.winner === me.team
    const draw = snap.winner === -1 || snap.winner == null
    document.getElementById('end-title').textContent = draw ? 'Draw' : win ? 'Victory' : 'Defeat'
    document.getElementById('end-score').textContent = `${Math.floor(snap.score[me.team])} — ${Math.floor(snap.score[me.team ^ 1])}`
    document.getElementById('end-stats').innerHTML = snap.players.map((p) => `<li>${p.name} · ${p.kills} kills · ${p.deaths} deaths</li>`).join('')
  }

  return { announce, pushFeed, update, hitMarker, hurtFrom, board, endScreen }
}
