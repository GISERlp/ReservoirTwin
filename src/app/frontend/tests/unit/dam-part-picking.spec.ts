import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { mountDamPartPicking } from '../../src/engines/three/damPartPicking'

function fixture() {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () => new DOMRect(30, 40, 400, 200)
  function tap(x: number, y: number, move = 0) {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y }))
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, isPrimary: true, button: 0, clientX: x + move, clientY: y }))
  }
  const camera = new THREE.PerspectiveCamera(45, 2, 0.1, 100)
  camera.position.set(0, 0, 10)
  camera.lookAt(0, 0, 0)
  const group = new THREE.Group()
  const geometry = new THREE.BoxGeometry()
  const material = new THREE.MeshBasicMaterial()
  function surface(z: number) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.z = z
    group.add(mesh)
    return mesh
  }
  const object = surface(0)
  object.userData.damPartId = 'service-house'
  const onSelect = vi.fn()
  return { canvas, camera, group, material, object, onSelect, tap, surface }
}

describe('virtual dam part picking', () => {
  it('picks the house through the visual water layer and highlights only the selection', () => {
    const { canvas, camera, group, material, object, onSelect, tap, surface } = fixture()
    surface(2).userData.partPickThrough = true
    const picker = mountDamPartPicking(canvas, camera, group, [], onSelect)
    tap(230, 140)
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'service-house' }))
    expect(object.children).toHaveLength(1)
    expect(object.material).toBe(material)
    picker.selectPart(null)
    expect(object.children).toHaveLength(0)
    picker.dispose()
    tap(230, 140)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('ignores orbit drags and blocked parts', () => {
    const { canvas, camera, group, object, onSelect, tap } = fixture()
    const rock = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
    rock.position.z = 3
    rock.updateMatrixWorld()
    const picker = mountDamPartPicking(canvas, camera, group, [rock], onSelect)
    tap(230, 140, 45)
    expect(onSelect).not.toHaveBeenCalled()
    tap(230, 140)
    expect(onSelect).toHaveBeenCalledWith(null)
    expect(object.children).toHaveLength(0)
    picker.dispose()
  })

  it('keeps the current selection when an orbit drag ends at its starting point', () => {
    const { canvas, camera, group, object, onSelect, tap } = fixture()
    const picker = mountDamPartPicking(canvas, camera, group, [], onSelect)
    picker.selectPart('service-house')
    const pointer = { pointerId: 1, isPrimary: true, button: 0, clientX: 230, clientY: 140 }
    canvas.dispatchEvent(new PointerEvent('pointerdown', pointer))
    canvas.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: 280 }))
    canvas.dispatchEvent(new PointerEvent('pointerup', pointer))
    expect(onSelect).not.toHaveBeenCalled()
    expect(object.children).toHaveLength(1)
    tap(230, 140)
    expect(onSelect).toHaveBeenCalledOnce()
    picker.dispose()
  })

  it('keeps the popup anchor on the picked point as the part and camera move', () => {
    const { canvas, camera, group, object, onSelect, tap } = fixture()
    const onAnchor = vi.fn()
    const picker = mountDamPartPicking(canvas, camera, group, [], onSelect, onAnchor)
    tap(234, 142)
    picker.updateAnchor()
    const initial = onAnchor.mock.lastCall?.[0]
    expect(initial.id).toBe('service-house')
    expect(initial.x).toBeCloseTo(.51)
    expect(initial.y).toBeCloseTo(.51)

    picker.updateAnchor()
    expect(onAnchor).toHaveBeenCalledTimes(1)
    object.position.y += 2
    group.updateMatrixWorld(true)
    picker.updateAnchor()
    expect(onAnchor.mock.lastCall?.[0]?.y).toBeLessThan(initial.y)
    camera.position.x = -2
    camera.updateMatrixWorld()
    picker.updateAnchor()
    expect(onAnchor.mock.lastCall?.[0]?.x).toBeGreaterThan(initial.x)

    camera.position.x = -40
    camera.updateMatrixWorld()
    picker.updateAnchor()
    expect(onAnchor).toHaveBeenLastCalledWith(null)
    camera.position.set(0, 0, -10)
    camera.updateMatrixWorld()
    picker.updateAnchor()
    expect(onAnchor).toHaveBeenCalledTimes(4)
    expect(onSelect).toHaveBeenCalledTimes(1)
    picker.dispose()
  })
})
