import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

/** Meter-scale Blender exports. Fighters: feet at Y=0, face +Z. Weapons: grip at origin, muzzle +Z. */
const URLS = {
  'fighter-vesper': '/meshes/fighter-vesper.glb',
  'fighter-gaff': '/meshes/fighter-gaff.glb',
  'fighter-sable': '/meshes/fighter-sable.glb',
  'fighter-nyx': '/meshes/fighter-nyx.glb',
  'smg': '/meshes/weapon-wisp-smg.glb',
  'shot': '/meshes/weapon-bramble-shotgun.glb',
  'ar': '/meshes/weapon-kiln-rifle.glb',
  'hookblade': '/meshes/weapon-hookblade.glb',
}

const cache = new Map()
const loader = new GLTFLoader()

await Promise.all(Object.entries(URLS).map(async ([key, url]) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`mesh ${url} ${res.status}`)
  const gltf = await loader.parseAsync(await res.arrayBuffer(), '')
  cache.set(key, gltf.scene)
}))

function dress(root) {
  let visor = null
  root.traverse((obj) => {
    if (!obj.isMesh) return
    obj.castShadow = true
    obj.receiveShadow = true
    const list = Array.isArray(obj.material) ? obj.material : [obj.material]
    const cloned = list.map((mat) => {
      const next = mat.clone()
      const name = (next.name || '').toLowerCase()
      if (name.includes('visor') || name.includes('accent') || name.includes('ember') || name.includes('thorn')) {
        next.emissive = next.color.clone()
        next.emissiveIntensity = name.includes('visor') ? 0.55 : 0.22
      }
      next.envMapIntensity = 1
      if (name.includes('visor')) visor = next
      return next
    })
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0]
  })
  root.userData.visor = visor
  return root
}

export function hasMesh(key) {
  return cache.has(key)
}

export function cloneMesh(key) {
  const src = cache.get(key)
  if (!src) return null
  return dress(src.clone(true))
}

export function holdable(key) {
  const mesh = cloneMesh(key)
  if (!mesh) return null
  const group = new THREE.Group()
  group.add(mesh)
  const bounds = new THREE.Box3().setFromObject(mesh)
  const muzzle = new THREE.Group()
  muzzle.position.set(0, Math.max(0.02, bounds.max.y * 0.35), bounds.max.z + 0.015)
  group.add(muzzle)
  group.userData.gltf = true
  group.userData.muzzle = muzzle
  return { group, muzzle, gltf: true }
}
