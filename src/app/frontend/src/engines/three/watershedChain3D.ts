import * as THREE from 'three'

export interface WatershedChainFeatureProps {
  readonly featureType: 'subbasin' | 'flow_zone' | 'station'
  readonly subbasinId?: string
  readonly subIndex?: number
  readonly areaKm2?: number
  readonly dominantZone?: string
  readonly dominantZoneLabel?: string
  readonly meanQMmDay?: number
  readonly meanQLateralM3s?: number
  readonly meanPrecipMmDay?: number
  readonly meanSnowmeltMmDay?: number
  readonly meanSnowStorageMm?: number
  readonly contributionPct?: number
  readonly localTx: number
  readonly localTz: number
  readonly localRings?: readonly (readonly (readonly [number, number])[])[]
  readonly stationId?: string
  readonly name?: string
  readonly role?: string
  readonly description?: string
}

export interface WatershedChainGeoJson {
  readonly type: 'FeatureCollection'
  readonly metadata: {
    readonly schemaVersion: string
    readonly siteId: string
    readonly siteName: string
    readonly controlZoneName: string
    readonly controlZoneAreaKm2: number
    readonly subbasinCount: number
    readonly flowZoneCount: number
    readonly stationCount: number
    readonly dateRange: readonly [string, string]
  }
  readonly features: readonly {
    readonly type: 'Feature'
    readonly properties: WatershedChainFeatureProps
  }[]
}

export interface WatershedChainLiveValues {
  readonly visible: boolean
  readonly obsDate?: string | null
  readonly subbasinQ?: Readonly<Record<string, number>> | null
  readonly upstreamObsM3s?: number | null
  readonly lateralToReservoirM3s?: number | null
  readonly downstreamObsM3s?: number | null
  readonly waterLevelM?: number | null
  readonly selectedSubbasinId?: string | null
}

export interface WatershedChain3DController {
  readonly group: THREE.Group
  readonly asset: WatershedChainGeoJson
  drapeOntoTerrain(terrainMeshes: readonly THREE.Object3D[], fallbackY: number): void
  updateState(state: WatershedChainLiveValues): void
  dispose(): void
}

function rampRunoffColor(norm01: number): THREE.Color {
  const t = Math.max(0, Math.min(1, norm01))
  // 深海青 -> 冰川青 -> 生态绿 -> 琥珀金 -> 高产橙红
  const stops: readonly [number, number, number, number][] = [
    [0.0, 0.08, 0.28, 0.56],
    [0.25, 0.05, 0.62, 0.80],
    [0.52, 0.16, 0.84, 0.58],
    [0.78, 0.96, 0.72, 0.16],
    [1.0, 0.96, 0.30, 0.16],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]
    const b = stops[i + 1]
    if (t >= a[0] && t <= b[0]) {
      const k = (t - a[0]) / Math.max(1e-5, b[0] - a[0])
      return new THREE.Color(
        a[1] + (b[1] - a[1]) * k,
        a[2] + (b[2] - a[2]) * k,
        a[3] + (b[3] - a[3]) * k,
      )
    }
  }
  return new THREE.Color(0.96, 0.3, 0.16)
}

function makeStationLabelTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 148
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  // Industrial HUD chamfered card
  ctx.fillStyle = 'rgba(6, 20, 38, 0.92)'
  ctx.beginPath()
  ctx.moveTo(16, 6)
  ctx.lineTo(canvas.width - 6, 6)
  ctx.lineTo(canvas.width - 6, canvas.height - 18)
  ctx.lineTo(canvas.width - 20, canvas.height - 6)
  ctx.lineTo(6, canvas.height - 6)
  ctx.lineTo(6, 18)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = accentHex
  ctx.lineWidth = 3.5
  ctx.stroke()

  // Left accent bar
  ctx.fillStyle = accentHex
  ctx.fillRect(16, 20, 8, canvas.height - 40)

  ctx.fillStyle = '#EAF7FF'
  ctx.font = 'bold 34px "Microsoft YaHei", sans-serif'
  ctx.fillText(title, 38, 62)

  ctx.fillStyle = accentHex
  ctx.font = '600 26px "JetBrains Mono", "Consolas", "Microsoft YaHei", monospace'
  ctx.fillText(subtitle, 38, 112)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function createWatershedChain3D(asset: WatershedChainGeoJson): WatershedChain3DController {
  const group = new THREE.Group()
  group.name = `WatershedChain3D_${asset.metadata.siteId}`
  group.visible = false

  interface SubbasinEntry {
    readonly id: string
    readonly props: WatershedChainFeatureProps
    readonly fillMeshes: THREE.Mesh[]
    readonly borderLines: THREE.Line[]
    readonly fillMat: THREE.MeshBasicMaterial
    readonly borderMat: THREE.LineBasicMaterial
    readonly ringsXZ: readonly (readonly (readonly [number, number])[])[]
  }

  interface StationEntry {
    readonly id: string
    readonly props: WatershedChainFeatureProps
    readonly accentHex: string
    readonly pillar: THREE.Mesh
    readonly ring: THREE.Mesh
    readonly sprite: THREE.Sprite
    readonly spriteMat: THREE.SpriteMaterial
    lastSubtitle: string
  }

  const subbasins: SubbasinEntry[] = []
  const stations: StationEntry[] = []
  const disposableGeos: THREE.BufferGeometry[] = []
  const disposableMats: THREE.Material[] = []
  const disposableTexs: THREE.Texture[] = []

  // 1. 构建 34 个子流域三维半透明产流热力面 + 贴地发光边界线
  const subFeatures = asset.features.filter((f) => f.properties.featureType === 'subbasin')
  for (const feat of subFeatures) {
    const p = feat.properties
    const sid = p.subbasinId ?? ''
    const rings = p.localRings ?? []
    if (!sid || !rings.length) continue

    const fillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x0ea5e9),
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    const borderMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0x5ce8ff),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
    disposableMats.push(fillMat, borderMat)

    const fillMeshes: THREE.Mesh[] = []
    const borderLines: THREE.Line[] = []

    for (const ring of rings) {
      if (ring.length < 4) continue
      // 用 Three.js ShapeGeometry 在 XZ 平面三角化多边形
      const shape = new THREE.Shape()
      shape.moveTo(ring[0][0], ring[0][1])
      for (let i = 1; i < ring.length; i++) {
        shape.lineTo(ring[i][0], ring[i][1])
      }
      shape.closePath()
      const sGeo = new THREE.ShapeGeometry(shape, 1)
      // ShapeGeometry 位于 XY 平面 -> 映射到 (X=tx, Y=elev, Z=tz)
      const pos = sGeo.getAttribute('position')
      const outPos = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) {
        outPos[i * 3] = pos.getX(i)
        outPos[i * 3 + 1] = 280
        outPos[i * 3 + 2] = pos.getY(i)
      }
      sGeo.setAttribute('position', new THREE.BufferAttribute(outPos, 3))
      sGeo.computeBoundingSphere()
      disposableGeos.push(sGeo)

      const mesh = new THREE.Mesh(sGeo, fillMat)
      mesh.renderOrder = 6
      mesh.userData.partPickThrough = true
      mesh.userData.subbasinId = sid
      group.add(mesh)
      fillMeshes.push(mesh)

      // 边界线
      const lPos = new Float32Array(ring.length * 3)
      for (let i = 0; i < ring.length; i++) {
        lPos[i * 3] = ring[i][0]
        lPos[i * 3 + 1] = 310
        lPos[i * 3 + 2] = ring[i][1]
      }
      const lGeo = new THREE.BufferGeometry()
      lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3))
      disposableGeos.push(lGeo)
      const line = new THREE.Line(lGeo, borderMat)
      line.renderOrder = 7
      line.userData.partPickThrough = true
      group.add(line)
      borderLines.push(line)
    }

    subbasins.push({
      id: sid,
      props: p,
      fillMeshes,
      borderLines,
      fillMat,
      borderMat,
      ringsXZ: rings,
    })
  }

  // 2. 构建 3 处全链条水文控制断面标柱与 HUD 铭牌（玛曲站 -> 玛尔挡大坝 -> 军功站）
  const staFeatures = asset.features.filter((f) => f.properties.featureType === 'station')
  for (const feat of staFeatures) {
    const p = feat.properties
    const sid = p.stationId ?? ''
    const accentHex =
      p.role === 'upstream_boundary'
        ? '#F59E0B'
        : p.role === 'downstream_control'
          ? '#22C55E'
          : '#00E5FF'
    const accentColor = new THREE.Color(accentHex)

    const pillarGeo = new THREE.CylinderGeometry(750, 320, 9500, 12)
    const pillarMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
    disposableGeos.push(pillarGeo)
    disposableMats.push(pillarMat)
    const pillar = new THREE.Mesh(pillarGeo, pillarMat)
    pillar.position.set(p.localTx, 5200, p.localTz)
    pillar.renderOrder = 10
    pillar.userData.partPickThrough = true
    group.add(pillar)

    const ringGeo = new THREE.RingGeometry(1500, 3100, 32)
    ringGeo.rotateX(-Math.PI / 2)
    const ringMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    disposableGeos.push(ringGeo)
    disposableMats.push(ringMat)
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.position.set(p.localTx, 600, p.localTz)
    ring.renderOrder = 10
    ring.userData.partPickThrough = true
    group.add(ring)

    const initSub =
      p.role === 'upstream_boundary'
        ? '实测来水控制断面'
        : p.role === 'downstream_control'
          ? '下游出流检验断面'
          : '梯级调蓄核心枢纽'
    const tex = makeStationLabelTexture(p.name ?? sid, initSub, accentHex)
    disposableTexs.push(tex)
    const spriteMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
    disposableMats.push(spriteMat)
    const sprite = new THREE.Sprite(spriteMat)
    sprite.position.set(p.localTx, 12000, p.localTz)
    sprite.scale.set(36000, 10400, 1)
    sprite.renderOrder = 12
    sprite.userData.partPickThrough = true
    group.add(sprite)

    stations.push({
      id: sid,
      props: p,
      accentHex,
      pillar,
      ring,
      sprite,
      spriteMat,
      lastSubtitle: initSub,
    })
  }

  let draped = false

  // O(V) 空间网格高程采样（<5 ms 完成，彻底替代慢速 50 万面片逐点射线求交）
  function drapeOntoTerrain(terrainMeshes: readonly THREE.Object3D[], fallbackY: number) {
    if (draped || !terrainMeshes.length) return

    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const sb of subbasins) {
      for (const ring of sb.ringsXZ) {
        for (const [x, z] of ring) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (z < minZ) minZ = z
          if (z > maxZ) maxZ = z
        }
      }
    }
    for (const st of stations) {
      if (st.props.localTx < minX) minX = st.props.localTx
      if (st.props.localTx > maxX) maxX = st.props.localTx
      if (st.props.localTz < minZ) minZ = st.props.localTz
      if (st.props.localTz > maxZ) maxZ = st.props.localTz
    }
    if (!Number.isFinite(minX)) return

    const pad = 4000
    minX -= pad
    maxX += pad
    minZ -= pad
    maxZ += pad
    const NX = 128
    const NZ = 128
    const dx = Math.max(1, (maxX - minX) / (NX - 1))
    const dz = Math.max(1, (maxZ - minZ) / (NZ - 1))
    const gridMax = new Float32Array(NX * NZ).fill(-1e9)
    const pt = new THREE.Vector3()

    for (const obj of terrainMeshes) {
      if (!(obj instanceof THREE.Mesh)) continue
      const posAttr = obj.geometry.getAttribute('position')
      if (!(posAttr instanceof THREE.BufferAttribute)) continue
      obj.updateWorldMatrix(true, false)
      const matW = obj.matrixWorld
      for (let i = 0; i < posAttr.count; i++) {
        pt.fromBufferAttribute(posAttr, i).applyMatrix4(matW)
        if (pt.x < minX || pt.x > maxX || pt.z < minZ || pt.z > maxZ) continue
        const j = Math.max(0, Math.min(NX - 1, Math.round((pt.x - minX) / dx)))
        const k = Math.max(0, Math.min(NZ - 1, Math.round((pt.z - minZ) / dz)))
        const idx = k * NX + j
        if (pt.y > gridMax[idx]) gridMax[idx] = pt.y
      }
    }

    // 2 轮近邻填补偶发空格，保持平滑连续贴地
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < NZ; k++) {
        for (let j = 0; j < NX; j++) {
          const idx = k * NX + j
          if (gridMax[idx] > -1e8) continue
          let sum = 0
          let cnt = 0
          if (j > 0 && gridMax[idx - 1] > -1e8) { sum += gridMax[idx - 1]; cnt++ }
          if (j < NX - 1 && gridMax[idx + 1] > -1e8) { sum += gridMax[idx + 1]; cnt++ }
          if (k > 0 && gridMax[idx - NX] > -1e8) { sum += gridMax[idx - NX]; cnt++ }
          if (k < NZ - 1 && gridMax[idx + NX] > -1e8) { sum += gridMax[idx + NX]; cnt++ }
          if (cnt > 0) gridMax[idx] = sum / cnt
        }
      }
    }

    const sampleY = (x: number, z: number): number => {
      const j = Math.max(0, Math.min(NX - 1, Math.round((x - minX) / dx)))
      const k = Math.max(0, Math.min(NZ - 1, Math.round((z - minZ) / dz)))
      let best = gridMax[k * NX + j]
      // 取 3x3 邻域高程均值偏向高值，避免大跨度三角形被山脊穿刺
      let maxN = best
      for (let dk = -1; dk <= 1; dk++) {
        const kk = k + dk
        if (kk < 0 || kk >= NZ) continue
        for (let dj = -1; dj <= 1; dj++) {
          const jj = j + dj
          if (jj < 0 || jj >= NX) continue
          const v = gridMax[kk * NX + jj]
          if (v > maxN) maxN = v
        }
      }
      if (best <= -1e8) best = maxN > -1e8 ? maxN : fallbackY
      return best > -1e8 ? best * 0.45 + maxN * 0.55 : fallbackY
    }

    for (const sb of subbasins) {
      for (const mesh of sb.fillMeshes) {
        const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
        for (let i = 0; i < pos.count; i++) {
          const y = sampleY(pos.getX(i), pos.getZ(i))
          pos.setY(i, y + 360)
        }
        pos.needsUpdate = true
        mesh.geometry.computeBoundingSphere()
      }
      for (const line of sb.borderLines) {
        const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute
        for (let i = 0; i < pos.count; i++) {
          const y = sampleY(pos.getX(i), pos.getZ(i))
          pos.setY(i, y + 520)
        }
        pos.needsUpdate = true
        line.geometry.computeBoundingSphere()
      }
    }

    for (const st of stations) {
      const baseY = sampleY(st.props.localTx, st.props.localTz)
      st.ring.position.set(st.props.localTx, baseY + 420, st.props.localTz)
      st.pillar.position.set(st.props.localTx, baseY + 5100, st.props.localTz)
      // 玛尔挡与下游军功仅距 4.4 km，铭牌横向错开防遮挡
      const offX =
        st.props.role === 'reservoir_dam'
          ? 24000
          : st.props.role === 'downstream_control'
            ? -24000
            : 0
      const offY = st.props.role === 'reservoir_dam' ? 14800 : st.props.role === 'downstream_control' ? 9800 : 13200
      const offZ = st.props.role === 'downstream_control' ? -8500 : 0
      st.sprite.position.set(st.props.localTx + offX, baseY + offY, st.props.localTz + offZ)
    }

    draped = true
  }

  function updateState(state: WatershedChainLiveValues) {
    group.visible = state.visible
    if (!state.visible) return

    const qMap = state.subbasinQ ?? null
    // 计算归一化产流强度（用单位面积产流模数 m³/s per 100 km²，避免大子流域永远最红、小子流域永远发暗）
    let maxSpec = 0.05
    const specValues = new Map<string, number>()
    for (const sb of subbasins) {
      const q = qMap && qMap[sb.id] != null ? qMap[sb.id] : (sb.props.meanQLateralM3s ?? 0)
      const area = Math.max(10, sb.props.areaKm2 ?? 100)
      const spec = (q / area) * 100.0
      specValues.set(sb.id, spec)
      if (spec > maxSpec) maxSpec = spec
    }
    const denom = Math.max(0.45, maxSpec)

    for (const sb of subbasins) {
      const spec = specValues.get(sb.id) ?? 0
      const norm = Math.pow(Math.min(1, spec / denom), 0.72)
      const col = rampRunoffColor(norm)
      const isSelected = state.selectedSubbasinId === sb.id
      sb.fillMat.color.copy(col)
      sb.fillMat.opacity = isSelected ? 0.56 : 0.22 + norm * 0.26
      sb.borderMat.color.copy(isSelected ? new THREE.Color('#FFFFFF') : col.clone().lerp(new THREE.Color('#E0F8FF'), 0.45))
      sb.borderMat.opacity = isSelected ? 1.0 : 0.72
    }

    // 同步更新 3 处控制断面实时流量/水位铭牌
    for (const st of stations) {
      let nextSub = st.lastSubtitle
      if (st.props.role === 'upstream_boundary') {
        nextSub =
          state.upstreamObsM3s != null
            ? `实测来水 ${state.upstreamObsM3s.toFixed(0)} m³/s`
            : '上游实测来水断面'
      } else if (st.props.role === 'downstream_control') {
        nextSub =
          state.downstreamObsM3s != null
            ? `实测出流 ${state.downstreamObsM3s.toFixed(0)} m³/s`
            : '下游实测控制断面'
      } else {
        const lvl = state.waterLevelM != null ? `${state.waterLevelM.toFixed(1)} m` : '3275.0 m'
        const lat =
          state.lateralToReservoirM3s != null
            ? ` · 区间+${state.lateralToReservoirM3s.toFixed(0)} m³/s`
            : ''
        nextSub = `水位 ${lvl}${lat}`
      }
      if (nextSub !== st.lastSubtitle) {
        st.lastSubtitle = nextSub
        const oldMap = st.spriteMat.map
        const newTex = makeStationLabelTexture(st.props.name ?? st.id, nextSub, st.accentHex)
        st.spriteMat.map = newTex
        st.spriteMat.needsUpdate = true
        disposableTexs.push(newTex)
        if (oldMap) oldMap.dispose()
      }
    }
  }

  function dispose() {
    for (const g of disposableGeos) g.dispose()
    for (const m of disposableMats) m.dispose()
    for (const t of disposableTexs) t.dispose()
    group.clear()
  }

  return { group, asset, drapeOntoTerrain, updateState, dispose }
}
