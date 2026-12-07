/** Shared balance, map, and kit data for Ultra Generation. */

export const DT = 1 / 60
export const RADIUS = 0.34
export const HEIGHT = 1.72
export const CROUCH_H = 1.06
export const EYE = 1.56
export const CROUCH_EYE = 0.9
export const MAP_SCALE = 1.8
export const STEP = 0.48 * MAP_SCALE
export const GRAVITY = 20.5
export const JUMP_V = 7.05
export const TEAM_SIZE = 2
export const ROSTER = 4

export const CHAR_ORDER = ['vesper', 'gaff', 'sable', 'nyx', 'quill', 'holt']

export const WEAPONS = {
  smg: {
    id: 'smg',
    name: 'Wisp',
    cat: 'SMG',
    audio: 'smg',
    kind: 'auto',
    damage: 11,
    pellets: 1,
    interval: 0.105,
    mag: 28,
    reserve: 112,
    reload: 1.45,
    spread: 0.014,
    range: 64,
    falloffStart: 14,
    falloffEnd: 36,
    falloffMin: 0.5,
    hs: 1.25,
    recoil: 0.46,
    recoilYaw: 0.2,
    recover: 6.2,
    prefer: 11,
  },
  shot: {
    id: 'shot',
    name: 'Bramble',
    cat: 'Shotgun',
    audio: 'shot',
    kind: 'auto',
    damage: 9,
    pellets: 8,
    interval: 0.78,
    mag: 6,
    reserve: 24,
    reload: 2.05,
    spread: 0.09,
    range: 22,
    falloffStart: 3.5,
    falloffEnd: 11,
    falloffMin: 0.18,
    hs: 1.1,
    recoil: 1.7,
    recoilYaw: 0.28,
    recover: 4.6,
    prefer: 7,
  },
  ar: {
    id: 'ar',
    name: 'Kiln',
    cat: 'Rifle',
    audio: 'rifle',
    kind: 'auto',
    damage: 16,
    pellets: 1,
    interval: 0.16,
    mag: 24,
    reserve: 96,
    reload: 1.7,
    spread: 0.009,
    range: 72,
    falloffStart: 18,
    falloffEnd: 44,
    falloffMin: 0.72,
    hs: 1.25,
    recoil: 0.72,
    recoilYaw: 0.07,
    recover: 8,
    prefer: 16,
  },
  dmr: {
    id: 'dmr',
    name: 'Sliver',
    cat: 'DMR',
    audio: 'dmr',
    kind: 'auto',
    damage: 36,
    pellets: 1,
    interval: 0.46,
    mag: 10,
    reserve: 40,
    reload: 1.75,
    spread: 0.0035,
    range: 84,
    falloffStart: 26,
    falloffEnd: 58,
    falloffMin: 0.88,
    hs: 1.28,
    recoil: 1.2,
    recoilYaw: 0.02,
    recover: 9,
    prefer: 22,
  },
  pistol: {
    id: 'pistol', name: 'Flick', cat: 'Sidearm', audio: 'side', kind: 'auto',
    damage: 22, pellets: 1, interval: 0.24, mag: 12, reserve: 48, reload: 1.25,
    spread: 0.012, range: 46, falloffStart: 12, falloffEnd: 32, falloffMin: 0.55,
    hs: 1.35, recoil: 0.7, recoilYaw: 0.12, recover: 7, prefer: 9,
  },
  sting: {
    id: 'sting', name: 'Sting', cat: 'Sidearm', audio: 'side', kind: 'auto',
    damage: 16, pellets: 1, interval: 0.16, mag: 10, reserve: 40, reload: 1.35,
    spread: 0.007, range: 42, falloffStart: 14, falloffEnd: 34, falloffMin: 0.6,
    hs: 1.4, recoil: 0.55, recoilYaw: 0.06, recover: 8, prefer: 11,
  },
  needle: {
    id: 'needle', name: 'Needle', cat: 'SMG', audio: 'smg', kind: 'auto',
    damage: 9, pellets: 1, interval: 0.055, mag: 36, reserve: 108, reload: 1.5,
    spread: 0.022, range: 40, falloffStart: 10, falloffEnd: 26, falloffMin: 0.42,
    hs: 1.2, recoil: 0.32, recoilYaw: 0.22, recover: 5.5, prefer: 8,
  },
  burst: {
    id: 'burst', name: 'Lattice', cat: 'Rifle', audio: 'rifle', kind: 'burst', burst: 3, burstGap: 0.048,
    damage: 15, pellets: 1, interval: 0.42, mag: 24, reserve: 72, reload: 1.6,
    spread: 0.008, range: 64, falloffStart: 16, falloffEnd: 40, falloffMin: 0.7,
    hs: 1.22, recoil: 0.5, recoilYaw: 0.05, recover: 7.5, prefer: 15,
  },
  semi: {
    id: 'semi', name: 'Longline', cat: 'Rifle', audio: 'dmr', kind: 'auto',
    damage: 28, pellets: 1, interval: 0.34, mag: 12, reserve: 48, reload: 1.7,
    spread: 0.0045, range: 78, falloffStart: 22, falloffEnd: 52, falloffMin: 0.8,
    hs: 1.3, recoil: 1.05, recoilYaw: 0.03, recover: 8.5, prefer: 20,
  },
  scatter: {
    id: 'scatter', name: 'Scatter', cat: 'Shotgun', audio: 'shot', kind: 'auto',
    damage: 5, pellets: 10, interval: 0.98, mag: 5, reserve: 20, reload: 2.2,
    spread: 0.11, range: 18, falloffStart: 4, falloffEnd: 12, falloffMin: 0.18,
    hs: 1.08, recoil: 1.9, recoilYaw: 0.3, recover: 4, prefer: 5,
  },
  lmg: {
    id: 'lmg', name: 'Harrow', cat: 'Heavy', audio: 'heavy', kind: 'auto',
    damage: 11, pellets: 1, interval: 0.086, mag: 54, reserve: 108, reload: 2.6,
    spread: 0.02, range: 62, falloffStart: 16, falloffEnd: 40, falloffMin: 0.62,
    hs: 1.15, recoil: 0.55, recoilYaw: 0.16, recover: 4.2, prefer: 13,
  },
  cannon: {
    id: 'cannon', name: 'Ramrod', cat: 'Heavy', audio: 'heavy', kind: 'auto',
    damage: 42, pellets: 1, interval: 0.9, mag: 4, reserve: 16, reload: 2.3,
    spread: 0.011, range: 56, falloffStart: 12, falloffEnd: 34, falloffMin: 0.5,
    hs: 1.15, recoil: 2.1, recoilYaw: 0.08, recover: 3.5, prefer: 12,
  },
  glassbow: {
    id: 'glassbow', name: 'Glassbow', cat: 'Secret', audio: 'dmr', kind: 'auto',
    damage: 30, pellets: 1, interval: 0.62, mag: 1, reserve: 36, reload: 0.85,
    spread: 0.0016, range: 90, falloffStart: 40, falloffEnd: 80, falloffMin: 0.92,
    hs: 1.45, recoil: 1.15, recoilYaw: 0.01, recover: 9, prefer: 24,
  },
  whisper: {
    id: 'whisper', name: 'Whisper', cat: 'Secret', audio: 'smg', kind: 'auto',
    damage: 13, pellets: 1, interval: 0.11, mag: 16, reserve: 64, reload: 1.35,
    spread: 0.012, range: 78, falloffStart: 24, falloffEnd: 56, falloffMin: 0.8,
    hs: 1.32, recoil: 0.28, recoilYaw: 0.02, recover: 10, prefer: 18,
  },
  riot: {
    id: 'riot', name: 'Riot', cat: 'Secret', audio: 'shot', kind: 'auto',
    damage: 10, pellets: 4, interval: 0.48, mag: 8, reserve: 32, reload: 1.7,
    spread: 0.055, range: 16, falloffStart: 4, falloffEnd: 12, falloffMin: 0.35,
    hs: 1.1, recoil: 1.35, recoilYaw: 0.2, recover: 5, prefer: 6,
  },
  sunspike: {
    id: 'sunspike', name: 'Sunspike', cat: 'Secret', audio: 'heavy', kind: 'auto',
    damage: 48, pellets: 1, interval: 0.9, mag: 5, reserve: 15, reload: 1.5,
    spread: 0.004, range: 70, falloffStart: 18, falloffEnd: 48, falloffMin: 0.75,
    hs: 1.2, recoil: 1.8, recoilYaw: 0.04, recover: 6, prefer: 14,
  },
  halo: {
    id: 'halo', name: 'Halo', cat: 'Secret', audio: 'rifle', kind: 'auto',
    damage: 22, pellets: 1, interval: 0.22, mag: 10, reserve: 40, reload: 1.4,
    spread: 0.003, range: 76, falloffStart: 22, falloffEnd: 52, falloffMin: 0.8,
    hs: 1.25, recoil: 0.62, recoilYaw: 0.03, recover: 8, prefer: 16,
  },
  coil: {
    id: 'coil', name: 'Coil', cat: 'SMG', audio: 'smg', kind: 'auto',
    damage: 9, pellets: 1, interval: 0.09, mag: 32, reserve: 128, reload: 1.4,
    spread: 0.018, range: 52, falloffStart: 12, falloffEnd: 32, falloffMin: 0.48,
    hs: 1.2, recoil: 0.7, recoilYaw: 0.26, recover: 6.2, prefer: 10,
  },
  splinter: {
    id: 'splinter', name: 'Splinter', cat: 'Shotgun', audio: 'shot', kind: 'auto',
    damage: 5, pellets: 6, interval: 0.78, mag: 6, reserve: 24, reload: 1.9,
    spread: 0.07, range: 20, falloffStart: 4, falloffEnd: 13, falloffMin: 0.25,
    hs: 1.1, recoil: 1.5, recoilYaw: 0.22, recover: 4.8, prefer: 6,
  },
  lance: {
    id: 'lance', name: 'Lance', cat: 'DMR', audio: 'dmr', kind: 'auto',
    damage: 24, pellets: 1, interval: 0.42, mag: 10, reserve: 40, reload: 1.7,
    spread: 0.0032, range: 86, falloffStart: 28, falloffEnd: 60, falloffMin: 0.86,
    hs: 1.26, recoil: 1.15, recoilYaw: 0.02, recover: 9, prefer: 24,
  },
  breaker: {
    id: 'breaker', name: 'Breaker', cat: 'Heavy', audio: 'heavy', kind: 'auto',
    damage: 15, pellets: 1, interval: 0.16, mag: 28, reserve: 84, reload: 2.1,
    spread: 0.012, range: 58, falloffStart: 14, falloffEnd: 36, falloffMin: 0.6,
    hs: 1.16, recoil: 0.9, recoilYaw: 0.1, recover: 5.2, prefer: 13,
  },
}

export const MELEES = {
  filament: { id: 'filament', name: 'Filament', damage: 42, range: 2.2, arc: 0.95, cd: 0.42, lunge: 6.5 },
  hookblade: { id: 'hookblade', name: 'Hookblade', damage: 58, range: 2.75, arc: 1.05, cd: 0.55, lunge: 5.2 },
  ram: { id: 'ram', name: 'Ram', damage: 64, range: 2.3, arc: 0.9, cd: 0.7, lunge: 4.2 },
  spine: { id: 'spine', name: 'Spine', damage: 48, range: 2.1, arc: 0.85, cd: 0.48, lunge: 4.5 },
  baton: { id: 'baton', name: 'Baton', damage: 34, range: 2.45, arc: 1.15, cd: 0.36, lunge: 5.4 },
  cleaver: { id: 'cleaver', name: 'Cleaver', damage: 70, range: 2.15, arc: 0.75, cd: 0.86, lunge: 3.4 },
}

export const GUN_LADDER = ['pistol', 'needle', 'smg', 'scatter', 'shot', 'burst', 'ar', 'semi', 'dmr', 'lmg', 'cannon', 'sting', 'coil', 'splinter', 'lance', 'breaker']

export const CHARS = {
  vesper: {
    id: 'vesper',
    name: 'Vesper',
    role: 'Skirmisher',
    blurb: 'The fastest body in the arena. Blink through a lane, slide-hop the exit, and melt targets up close with the Wisp.',
    hp: 120,
    speed: 8.25,
    air: 1.32,
    color: '#2ee6c7',
    passive: 'Momentum',
    passiveDesc: 'Airtime and slides keep extra speed. A kill grants a short burst of pace.',
    ability: 'Blink',
    abilityKey: 'blink',
    abilityCd: 7.2,
    abilityDesc: 'Teleport a short gap in your move direction. Brief invulnerability. Cannot cross walls.',
    superName: 'Overclock',
    superDesc: 'Eight seconds of sharp speed and a faster Wisp. You are the tempo.',
    weapon: 'smg',
    meleeId: 'filament',
    melee: MELEES.filament,
    gadget: 'Slip',
    gadgetKey: 'slip',
    gadgetCd: 5.2,
    gadgetDesc: 'A shorter blink with no invulnerability. Use it to cut a corner the big blink is saving.',
  },
  gaff: {
    id: 'gaff',
    name: 'Gaff',
    role: 'Grappler',
    blurb: 'A hook changes the map. Reel onto the hill, drag someone off it, and finish with the Bramble.',
    hp: 125,
    speed: 6.45,
    air: 1.05,
    color: '#e8a04a',
    passive: 'Iron Grip',
    passiveDesc: 'Hookblade hits slow the target. Landing one shortens the next grapple.',
    ability: 'Grapple',
    abilityKey: 'grapple',
    abilityCd: 8.6,
    abilityDesc: 'Hook terrain and reel in, or hook an enemy and drag them toward you.',
    superName: 'Rift Chain',
    superDesc: 'A heavy hook. It yanks a foe to your feet, or launches you across the map.',
    weapon: 'shot',
    meleeId: 'hookblade',
    melee: MELEES.hookblade,
    gadget: 'Tug',
    gadgetKey: 'tug',
    gadgetCd: 7.5,
    gadgetDesc: 'Yank a nearby enemy toward you, or fire a short hook if nobody is close.',
  },
  sable: {
    id: 'sable',
    name: 'Sable',
    role: 'Warden',
    blurb: 'Hold the point. The Kiln is steady, the Aegis stops a push, and Seismic clears the plate.',
    hp: 140,
    speed: 5.55,
    air: 0.82,
    color: '#8eacc4',
    passive: 'Bulwark',
    passiveDesc: 'Flat damage reduction that deepens below half health.',
    ability: 'Aegis',
    abilityKey: 'shield',
    abilityCd: 13,
    abilityDesc: 'Plant a barrier that stops enemy fire for a few seconds. You can shoot past it.',
    superName: 'Seismic',
    superDesc: 'A ground shock. Damage, a shove, and a slow around your feet.',
    weapon: 'ar',
    meleeId: 'ram',
    melee: MELEES.ram,
    gadget: 'Brace',
    gadgetKey: 'brace',
    gadgetCd: 11,
    gadgetDesc: 'Plant your weight. A few seconds of extra damage reduction.',
  },
  nyx: {
    id: 'nyx',
    name: 'Nyx',
    role: 'Marksman',
    blurb: 'Make them cross open ground. Stand still and the Sliver tightens. Phase when the lane collapses.',
    hp: 110,
    speed: 6.85,
    air: 1.08,
    color: '#c3b0f0',
    passive: 'Dead Calm',
    passiveDesc: 'Standing still briefly tightens spread and adds damage.',
    ability: 'Phase',
    abilityKey: 'phase',
    abilityCd: 12,
    abilityDesc: 'Slip out of the world. You cannot shoot or capture, and shots pass through you.',
    superName: 'Seraph',
    superDesc: 'For a few seconds the Sliver hits harder, kicks less, and marks every enemy through cover.',
    weapon: 'dmr',
    meleeId: 'spine',
    melee: MELEES.spine,
    gadget: 'Ping',
    gadgetKey: 'ping',
    gadgetCd: 8,
    gadgetDesc: 'Mark enemies in front of you. Your team sees the ring through the fight.',
  },
  quill: {
    id: 'quill',
    name: 'Quill',
    role: 'Skirmisher',
    blurb: 'A narrow frame and a long reach. Shear through a gap, then stitch the lane with the Coil.',
    hp: 115,
    speed: 8.7,
    air: 1.28,
    color: '#d6f27a',
    passive: 'Thread',
    passiveDesc: 'Airtime keeps a little extra speed. Kills shorten the next Shear.',
    ability: 'Shear',
    abilityKey: 'shear',
    abilityCd: 5.4,
    abilityDesc: 'A short, fast dash along your move. Less distance than a blink, ready sooner.',
    superName: 'Volley',
    superDesc: 'A few seconds of sharper speed and a faster Coil.',
    weapon: 'coil',
    meleeId: 'baton',
    melee: MELEES.baton,
    gadget: 'Slip',
    gadgetKey: 'slip',
    gadgetCd: 4.6,
    gadgetDesc: 'An even shorter dash. Use it to change lines while Shear is out.',
  },
  holt: {
    id: 'holt',
    name: 'Holt',
    role: 'Warden',
    blurb: 'Wide shoulders, a slow walk, and the Breaker. Lock the lane, then walk through it.',
    hp: 140,
    speed: 5.2,
    air: 0.78,
    color: '#e07a4a',
    passive: 'Bulkhead',
    passiveDesc: 'Flat damage reduction that deepens below half health.',
    ability: 'Lock',
    abilityKey: 'lock',
    abilityCd: 9.5,
    abilityDesc: 'Brace and slow enemies close enough to touch the plate.',
    superName: 'Siege',
    superDesc: 'A ground shock. Damage, a shove, and a slow around your feet.',
    weapon: 'breaker',
    meleeId: 'ram',
    melee: MELEES.ram,
    gadget: 'Brace',
    gadgetKey: 'brace',
    gadgetCd: 9,
    gadgetDesc: 'Plant and take less damage for a few seconds.',
  },
}

export const PIXELS = {
  swift: { id: 'swift', name: 'Swift', color: '#7dffe8', desc: '+20% move speed' },
  surge: { id: 'surge', name: 'Surge', color: '#ffb15a', desc: '+15% damage' },
  aegis: { id: 'aegis', name: 'Aegis', color: '#9ecbff', desc: '45 shield' },
  mend: { id: 'mend', name: 'Mend', color: '#9dff8a', desc: 'Heal over time' },
  focus: { id: 'focus', name: 'Focus', color: '#e7d2ff', desc: 'Tighter spread' },
}
export const PIXEL_KINDS = ['swift', 'surge', 'aegis', 'mend', 'focus']

export const MODES = {
  koth: {
    id: 'koth',
    name: 'King of the Hill',
    short: 'Hill',
    goal: 150,
    time: 180,
    rate: 1.05,
    capTime: 5,
    points: ['B'],
  },
  dom: {
    id: 'dom',
    name: 'Capture the Point',
    short: 'Domination',
    goal: 220,
    time: 180,
    rate: 6,
    capTime: 1.35,
    points: ['A', 'B', 'C'],
  },
  tdm: {
    id: 'tdm',
    name: 'Team Deathmatch',
    short: 'TDM',
    goal: 20,
    time: 180,
    rate: 0,
    points: [],
  },
  oddball: {
    id: 'oddball',
    name: 'Relic Hold',
    short: 'Oddball',
    goal: 100,
    time: 180,
    rate: 5.5,
    points: [],
  },
  gungame: {
    id: 'gungame',
    name: 'Gun Game',
    short: 'Gun Game',
    goal: GUN_LADDER.length,
    time: 180,
    rate: 0,
    points: [],
  },
  drift: {
    id: 'drift',
    name: 'Moving Hill',
    short: 'Drift',
    goal: 160,
    time: 180,
    rate: 7,
    points: [],
  },
  tags: {
    id: 'tags',
    name: 'Confirm the tag',
    short: 'Tags',
    goal: 15,
    time: 180,
    rate: 0,
    points: [],
  },
  hunt: {
    id: 'hunt',
    name: 'Mark is worth two',
    short: 'Hunt',
    goal: 16,
    time: 180,
    rate: 0,
    points: [],
  },
}

export const ARMORY = [
  { id: 'a1', x: -8.6, z: 5.6, y: 0, gun: 'pistol' },
  { id: 'a2', x: 8.6, z: -5.6, y: 0, gun: 'lmg' },
  { id: 'a3', x: -2.4, z: -11.3, y: 0, gun: 'burst' },
  { id: 'a4', x: 2.4, z: 11.3, y: 0, gun: 'cannon' },
  { id: 'a5', x: -9.4, z: 7.7, y: 0, gun: 'needle' },
  { id: 'a6', x: 9.4, z: -7.7, y: 0, gun: 'semi' },
  { id: 'm1', x: -6.4, z: 7.2, y: 0, melee: 'baton' },
  { id: 'm2', x: 6.4, z: -7.2, y: 0, melee: 'cleaver' },
  { id: 'a7', x: -3.2, z: 12.2, y: 0, gun: 'coil' },
  { id: 'a8', x: 3.2, z: -12.2, y: 0, gun: 'lance' },
  { id: 'a9', x: 12.2, z: 3.4, y: 0, gun: 'splinter' },
  { id: 'a10', x: -12.2, z: -3.4, y: 0, gun: 'breaker' },
]

function box(minX, minY, minZ, maxX, maxY, maxZ, tag) {
  return { minX, minY, minZ, maxX, maxY, maxZ, tag }
}

const H = 4.5
const HILL = 1.12

export const BOXES = [
  box(-19.4, 0, -17.2, 19.4, H, -15.15, 'wall'),
  box(-19.4, 0, 15.15, 19.4, H, 17.2, 'wall'),
  box(-19.5, 0, -15.15, -17.95, H, 15.15, 'wall'),
  box(17.95, 0, -15.15, 19.5, H, 15.15, 'wall'),

  box(-14.7, 0, -6.3, -13.45, 2.65, -1.25, 'cover'),
  box(-14.7, 0, 1.25, -13.45, 2.65, 6.3, 'cover'),
  box(13.45, 0, -6.3, 14.7, 2.65, -1.25, 'cover'),
  box(13.45, 0, 1.25, 14.7, 2.65, 6.3, 'cover'),

  box(-4.5, 0, -4.5, 4.5, HILL, 4.5, 'hill'),
  box(-1.15, HILL, -1.15, 1.15, 3.35, 1.15, 'pillar'),
  box(6.5, 0, -3.35, 8.05, 0.37, 3.35, 'stair'),
  box(5.1, 0, -3.35, 6.65, 0.74, 3.35, 'stair'),
  box(4.35, 0, -3.35, 5.25, HILL, 3.35, 'stair'),
  box(-8.05, 0, -3.35, -6.5, 0.37, 3.35, 'stair'),
  box(-6.65, 0, -3.35, -5.1, 0.74, 3.35, 'stair'),
  box(-5.25, 0, -3.35, -4.35, HILL, 3.35, 'stair'),
  box(-3.35, 0, 6.5, 3.35, 0.37, 8.05, 'stair'),
  box(-3.35, 0, 5.1, 3.35, 0.74, 6.65, 'stair'),
  box(-3.35, 0, 4.35, 3.35, HILL, 5.25, 'stair'),
  box(-3.35, 0, -8.05, 3.35, 0.37, -6.5, 'stair'),
  box(-3.35, 0, -6.65, 3.35, 0.74, -5.1, 'stair'),
  box(-3.35, 0, -5.25, 3.35, HILL, -4.35, 'stair'),

  box(-12.35, 0, 2.15, -10.65, 1.18, 6.35, 'cover'),
  box(10.65, 0, -6.35, 12.35, 1.18, -2.15, 'cover'),
  box(-6.9, 0, -11.7, -4.5, 1.16, -10.25, 'cover'),
  box(4.7, 0, -12.5, 6.45, 2.4, -10.75, 'pillar'),
  box(4.5, 0, 10.25, 6.9, 1.16, 11.7, 'cover'),
  box(-6.45, 0, 10.75, -4.7, 2.4, 12.5, 'pillar'),
  box(-6.15, 0, -6.45, -4.65, 2.45, -4.85, 'pillar'),
  box(4.65, 0, 4.85, 6.15, 2.45, 6.45, 'pillar'),

  box(-15.15, 0, -13.7, -13.55, 1.32, -7.15, 'cover'),
  box(-13.55, 0, -13.7, -8.75, 1.32, -12.15, 'cover'),
  box(13.55, 0, 7.15, 15.15, 1.32, 13.7, 'cover'),
  box(8.75, 0, 12.15, 13.55, 1.32, 13.7, 'cover'),

  box(-11.5, 3.5, -0.16, 11.5, 4.05, 0.16, 'truss'),
  box(-0.16, 3.5, -10.2, 0.16, 4.05, 10.2, 'truss'),
]

export const POINTS = {
  A: { id: 'A', x: -11.0, z: -9.55, y: 0, r: 3.05, yTol: 2.4 },
  B: { id: 'B', x: 0, z: 0, y: HILL, r: 4.15, yTol: 2.6, yMin: 0.68 },
  C: { id: 'C', x: 11.0, z: 9.55, y: 0, r: 3.05, yTol: 2.4 },
}

export const PIXEL_PADS = [
  { id: 'p1', x: -15.1, z: 9.1, y: 0 },
  { id: 'p2', x: 15.1, z: -9.1, y: 0 },
  { id: 'p3', x: -5.6, z: 9.35, y: 0 },
  { id: 'p4', x: 5.6, z: -9.35, y: 0 },
  { id: 'p5', x: 0, z: 0, y: HILL },
]

export const SPAWNS = [
  [
    { x: -16.35, y: 0, z: -0.72, yaw: -Math.PI / 2 },
    { x: -16.35, y: 0, z: 0.72, yaw: -Math.PI / 2 },
  ],
  [
    { x: 16.35, y: 0, z: -0.72, yaw: Math.PI / 2 },
    { x: 16.35, y: 0, z: 0.72, yaw: Math.PI / 2 },
  ],
]

export const WAYPOINTS = [
  { id: 'as1', x: -16.35, z: -0.72, y: 0 },
  { id: 'as2', x: -16.35, z: 0.72, y: 0 },
  { id: 'dw', x: -16.2, z: 0, y: 0 },
  { id: 'ad', x: -12.3, z: 0, y: 0 },
  { id: 'ap', x: -11.0, z: -9.55, y: 0 },
  { id: 'aw', x: -15.05, z: 9.2, y: 0 },
  { id: 'nw', x: -6.4, z: -13.15, y: 0 },
  { id: 'sw', x: -8.1, z: 13.05, y: 0 },
  { id: 'mw', x: -9.4, z: -4.2, y: 0 },
  { id: 'hw', x: -9.15, z: 0.1, y: 0 },
  { id: 'hn', x: 0.1, z: -9.25, y: 0 },
  { id: 'hs', x: -0.1, z: 9.25, y: 0 },
  { id: 'top', x: 0, z: 2.45, y: HILL },
  { id: 'topN', x: 0, z: -2.45, y: HILL },
  { id: 'topW', x: -2.55, z: 0, y: HILL },
  { id: 'topE', x: 2.55, z: 0, y: HILL },
  { id: 'he', x: 9.15, z: -0.1, y: 0 },
  { id: 'ne', x: 6.4, z: -13.15, y: 0 },
  { id: 'se', x: 8.1, z: 13.05, y: 0 },
  { id: 'me', x: 9.4, z: 4.2, y: 0 },
  { id: 'cp', x: 11.0, z: 9.55, y: 0 },
  { id: 'bd', x: 12.3, z: 0, y: 0 },
  { id: 'de', x: 16.2, z: 0, y: 0 },
  { id: 'bs1', x: 16.35, z: -0.72, y: 0 },
  { id: 'bs2', x: 16.35, z: 0.72, y: 0 },
]

for (const b of BOXES) {
  b.minX *= MAP_SCALE
  b.minY *= MAP_SCALE
  b.minZ *= MAP_SCALE
  b.maxX *= MAP_SCALE
  b.maxY *= MAP_SCALE
  b.maxZ *= MAP_SCALE
}
for (const pt of Object.values(POINTS)) {
  pt.x *= MAP_SCALE
  pt.y *= MAP_SCALE
  pt.z *= MAP_SCALE
  pt.r *= MAP_SCALE
  if (pt.yTol != null) pt.yTol *= MAP_SCALE
  if (pt.yMin != null) pt.yMin *= MAP_SCALE
}
for (const pad of PIXEL_PADS) {
  pad.x *= MAP_SCALE
  pad.y *= MAP_SCALE
  pad.z *= MAP_SCALE
}
for (const pad of ARMORY) {
  pad.x *= MAP_SCALE
  pad.y *= MAP_SCALE
  pad.z *= MAP_SCALE
}
for (const team of SPAWNS) {
  for (const s of team) {
    s.x *= MAP_SCALE
    s.y *= MAP_SCALE
    s.z *= MAP_SCALE
  }
}
for (const w of WAYPOINTS) {
  w.x *= MAP_SCALE
  w.y *= MAP_SCALE
  w.z *= MAP_SCALE
}

export const LINKS = [
  ['as1', 'dw'], ['as2', 'dw'], ['dw', 'ad'],
  ['ad', 'ap'], ['ad', 'aw'], ['ad', 'hw'], ['ad', 'mw'],
  ['ap', 'nw'], ['ap', 'mw'],
  ['aw', 'sw'], ['aw', 'hw'],
  ['nw', 'hn'], ['nw', 'mw'],
  ['sw', 'hs'],
  ['mw', 'hw'], ['mw', 'hn'],
  ['hw', 'topW'], ['hn', 'topN'], ['hs', 'top'], ['he', 'topE'],
  ['topW', 'top'], ['topW', 'topN'], ['topE', 'top'], ['topE', 'topN'],
  ['he', 'bd'], ['he', 'ne'], ['he', 'me'],
  ['hn', 'ne'],
  ['hs', 'se'], ['hs', 'me'],
  ['se', 'cp'],
  ['cp', 'bd'], ['cp', 'me'],
  ['me', 'he'],
  ['bd', 'de'],
  ['de', 'bs1'], ['de', 'bs2'],
]

export const BOT_NAMES = ['Moth', 'Pike', 'Quarry', 'Ivo', 'Nim', 'Jute', 'Hale', 'Bram', 'Cinder', 'Wick']

export function blankInput(yaw = 0, pitch = 0) {
  return {
    seq: 0,
    forward: 0,
    strafe: 0,
    jump: false,
    slide: false,
    fire: false,
    aim: false,
    reload: false,
    ability: false,
    gadget: false,
    melee: false,
    super: false,
    yaw,
    pitch,
  }
}
