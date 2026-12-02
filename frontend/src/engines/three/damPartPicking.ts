import * as THREE from 'three'
import { damParts, type DamPart } from './virtualDamParts'

/** Select registered scene meshes, with the renderer's surface occlusion respected. */
export function mountDamPartPicking(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  model: THREE.Group,
  occluders: readonly THREE.Object3D[],
  onSelect?: (part: DamPart | null) => void,
) {
  const registry = new Map(damParts.map((part) => [part.id, part]))
  const surfaces: THREE.Mesh[] = []
  const meshesByPart = new Map<string, THREE.Mesh[]>()
  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.partPickThrough) return
    surfaces.push(obj)
    let ancestor: THREE.Object3D | null = obj
    while (ancestor && !ancestor.userData.damPartId) ancestor = ancestor.parent
    const id: unknown = ancestor?.userData.damPartId
    if (typeof id !== 'string' || !registry.has(id)) return
    obj.userData.damPartId = id
    const members = meshesByPart.get(id) ?? []
    members.push(obj)
    meshesByPart.set(id, members)
  })

  const ray = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const edgeMaterial = new THREE.LineBasicMaterial({
    color: '#83f6ff',
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    toneMapped: false,
  })
  let activeId: string | null = null
  let highlight: THREE.LineSegments[] = []

  function clearHighlight() {
    for (const line of highlight) {
      line.removeFromParent()
      line.geometry.dispose()
    }
    highlight = []
  }

  function selectPart(id: string | null) {
    const next = id && meshesByPart.has(id) ? id : null
    if (activeId === next) return
    activeId = next
    clearHighlight()
    if (!next) return
    for (const mesh of meshesByPart.get(next) ?? []) {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 24), edgeMaterial)
      line.name = 'Inspect selected virtual dam part'
      line.renderOrder = 7
      mesh.add(line)
      highlight.push(line)
    }
  }

  let tap: { id: number; x: number; y: number } | undefined
  function start(event: PointerEvent) {
    tap = event.isPrimary && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined
  }
  function cancel() { tap = undefined }
  function end(event: PointerEvent) {
    const origin = tap
    cancel()
    if (!origin || origin.id !== event.pointerId || Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 5) return
    const bounds = canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2)
    if (Math.abs(pointer.x) > 1 || Math.abs(pointer.y) > 1) return
    camera.updateMatrixWorld()
    model.updateWorldMatrix(true, true)
    ray.setFromCamera(pointer, camera)
    const hit = ray.intersectObjects(surfaces, false)[0]
    const nearestLand = hit ? ray.intersectObjects([...occluders], true)[0] : undefined
    const id: unknown = hit && (!nearestLand || nearestLand.distance > hit.distance) ? hit.object.userData.damPartId : null
    const part = typeof id === 'string' ? registry.get(id) ?? null : null
    selectPart(part?.id ?? null)
    onSelect?.(part)
  }

  canvas.addEventListener('pointerdown', start)
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', cancel)
  return {
    selectPart,
    dispose() {
      canvas.removeEventListener('pointerdown', start)
      canvas.removeEventListener('pointerup', end)
      canvas.removeEventListener('pointercancel', cancel)
      clearHighlight()
      edgeMaterial.dispose()
    },
  }
}
