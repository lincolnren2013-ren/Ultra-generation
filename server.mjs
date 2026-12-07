import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { BOT_NAMES, CHAR_ORDER, CHARS, DT, MODES } from './src/shared/defs.js'
import { thinkBot } from './src/shared/bots.js'
import {
  createMatch, pushInput, removeFighter, resetMatch, snapshot, spawnFighter, startCountdown, stepMatch,
} from './src/shared/sim.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT) || 5173
const DEV = process.argv.includes('--dev')
const DIST = path.join(__dirname, 'dist')
const MAX_SOCKETS = 160
const MAX_PAYLOAD = 8 * 1024
const MAX_MESSAGES_PER_SEC = 120
const rooms = new Map()
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg))
}

function cleanName(name) {
  const s = String(name || 'Runner').replace(/[^\w \-'.]/g, '').trim().slice(0, 16)
  return s || 'Runner'
}

function makeCode() {
  let code = ''
  for (let i = 0; i < 4; i++) code += ALPHA[(Math.random() * ALPHA.length) | 0]
  return rooms.has(code) ? makeCode() : code
}

function makeRoom(mode) {
  const code = makeCode()
  const match = createMatch(Object.hasOwn(MODES, mode) ? mode : 'koth')
  match.think = thinkBot
  const room = {
    code,
    match,
    clients: new Map(),
    paused: new Set(),
    hostId: null,
    nextId: 1,
    botName: 0,
  }
  rooms.set(code, room)
  return room
}

function roster(room) {
  return [...room.match.players.values()].map((p) => ({
    id: p.id,
    name: p.name,
    team: p.team,
    character: p.character,
    bot: p.isBot ? 1 : 0,
  }))
}

function broadcastLobby(room) {
  const base = {
    t: 'lobby',
    code: room.code,
    mode: room.match.mode,
    phase: room.match.phase,
    hostId: room.hostId,
    players: roster(room),
  }
  for (const client of room.clients.values()) send(client.ws, { ...base, selfId: client.id })
}

function broadcastState(room) {
  if (room.match.phase === 'lobby') {
    broadcastLobby(room)
    return
  }
  const snap = snapshot(room.match, null)
  snap.code = room.code
  snap.hostId = room.hostId
  for (const client of room.clients.values()) send(client.ws, { ...snap, selfId: client.id })
}

function teamForHuman(room) {
  const humans = [...room.match.players.values()].filter((p) => !p.isBot)
  const a = humans.filter((p) => p.team === 0).length
  const b = humans.filter((p) => p.team === 1).length
  if (a + b >= 4) return -1
  return a <= b ? 0 : 1
}

function removeBot(room, team) {
  const bots = [...room.match.players.values()].filter((p) => p.isBot && p.team === team)
  if (!bots.length) return false
  removeFighter(room.match, bots[bots.length - 1].id)
  return true
}

function fillBots(room) {
  for (const team of [0, 1]) {
    const members = () => [...room.match.players.values()].filter((p) => p.team === team)
    while (members().length < 2) {
      const taken = new Set([...room.match.players.values()].map((p) => p.character))
      let character = CHAR_ORDER.find((id) => !taken.has(id))
      if (!character) character = CHAR_ORDER[members().length % CHAR_ORDER.length]
      const name = BOT_NAMES[room.botName % BOT_NAMES.length]
      room.botName += 1
      spawnFighter(room.match, {
        id: `b${room.match.botSerial++}`,
        name,
        team,
        character,
        isBot: true,
      })
    }
  }
}

function detach(ws) {
  const code = ws.roomCode
  const room = code && rooms.get(code)
  if (!room) return
  const id = ws.playerId
  room.clients.delete(id)
  room.paused.delete(id)
  if (room.match.players.has(id)) removeFighter(room.match, id)
  if (room.hostId === id) room.hostId = room.clients.keys().next().value || null
  ws.roomCode = null
  ws.playerId = null
  if (room.clients.size === 0) {
    setTimeout(() => {
      const live = rooms.get(code)
      if (live && live.clients.size === 0) rooms.delete(code)
    }, 12000)
    return
  }
  if (room.match.phase === 'lobby') broadcastLobby(room)
  else fillBots(room)
}

function addHuman(room, ws, msg) {
  const team = teamForHuman(room)
  if (team < 0) return { error: 'Room is full.' }
  const count = [...room.match.players.values()].filter((p) => p.team === team).length
  if (count >= 2 && !removeBot(room, team)) return { error: 'Room is full.' }
  const character = Object.hasOwn(CHARS, msg.character) ? msg.character : 'vesper'
  const id = `p${room.nextId++}`
  const fighter = spawnFighter(room.match, {
    id,
    name: cleanName(msg.name),
    team,
    character,
    isBot: false,
  })
  room.clients.set(id, { id, ws })
  ws.playerId = id
  ws.roomCode = room.code
  if (!room.hostId) room.hostId = id
  return { fighter }
}

function begin(room) {
  fillBots(room)
  startCountdown(room.match, 3.2)
  broadcastState(room)
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.fbx': 'application/octet-stream',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
}

function contentType(file) {
  return MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
}

function fileInDist(rel) {
  const root = path.resolve(DIST)
  const file = path.resolve(root, rel)
  if (file !== root && !file.startsWith(root + path.sep)) return null
  return file
}

function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.end('method not allowed')
    return
  }
  let pathname = '/'
  try { pathname = new URL(req.url || '/', 'http://localhost').pathname } catch {
    res.statusCode = 400
    res.end('bad request')
    return
  }
  let rel
  try { rel = decodeURIComponent(pathname) } catch {
    res.statusCode = 400
    res.end('bad request')
    return
  }
  rel = rel.replace(/^\/+/, '')
  if (!rel || rel.endsWith('/')) rel += 'index.html'
  if (rel.split('/').includes('..')) {
    res.statusCode = 403
    res.end('forbidden')
    return
  }
  const file = fileInDist(rel)
  if (!file) {
    res.statusCode = 403
    res.end('forbidden')
    return
  }
  fs.stat(file, (err, stat) => {
    const ext = path.extname(rel)
    const target = !err && stat.isFile() ? file : (!ext ? path.join(DIST, 'index.html') : null)
    if (!target) {
      res.statusCode = 404
      res.end('not found')
      return
    }
    fs.stat(target, (targetErr, targetStat) => {
      if (targetErr || !targetStat.isFile()) {
        res.statusCode = 404
        res.end('not found')
        return
      }
      res.setHeader('Content-Type', contentType(target))
      res.setHeader('Content-Length', targetStat.size)
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      fs.createReadStream(target).pipe(res)
    })
  })
}

function knownMessage(ws, msg) {
  if ((msg.t === 'create' || msg.t === 'join') && msg.character != null && !Object.hasOwn(CHARS, msg.character)) {
    send(ws, { t: 'error', message: 'Unknown character.' })
    return false
  }
  if (msg.t === 'create' && msg.mode != null && !Object.hasOwn(MODES, msg.mode)) {
    send(ws, { t: 'error', message: 'Unknown mode.' })
    return false
  }
  return true
}

function allowMessage(ws) {
  const now = Date.now()
  if (!ws.rateStart || now - ws.rateStart >= 1000) {
    ws.rateStart = now
    ws.rateCount = 0
  }
  ws.rateCount += 1
  return ws.rateCount <= MAX_MESSAGES_PER_SEC
}

function hostName(value) {
  if (typeof value !== 'string' || !value) return ''
  const first = value.split(',')[0].trim()
  try {
    return new URL(first.includes('://') ? first : `http://${first}`).hostname
  } catch {
    return ''
  }
}

function originAllowed(req) {
  const origin = req.headers.origin
  if (typeof origin !== 'string' || !origin) return false
  let name = ''
  try { name = new URL(origin).hostname } catch { return false }
  if (!name) return false
  const forwarded = req.headers['x-forwarded-host']
  return name === hostName(req.headers.host) || name === hostName(forwarded)
}

const httpServer = http.createServer()
const hosted = process.env.VERCEL === '1'
const isEntry = !hosted && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isEntry && DEV) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    root: __dirname,
    server: { middlewareMode: true, hmr: false },
    appType: 'spa',
  })
  httpServer.on('request', (req, res) => {
    vite.middlewares(req, res, () => {
      res.statusCode = 404
      res.end('not found')
    })
  })
} else if (isEntry) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('Missing dist/index.html. Run npm run build first.')
    process.exit(1)
  }
  httpServer.on('request', serveStatic)
} else {
  httpServer.on('request', (_req, res) => {
    res.statusCode = 426
    res.setHeader('Connection', 'Upgrade')
    res.setHeader('Upgrade', 'websocket')
    res.end('Expected a WebSocket upgrade')
  })
}

function refuseUpgrade(socket) {
  if (socket.writable) socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
  socket.destroy()
}

const wss = new WebSocketServer({
  noServer: true,
  perMessageDeflate: false,
  maxPayload: MAX_PAYLOAD,
})
httpServer.on('upgrade', (req, socket, head) => {
  let pathname = '/'
  try { pathname = new URL(req.url || '/', 'http://localhost').pathname } catch {
    refuseUpgrade(socket)
    return
  }
  const socketPath = !isEntry || !pathname || pathname === '/' || pathname.endsWith('/ws')
  if (!socketPath || !originAllowed(req) || wss.clients.size >= MAX_SOCKETS) {
    refuseUpgrade(socket)
    return
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
})

wss.on('connection', (ws) => {
  ws.on('message', (data) => {
    try { onSocketMessage(ws, data) } catch (err) { console.error(err) }
  })
  ws.on('close', () => detach(ws))
  ws.on('error', () => detach(ws))
})

function onSocketMessage(ws, data) {
    if (!allowMessage(ws)) return
    let msg
    try { msg = JSON.parse(data.toString()) } catch { return }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return
    if (!knownMessage(ws, msg)) return
    if (msg.t === 'ping') {
      send(ws, { t: 'pong', at: msg.at })
      return
    }
    if (msg.t === 'create' || msg.t === 'join') {
      if (ws.roomCode) detach(ws)
    }
    if (msg.t === 'create') {
      if (rooms.size > 40) {
        send(ws, { t: 'error', message: 'The server is hosting too many rooms.' })
        return
      }
      const room = makeRoom(msg.mode)
      const added = addHuman(room, ws, msg)
      if (added.error) {
        rooms.delete(room.code)
        send(ws, { t: 'error', message: added.error })
        return
      }
      if (msg.quick) begin(room)
      else broadcastLobby(room)
      return
    }
    if (msg.t === 'join') {
      const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
      const room = rooms.get(code)
      if (!room) {
        send(ws, { t: 'error', message: 'No room with that code.' })
        return
      }
      const added = addHuman(room, ws, msg)
      if (added.error) {
        send(ws, { t: 'error', message: added.error })
        return
      }
      if (room.match.phase === 'lobby') broadcastLobby(room)
      else broadcastState(room)
      return
    }
    const room = rooms.get(ws.roomCode)
    if (!room) return
    const player = room.match.players.get(ws.playerId)
    if (!player) return
    if (msg.t === 'input') {
      pushInput(player, msg)
      return
    }
    if (msg.t === 'pause') {
      if (msg.paused) room.paused.add(player.id)
      else room.paused.delete(player.id)
      return
    }
    if (msg.t === 'start' && room.match.phase === 'lobby' && player.id === room.hostId) {
      begin(room)
      return
    }
    if (msg.t === 'rematch' && room.match.phase === 'end') {
      for (const id of [...room.match.players.keys()]) {
        const p = room.match.players.get(id)
        if (p?.isBot) removeFighter(room.match, id)
      }
      fillBots(room)
      resetMatch(room.match)
      broadcastState(room)
      return
    }
    if (msg.t === 'leave') detach(ws)
}

let acc = 0
let last = Date.now()
setInterval(() => {
  const now = Date.now()
  acc += Math.min(0.1, (now - last) / 1000)
  last = now
  let steps = 0
  while (acc >= DT && steps < 6) {
    for (const room of rooms.values()) {
      if (room.match.phase === 'lobby' || room.match.phase === 'end') continue
      const humans = [...room.clients.keys()]
      const allPaused = humans.length > 0 && humans.every((id) => room.paused.has(id))
      if (allPaused) continue
      try { stepMatch(room.match, DT) } catch (err) { console.error(err) }
    }
    acc -= DT
    steps++
  }
}, 8)

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.clients.size === 0) continue
    if (room.match.phase === 'lobby') continue
    try { broadcastState(room) } catch (err) { console.error(err) }
  }
}, 50)

if (isEntry) {
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ultra Generation  http://localhost:${PORT}`)
  })
}

export { httpServer as gameServer }
