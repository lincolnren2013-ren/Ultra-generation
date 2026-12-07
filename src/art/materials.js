import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

function canvasTex(draw, size, colorSpace) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  tex.colorSpace = colorSpace
  return tex
}

function speckle(g, s, n, alpha) {
  for (let i = 0; i < n; i++) {
    const v = 30 + Math.random() * 200
    g.fillStyle = `rgba(${v},${v - 6},${v - 12},${alpha})`
    const w = 1 + Math.random() * 2.4
    g.fillRect(Math.random() * s, Math.random() * s, w, w * (0.35 + Math.random() * 0.8))
  }
}

function concreteAlbedo(g, s) {
  g.fillStyle = '#d8d0c2'
  g.fillRect(0, 0, s, s)
  speckle(g, s, 2800, 0.28)
  g.strokeStyle = '#5c564c'
  g.lineWidth = 10
  g.strokeRect(5, 5, s - 10, s - 10)
  g.strokeStyle = 'rgba(255,248,236,0.28)'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(18, s * 0.33)
  g.lineTo(s - 22, s * 0.31)
  g.moveTo(s * 0.62, 16)
  g.lineTo(s * 0.58, s - 18)
  g.stroke()
  g.fillStyle = 'rgba(72,48,32,0.2)'
  g.beginPath()
  g.ellipse(s * 0.28, s * 0.7, s * 0.16, s * 0.05, 0.4, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(30,28,24,0.22)'
  g.fillRect(s * 0.55, s * 0.22, 16, 5)
}

function concreteBump(g, s) {
  g.fillStyle = '#8d8d8d'
  g.fillRect(0, 0, s, s)
  speckle(g, s, 900, 0.45)
  g.strokeStyle = '#1a1a1a'
  g.lineWidth = 14
  g.strokeRect(4, 4, s - 8, s - 8)
  g.strokeStyle = '#c8c8c8'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(20, s * 0.33)
  g.lineTo(s - 20, s * 0.31)
  g.stroke()
}

function metalAlbedo(g, s) {
  const grd = g.createLinearGradient(0, 0, 0, s)
  grd.addColorStop(0, '#d5dde4')
  grd.addColorStop(1, '#aeb8c2')
  g.fillStyle = grd
  g.fillRect(0, 0, s, s)
  for (let y = 0; y < s; y += 2) {
    g.strokeStyle = `rgba(255,255,255,${y % 6 === 0 ? 0.18 : 0.05})`
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(s, y)
    g.stroke()
  }
  g.strokeStyle = '#5a646c'
  g.lineWidth = 8
  g.strokeRect(10, 10, s - 20, s - 20)
  g.fillStyle = '#4e585f'
  for (let x = 40; x < s; x += 96) {
    for (let y = 40; y < s; y += 96) {
      g.beginPath()
      g.arc(x, y, 6, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#eef2f5'
      g.lineWidth = 1.4
      g.stroke()
    }
  }
  g.strokeStyle = 'rgba(255,255,255,0.25)'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(0, s * 0.2)
  g.lineTo(s, s * 0.28)
  g.stroke()
}

function metalBump(g, s) {
  g.fillStyle = '#777'
  g.fillRect(0, 0, s, s)
  g.strokeStyle = '#222'
  g.lineWidth = 10
  g.strokeRect(10, 10, s - 20, s - 20)
  g.fillStyle = '#111'
  for (let x = 40; x < s; x += 96) {
    for (let y = 40; y < s; y += 96) {
      g.beginPath()
      g.arc(x, y, 7, 0, Math.PI * 2)
      g.fill()
    }
  }
}

function stoneAlbedo(g, s) {
  g.fillStyle = '#e4d9c8'
  g.fillRect(0, 0, s, s)
  speckle(g, s, 1600, 0.22)
  g.strokeStyle = 'rgba(70,58,44,0.65)'
  g.lineWidth = 7
  const cells = [
    [8, 8, s * 0.46, s * 0.42],
    [s * 0.5, 12, s * 0.46, s * 0.38],
    [10, s * 0.48, s * 0.4, s * 0.46],
    [s * 0.46, s * 0.5, s * 0.5, s * 0.44],
  ]
  for (const [x, y, w, h] of cells) g.strokeRect(x, y, w, h)
}

function stoneBump(g, s) {
  g.fillStyle = '#9a9a9a'
  g.fillRect(0, 0, s, s)
  g.strokeStyle = '#2a2a2a'
  g.lineWidth = 10
  g.strokeRect(8, 8, s * 0.46, s * 0.42)
  g.strokeRect(s * 0.5, 12, s * 0.46, s * 0.38)
  g.strokeRect(10, s * 0.48, s * 0.4, s * 0.46)
  g.strokeRect(s * 0.46, s * 0.5, s * 0.5, s * 0.44)
}

function dirtAlbedo(g, s) {
  g.fillStyle = '#6a5642'
  g.fillRect(0, 0, s, s)
  speckle(g, s, 2200, 0.3)
}

const CONC = canvasTex(concreteAlbedo, 512, THREE.SRGBColorSpace)
const CONC_B = canvasTex(concreteBump, 512, THREE.NoColorSpace)
const MET = canvasTex(metalAlbedo, 512, THREE.SRGBColorSpace)
const MET_B = canvasTex(metalBump, 512, THREE.NoColorSpace)
const STONE = canvasTex(stoneAlbedo, 512, THREE.SRGBColorSpace)
const STONE_B = canvasTex(stoneBump, 512, THREE.NoColorSpace)
const DIRT = canvasTex(dirtAlbedo, 512, THREE.SRGBColorSpace)

function wear(mat, amount) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWear = { value: amount }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWearPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWearPos = worldPosition.xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWearPos;
uniform float uWear;
float wHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wNoise(vec2 p){
  vec2 i=floor(p); vec2 f=fract(p);
  float a=wHash(i), b=wHash(i+vec2(1.0,0.0)), c=wHash(i+vec2(0.0,1.0)), d=wHash(i+vec2(1.0,1.0));
  vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float grit = wNoise(vWearPos.xz*0.37)*0.65 + wNoise(vWearPos.xy*1.6)*0.35;
diffuseColor.rgb *= mix(1.0 - uWear, 1.0 + uWear*0.35, grit);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float hh = wNoise(vWearPos.xz*7.5);
normal = normalize(normal + vec3(dFdx(hh), dFdy(hh), 0.0) * (2.4 * uWear));`)
  }
  mat.customProgramCacheKey = () => `wear-${amount}`
  return mat
}

function std(color, metalness, roughness, map, bump, bumpScale, wearAmt) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    map: map || null,
    bumpMap: bump || null,
    bumpScale: bump ? bumpScale : 0,
    envMapIntensity: 0.85,
  })
  return wear(mat, wearAmt)
}

export const MAT = {
  concrete: std('#e7e0d2', 0.04, 0.82, CONC, CONC_B, 0.09, 0.18),
  concreteDark: std('#cfc6b4', 0.06, 0.78, CONC, CONC_B, 0.07, 0.16),
  metal: std('#d5dee6', 0.72, 0.28, MET, MET_B, 0.03, 0.08),
  polymer: std('#4a5560', 0.22, 0.58, MET, MET_B, 0.02, 0.1),
  steel: std('#e4ebf1', 0.86, 0.22, MET, MET_B, 0.015, 0.05),
  trim: std('#f3efe6', 0.34, 0.32, MET, MET_B, 0.012, 0.06),
  stone: std('#efe4d4', 0.03, 0.74, STONE, STONE_B, 0.07, 0.14),
  stoneAlt: std('#d2c4ae', 0.04, 0.78, STONE, STONE_B, 0.06, 0.14),
  bronze: std('#e8bc6e', 0.82, 0.24, MET, MET_B, 0.01, 0.06),
  grip: std('#a56a3e', 0.06, 0.74, null, null, 0, 0.04),
  rubber: std('#2a3036', 0.08, 0.78, null, null, 0, 0.02),
  dirt: std('#6a5642', 0.02, 0.94, DIRT, null, 0, 0.12),
  glass: new THREE.MeshPhysicalMaterial({
    color: '#9ec8de',
    metalness: 0.15,
    roughness: 0.08,
    transmission: 0.15,
    thickness: 0.2,
    emissive: '#1a3c56',
    emissiveIntensity: 0.45,
    envMapIntensity: 1.2,
  }),
  lamp: new THREE.MeshStandardMaterial({
    color: '#fff6e4',
    emissive: '#ffd7a2',
    emissiveIntensity: 2.6,
    roughness: 0.18,
  }),
  lime: new THREE.MeshStandardMaterial({
    color: '#dff25a',
    emissive: '#dff25a',
    emissiveIntensity: 0.85,
    roughness: 0.32,
    metalness: 0.12,
  }),
  hazard: (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    g.fillStyle = '#1b2126'
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = '#e2b423'
    for (let i = -2; i < 6; i++) {
      g.beginPath()
      g.moveTo(i * 36, 0)
      g.lineTo(i * 36 + 18, 0)
      g.lineTo(i * 36 + 46, 128)
      g.lineTo(i * 36 + 28, 128)
      g.fill()
    }
    const tex = new THREE.CanvasTexture(c)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.colorSpace = THREE.SRGBColorSpace
    return new THREE.MeshStandardMaterial({ map: tex, color: '#f0d36a', roughness: 0.45, metalness: 0.12 })
  })(),
}

export function rb(w, h, d, radius = 0.04) {
  const ww = Math.max(0.012, w)
  const hh = Math.max(0.012, h)
  const dd = Math.max(0.012, d)
  const limit = Math.min(ww, hh, dd) * 0.45
  const r = Math.min(radius, limit)
  if (r < 0.004) return new THREE.BoxGeometry(ww, hh, dd)
  return new RoundedBoxGeometry(ww, hh, dd, r > 0.05 ? 3 : 2, r)
}

export function add(parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  mesh.rotation.set(rx, ry, rz)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, radius = 0.03) {
  return add(parent, rb(w, h, d, radius), mat, x, y, z, rx, ry, rz)
}

export function cylZ(parent, len, r, mat, x, y, z) {
  const geo = new THREE.CylinderGeometry(r, r * 0.92, len, 14)
  geo.rotateX(Math.PI / 2)
  return add(parent, geo, mat, x, y, z)
}

export function lathe(radii, height, segs = 16) {
  const pts = radii.map((r, i) => new THREE.Vector2(Math.max(0.004, r), (i / (radii.length - 1)) * height))
  const geo = new THREE.LatheGeometry(pts, segs)
  geo.translate(0, -height / 2, 0)
  return geo
}

export function capsule(parent, radius, length, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  return add(parent, new THREE.CapsuleGeometry(radius, length, 4, 8), mat, x, y, z, rx, ry, rz)
}
