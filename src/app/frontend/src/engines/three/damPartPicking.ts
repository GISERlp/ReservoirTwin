import * as THREE from 'three'
import { damParts, type DamPart } from './virtualDamParts'

export interface DamPartAnchor {
  readonly id: string
  readonly x: number
  readonly y: number
}

/** Select registered scene meshes, with the renderer's surface occlusion respected. */
export function mountDamPartPicking(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  model: THREE.Group,
  occluders: readonly THREE.Object3D[],
  onSelect?: (part: DamPart | null) => void,
  onAnchor?: (anchor: DamPartAnchor | null) => void,
  catalog: readonly DamPart[] = damParts,
) {
  const registry = new Map(catalog.map((part) => [part.id, part]))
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
  let anchorMesh: THREE.Mesh | undefined
  let worldAnchorOverride: THREE.Vector3 | null = null
  let publishedAnchor: DamPartAnchor | null = null
  const localAnchor = new THREE.Vector3()
  const projectedAnchor = new THREE.Vector3()

  function hideAnchor() {
    if (!publishedAnchor) return
    publishedAnchor = null
    onAnchor?.(null)
  }

  // Read the current world matrices after rendering, so animated parts follow the scene.
  function updateAnchor() {
    if (!onAnchor || !activeId || (!anchorMesh && !worldAnchorOverride)) return
    if (worldAnchorOverride) {
      projectedAnchor.copy(worldAnchorOverride).project(camera)
    } else if (anchorMesh) {
      projectedAnchor.copy(localAnchor).applyMatrix4(anchorMesh.matrixWorld).project(camera)
    }
    const { x, y, z } = projectedAnchor
    if (!(Math.abs(x) <= 1 && Math.abs(y) <= 1 && Math.abs(z) <= 1)) {
      hideAnchor()
      return
    }
    const left = (x + 1) / 2
    const top = (1 - y) / 2
    if (publishedAnchor?.id === activeId && Math.abs(left - publishedAnchor.x) < .0004 && Math.abs(top - publishedAnchor.y) < .0004) return
    publishedAnchor = { id: activeId, x: left, y: top }
    onAnchor(publishedAnchor)
  }

  function clearHighlight() {
    for (const line of highlight) {
      line.removeFromParent()
      line.geometry.dispose()
    }
    highlight = []
  }

  function selectPart(id: string | null) {
    const members = id ? meshesByPart.get(id) : undefined
    const next = members ? id : null
    if (activeId === next) return
    activeId = next
    anchorMesh = undefined
    worldAnchorOverride = null
    clearHighlight()
    if (!members) {
      hideAnchor()
      return
    }
    const partMeta = next ? registry.get(next) : undefined
    if (partMeta?.anchorThree) {
      worldAnchorOverride = new THREE.Vector3(partMeta.anchorThree[0], partMeta.anchorThree[1], partMeta.anchorThree[2])
    }
    if (onAnchor) {
      anchorMesh = members.find((mesh) => mesh.userData.popupAnchor) ?? members[0]
      const geometry = anchorMesh.geometry
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      geometry.boundingBox?.getCenter(localAnchor)
    }
    for (const mesh of members) {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 24), edgeMaterial)
      line.name = 'Inspect selected virtual dam part'
      line.renderOrder = 7
      mesh.add(line)
      highlight.push(line)
    }
  }

  let tap: { id: number; x: number; y: number } | undefined
  function start(event: PointerEvent) {
    tap = event.isPrimary && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : undefined
  }
  function cancel() { tap = undefined }
  function move(event: PointerEvent) {
    if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 5) cancel()
  }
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
    if (part && hit && onAnchor && hit.object instanceof THREE.Mesh) {
      worldAnchorOverride = null
      anchorMesh = hit.object
      anchorMesh.worldToLocal(localAnchor.copy(hit.point))
    }
    onSelect?.(part)
  }

  canvas.addEventListener('pointerdown', start)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', cancel)
  return {
    selectPart,
    updateAnchor,
    getAnchorPoint(target: THREE.Vector3) {
      if (worldAnchorOverride) {
        target.copy(worldAnchorOverride)
        return true
      }
      if (!anchorMesh) return false
      anchorMesh.updateWorldMatrix(true, false)
      target.copy(localAnchor).applyMatrix4(anchorMesh.matrixWorld)
      return true
    },
    dispose() {
      canvas.removeEventListener('pointerdown', start)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', end)
      canvas.removeEventListener('pointercancel', cancel)
      clearHighlight()
      anchorMesh = undefined
      worldAnchorOverride = null
      hideAnchor()
      edgeMaterial.dispose()
    },
  }
}
