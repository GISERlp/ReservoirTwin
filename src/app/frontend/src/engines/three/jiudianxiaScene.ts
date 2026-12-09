import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { resolveAssetHref } from '@/config/assetBase'
import { createDracoGltfLoader } from './gltfLoader'

export function mountJiudianxia(host: HTMLElement, onLost: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#17232a')
  const camera = new THREE.PerspectiveCamera(47, 1, 1, 6000)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.minDistance = 25
  controls.maxDistance = 2600
  controls.maxPolarAngle = Math.PI / 2 - .015
  scene.add(new THREE.HemisphereLight('#fff9e9', '#819090', 2.1))
  const sun = new THREE.DirectionalLight('#fff6e0', 2.2)
  sun.position.set(-350, 600, 320)
  scene.add(sun)
  let model: THREE.Object3D | undefined
  let disposed = false
  let frame = 0
  let fit = 1
  const controller = new AbortController()
  function draw() {
    if (disposed || frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      renderer.render(scene, camera)
    })
  }
  controls.addEventListener('change', draw)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', '九甸峡 Three.js 三维模型')
  canvas.addEventListener('webglcontextlost', onLost)
  host.append(canvas)
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    draw()
  })
  resize.observe(host)

  function preset(id: 'dam' | 'overview') {
    // Blender's +Y downstream maps to glTF -Z.
    if (id === 'dam') {
      controls.target.set(0, -25, -84)
      camera.position.copy(controls.target).add(new THREE.Vector3(0, 175, -285).multiplyScalar(Math.max(1, .85 / camera.aspect)))
    } else {
      controls.target.set(0, 45, 60)
      camera.position.copy(controls.target).add(new THREE.Vector3(650, 960, 1110).multiplyScalar(fit / Math.min(1, camera.aspect)))
    }
    controls.update()
    draw()
  }
  function release(root: THREE.Object3D) {
    const materials = new Set<THREE.Material>()
    const textures = new Set<THREE.Texture>()
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      node.geometry.dispose()
      const slots: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material]
      for (const material of slots) materials.add(material)
    })
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
      material.dispose()
    }
    for (const texture of textures) {
      if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
      texture.dispose()
    }
  }
  const gltfLoader = createDracoGltfLoader()
  const ready = (async () => {
    const url = new URL(resolveAssetHref('scenes/jiudianxia/model.glb'))
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new Error('GLB request failed')
    const { scene: loaded } = await gltfLoader.loader.parseAsync(await response.arrayBuffer(), new URL('.', url).href)
    if (disposed) { release(loaded); return }
    model = loaded
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3())
    fit = Math.max(1, size.length() / 1800)
    scene.add(model)
    preset('dam')
  })()
  return { ready, preset, dispose() {
    disposed = true
    controller.abort()
    gltfLoader.dispose()
    resize.disconnect()
    cancelAnimationFrame(frame)
    controls.dispose()
    if (model) release(model)
    canvas.removeEventListener('webglcontextlost', onLost)
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  } }
}
