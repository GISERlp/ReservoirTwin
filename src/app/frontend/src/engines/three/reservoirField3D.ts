import * as THREE from 'three'

export type ReservoirFieldViewMode = 'off' | 'volume' | 'plan' | 'section'
export type ReservoirFieldVariable = 'temperature' | 'velocity'

export interface FieldShoreVertex {
  readonly x: number
  readonly z: number
  readonly bedElevM: number
  readonly sNorm: number
  readonly shoreDistM: number
}

export interface FieldThalwegStation {
  readonly x: number
  readonly z: number
  readonly bedElevM: number
  readonly sNorm: number
  readonly distKm: number
  readonly halfWidthM: number
}

export interface FieldProbeAnchor {
  readonly id: string
  readonly label: string
  readonly x: number
  readonly z: number
  readonly bedElevM: number
  readonly sNorm: number
  readonly shoreDistM: number
}

export interface ReservoirFieldGridAsset {
  readonly schemaVersion: 'reservoir-field-grid/v1'
  readonly siteId: string
  readonly siteName: string
  readonly datumZEgm2008M: number
  readonly normalPoolLevelM: number
  readonly deadLevelM: number
  readonly minBedLevelM: number
  readonly defaults?: {
    readonly liftM?: number
    readonly liftMaxM?: number
    readonly zExaggeration?: number
    readonly zExagMax?: number
  }
  readonly grid: {
    readonly nx: number
    readonly ny: number
    readonly xMin: number
    readonly xMax: number
    readonly zMin: number
    readonly zMax: number
    readonly bedElevM: readonly (number | null)[]
    readonly sNorm: readonly (number | null)[]
    readonly shoreDistM: readonly (number | null)[]
  }
  readonly shorelineLoops: readonly (readonly FieldShoreVertex[])[]
  readonly thalweg: readonly FieldThalwegStation[]
  readonly tributaryThalwegs?: readonly (readonly FieldThalwegStation[])[]
  readonly probes: readonly FieldProbeAnchor[]
  readonly presets: {
    readonly volume: { readonly position: readonly [number, number, number]; readonly focus: readonly [number, number, number] }
    readonly plan: { readonly position: readonly [number, number, number]; readonly focus: readonly [number, number, number] }
    readonly section: { readonly position: readonly [number, number, number]; readonly focus: readonly [number, number, number] }
  }
}

export interface ReservoirFieldConfig {
  readonly mode: ReservoirFieldViewMode
  readonly variable: ReservoirFieldVariable
  readonly month: number
  readonly liftM: number
  readonly zExaggeration: number
  readonly depthSliceM: number
  readonly waterLevelM: number
  readonly activeProbeId: string | null
}

export interface FieldVerticalSample {
  readonly depthM: number
  readonly elevationM: number
  readonly temperatureC: number
  readonly velocityMps: number
}

export interface FieldProbeReading {
  readonly id: string
  readonly label: string
  readonly x: number
  readonly z: number
  readonly sNorm: number
  readonly waterLevelM: number
  readonly bedElevM: number
  readonly totalDepthM: number
  readonly surfaceTempC: number
  readonly bottomTempC: number
  readonly thermoclineDepthM: number | null
  readonly surfaceVelocityMps: number
  readonly bottomVelocityMps: number
  readonly maxVelocityMps: number
  readonly profile: readonly FieldVerticalSample[]
}

export const DEFAULT_FIELD_CONFIG: ReservoirFieldConfig = {
  mode: 'off',
  variable: 'temperature',
  month: 7,
  liftM: 1800,
  zExaggeration: 7,
  depthSliceM: 0,
  waterLevelM: 3275,
  activeProbeId: 'probe-mid',
}

/**
 * 物理形态一致的演示标量场计算（供 CPU 垂向剖面图与 GPU 顶点着色完全同口径使用）：
 * - 水温（°C）：高原深水库季节性温跃层 + 上游黄河冷水入流纵梯度
 * - 流速（m/s）：连续性断面衰减 + 离岸抛物分布 + 坝前发电进水口局部汇流
 */
export function evaluateReservoirFieldSample(
  month: number,
  sNorm: number,
  shoreDistM: number,
  depthBelowSurfaceM: number,
  totalDepthM: number,
): { temperatureC: number; velocityMps: number; thermoclineDepthM: number | null } {
  const s = Math.max(0, Math.min(1, sNorm))
  const H = Math.max(0.5, totalDepthM)
  const d = Math.max(0, Math.min(H, depthBelowSurfaceM))

  // 季节相位：7.6 月为高原库区夏季强分层峰值，1.6 月为冬季弱分层近等温期
  const seasonPhi = Math.cos(((month - 7.6) / 12) * Math.PI * 2)
  const summer01 = Math.max(0, Math.min(1, 0.5 + 0.5 * seasonPhi))
  const tBot = 4.5 + 1.6 * Math.max(0, seasonPhi)
  const tSurfMain = 4.8 + 16.4 * Math.pow(summer01, 1.22)
  const tInflow = 4.2 + 7.2 * Math.pow(summer01, 1.05)

  // 上游库尾冷水入流渐暖至主库区表层
  const inflowCool = Math.exp(-Math.pow(s / 0.25, 1.55))
  const tSurf = tSurfMain - (tSurfMain - tInflow) * inflowCool * (0.65 + 0.35 * summer01)

  // S 型温跃层：夏季 15–22 m 强跃层，秋季加深翻转，冬季近乎消失
  const autumnShift = 0.5 - 0.5 * Math.cos(((month - 6.8) / 12) * Math.PI * 2)
  const dThermo = 14.5 + 18.0 * autumnShift + 5.5 * (1 - s)
  const sigmaZ = 6.8 + 9.5 * (1 - summer01)
  const stratStrength = Math.pow(summer01, 0.82)

  const sig0 = 1 / (1 + Math.exp((0 - dThermo) / sigmaZ))
  const sigD = 1 / (1 + Math.exp((d - dThermo) / sigmaZ))
  const fStrat = sig0 > 1e-4 ? sigD / sig0 : 1
  const thermalWave = 0.32 * Math.sin(s * 10.5 + d * 0.055) * (1 - d / (H + 8))
  const temperatureC =
    tBot + (tSurf - tBot) * (1 - stratStrength + stratStrength * fStrat) + thermalWave * stratStrength

  const thermoclineDepthM = stratStrength > 0.28 && H > dThermo * 0.7 ? Math.min(H * 0.85, dThermo) : null

  // 流速场（m/s）：库尾窄槽高速入流 -> 深水主库区断面扩大急剧衰减 -> 坝前引水口局部取水加速
  const runoffSeason = 0.55 + 0.65 * Math.pow(Math.max(0, Math.sin(((month - 3.2) / 12) * Math.PI * 2)), 1.15)
  const longitudinal = 0.055 + 0.44 * Math.exp(-s * 4.4)
  const lateralFactor = 0.45 + 0.55 * Math.min(1, shoreDistM / 180)
  const verticalDecay = 0.32 + 0.68 * Math.pow(Math.max(0, 1 - d / (H + 2)), 0.55)
  const intakeJet =
    0.16 *
    Math.exp(-Math.pow((s - 0.96) / 0.08, 2)) *
    Math.exp(-Math.pow((d - Math.min(H * 0.42, 34)) / 18, 2))
  const velocityMps = Math.max(0.01, (longitudinal * lateralFactor * verticalDecay + intakeJet) * runoffSeason)

  return { temperatureC, velocityMps, thermoclineDepthM }
}

/** 匹配参考截图的热力分层色带（使用 SRGBColorSpace 正确转线性空间，保真深钴蓝底水与炽烈橙红表层） */
function sampleThermalColor(t01: number, target: THREE.Color) {
  const x = Math.max(0, Math.min(1, t01))
  const stops: [number, number, number, number][] = [
    [0.0, 0.08, 0.14, 0.56],
    [0.18, 0.05, 0.34, 0.88],
    [0.36, 0.02, 0.72, 0.92],
    [0.54, 0.44, 0.90, 0.34],
    [0.74, 0.99, 0.76, 0.12],
    [0.90, 0.99, 0.36, 0.06],
    [1.0, 0.90, 0.10, 0.06],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]
    const b = stops[i + 1]
    if (x <= b[0]) {
      const f = (x - a[0]) / Math.max(1e-5, b[0] - a[0])
      target.setRGB(
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
        a[3] + (b[3] - a[3]) * f,
        THREE.SRGBColorSpace,
      )
      return target
    }
  }
  target.setRGB(0.90, 0.10, 0.06, THREE.SRGBColorSpace)
  return target
}

/** 流速场科学色带（深蓝静水 → 冰青 → 翡翠绿 → 亮金 → 疾流橙红，SRGB 校正） */
function sampleVelocityColor(v01: number, target: THREE.Color) {
  const x = Math.max(0, Math.min(1, v01))
  const stops: [number, number, number, number][] = [
    [0.0, 0.05, 0.14, 0.44],
    [0.25, 0.02, 0.46, 0.76],
    [0.52, 0.06, 0.84, 0.72],
    [0.78, 0.98, 0.82, 0.18],
    [1.0, 0.98, 0.24, 0.10],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]
    const b = stops[i + 1]
    if (x <= b[0]) {
      const f = (x - a[0]) / Math.max(1e-5, b[0] - a[0])
      target.setRGB(
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
        a[3] + (b[3] - a[3]) * f,
        THREE.SRGBColorSpace,
      )
      return target
    }
  }
  target.setRGB(0.98, 0.24, 0.10, THREE.SRGBColorSpace)
  return target
}

function mapScalarToColor(
  variable: ReservoirFieldVariable,
  tempC: number,
  velMps: number,
  target: THREE.Color,
) {
  if (variable === 'temperature') {
    return sampleThermalColor((tempC - 4.0) / 18.0, target)
  }
  return sampleVelocityColor(velMps / 0.52, target)
}

export function buildProbeReading(
  probe: FieldProbeAnchor,
  month: number,
  waterLevelM: number,
  nSamples = 24,
): FieldProbeReading {
  const totalDepthM = Math.max(1.0, waterLevelM - probe.bedElevM)
  const profile: FieldVerticalSample[] = []
  let maxVel = 0
  let thermoDepth: number | null = null

  for (let i = 0; i < nSamples; i++) {
    const frac = i / (nSamples - 1)
    const depthM = frac * totalDepthM
    const res = evaluateReservoirFieldSample(month, probe.sNorm, probe.shoreDistM, depthM, totalDepthM)
    if (res.velocityMps > maxVel) maxVel = res.velocityMps
    if (i === 0) thermoDepth = res.thermoclineDepthM
    profile.push({
      depthM: Number(depthM.toFixed(1)),
      elevationM: Number((waterLevelM - depthM).toFixed(1)),
      temperatureC: Number(res.temperatureC.toFixed(2)),
      velocityMps: Number(res.velocityMps.toFixed(3)),
    })
  }

  return {
    id: probe.id,
    label: probe.label,
    x: probe.x,
    z: probe.z,
    sNorm: probe.sNorm,
    waterLevelM: Number(waterLevelM.toFixed(1)),
    bedElevM: Number(probe.bedElevM.toFixed(1)),
    totalDepthM: Number(totalDepthM.toFixed(1)),
    surfaceTempC: profile[0].temperatureC,
    bottomTempC: profile[profile.length - 1].temperatureC,
    thermoclineDepthM: thermoDepth != null ? Number(thermoDepth.toFixed(1)) : null,
    surfaceVelocityMps: profile[0].velocityMps,
    bottomVelocityMps: profile[profile.length - 1].velocityMps,
    maxVelocityMps: Number(maxVel.toFixed(3)),
    profile,
  }
}

export interface ReservoirField3DController {
  readonly group: THREE.Group
  readonly asset: ReservoirFieldGridAsset
  readonly hitTargets: THREE.Object3D[]
  updateConfig(next: ReservoirFieldConfig): FieldProbeReading | null
  pickAtPoint(worldPoint: THREE.Vector3): FieldProbeReading | null
  selectProbe(probeId: string): FieldProbeReading | null
  tick(elapsedSec: number): void
  dispose(): void
}

/**
 * 构建水库三维物理场可视化引擎：
 * - volume：暗色山体 + 发光库岸投影底框 + 悬浮立体分层三维水体块（顶面 + 真实水下库底 + 垂向分层侧壁 + 垂直导引柱）
 * - plan：平面/深度切片分布场 + 沿程动态流线粒子
 * - section：沿古河道深泓线的纵剖面分层幕 + 半透明库岸线框 + 流线粒子
 */
export function createReservoirField3D(asset: ReservoirFieldGridAsset): ReservoirField3DController {
  const group = new THREE.Group()
  group.name = `ReservoirField3D_${asset.siteId}`
  group.visible = false

  const volumeGroup = new THREE.Group()
  volumeGroup.name = 'Field_VolumeGroup'
  const planGroup = new THREE.Group()
  planGroup.name = 'Field_PlanGroup'
  const sectionGroup = new THREE.Group()
  sectionGroup.name = 'Field_SectionGroup'
  const footprintGroup = new THREE.Group()
  footprintGroup.name = 'Field_FootprintGroup'
  const probeGroup = new THREE.Group()
  probeGroup.name = 'Field_ProbeGroup'

  group.add(footprintGroup, volumeGroup, planGroup, sectionGroup, probeGroup)

  const datumZ = asset.datumZEgm2008M
  const { nx, ny, xMin, xMax, zMin, zMax, bedElevM, sNorm, shoreDistM } = asset.grid
  const dx = (xMax - xMin) / Math.max(1, nx - 1)
  const dz = (zMax - zMin) / Math.max(1, ny - 1)
  const visualScale = Math.max(1.0, Math.hypot(xMax - xMin, zMax - zMin) / 25000)

  const cellIdx = (i: number, j: number) => i * nx + j
  const isValid = (i: number, j: number) => bedElevM[cellIdx(i, j)] !== null

  // 1. 库岸发光投影底框（动态跟随当前水位/切片实际淹没边界，彻底杜绝低水位时岸线错位残影）
  const footprintLineMat = new THREE.LineBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.92,
  })
  const footprintFillMat = new THREE.MeshBasicMaterial({
    color: 0x063b54,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const baseWaterY = asset.normalPoolLevelM - datumZ

  // 构建全库区基础规则网格顶点与三角索引（作为低水位/深层切片动态裁剪母版）
  const baseX: number[] = []
  const baseZ: number[] = []
  const fpIndices: number[] = []
  const gridToFp = new Int32Array(nx * ny).fill(-1)
  for (let i = 0; i < ny; i++) {
    for (let j = 0; j < nx; j++) {
      const k = cellIdx(i, j)
      if (bedElevM[k] === null) continue
      gridToFp[k] = baseX.length
      baseX.push(xMin + j * dx)
      baseZ.push(zMin + i * dz)
    }
  }
  for (let i = 0; i < ny - 1; i++) {
    for (let j = 0; j < nx - 1; j++) {
      const a = gridToFp[cellIdx(i, j)]
      const b = gridToFp[cellIdx(i, j + 1)]
      const c = gridToFp[cellIdx(i + 1, j + 1)]
      const d = gridToFp[cellIdx(i + 1, j)]
      if (a >= 0 && b >= 0 && c >= 0 && d >= 0) {
        fpIndices.push(a, c, b, a, d, c)
      } else if (a >= 0 && b >= 0 && c >= 0) {
        fpIndices.push(a, c, b)
      } else if (a >= 0 && b >= 0 && d >= 0) {
        fpIndices.push(a, d, b)
      } else if (a >= 0 && c >= 0 && d >= 0) {
        fpIndices.push(a, d, c)
      } else if (b >= 0 && c >= 0 && d >= 0) {
        fpIndices.push(b, d, c)
      }
    }
  }
  const nValid = baseX.length
  const validGridIndices = new Int32Array(nValid)
  for (let k = 0; k < nx * ny; k++) {
    if (gridToFp[k] >= 0) validGridIndices[gridToFp[k]] = k
  }

  const fpPos = new Float32Array(nValid * 3)
  for (let v = 0; v < nValid; v++) {
    fpPos[v * 3] = baseX[v]
    fpPos[v * 3 + 1] = baseWaterY + 1.0
    fpPos[v * 3 + 2] = baseZ[v]
  }
  const fpMeshGeo = new THREE.BufferGeometry()
  fpMeshGeo.setAttribute('position', new THREE.BufferAttribute(fpPos, 3))
  fpMeshGeo.setIndex(fpIndices)
  const fpFillMesh = new THREE.Mesh(fpMeshGeo, footprintFillMat)
  fpFillMesh.name = 'Field_FootprintFill'

  const dynamicFootprintLines = new THREE.LineSegments(new THREE.BufferGeometry(), footprintLineMat)
  dynamicFootprintLines.name = 'Field_FootprintOutline'
  footprintGroup.add(fpFillMesh, dynamicFootprintLines)

  // 2. 构建体积块顶面 + 真实水下库底面 + 动态闭合分层侧壁（16 层垂向细分，随水位动态裁切干涸区）
  const topPos = new Float32Array(nValid * 3)
  const topCol = new Float32Array(nValid * 3)
  const topGeo = new THREE.BufferGeometry()
  topGeo.setAttribute('position', new THREE.BufferAttribute(topPos, 3))
  topGeo.setAttribute('color', new THREE.BufferAttribute(topCol, 3))
  topGeo.setIndex(fpIndices)

  const botPos = new Float32Array(nValid * 3)
  const botCol = new Float32Array(nValid * 3)
  const botGeo = new THREE.BufferGeometry()
  botGeo.setAttribute('position', new THREE.BufferAttribute(botPos, 3))
  botGeo.setAttribute('color', new THREE.BufferAttribute(botCol, 3))
  botGeo.setIndex([])

  const fieldSurfaceMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: false,
  })
  const planSurfaceMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: false,
    depthTest: false,
    depthWrite: false,
  })
  const topMesh = new THREE.Mesh(topGeo, fieldSurfaceMat)
  topMesh.name = 'Field_VolumeTop'
  const botMesh = new THREE.Mesh(botGeo, fieldSurfaceMat)
  botMesh.name = 'Field_VolumeBottom'

  const WALL_LAYERS = 16
  const wallMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  })
  const wallMesh = new THREE.Mesh(new THREE.BufferGeometry(), wallMat)
  wallMesh.name = 'Field_VolumeWall'

  // 垂直导引柱（仅在有水深泓站位绘制，干涸区自动隐藏）
  const pillarPositions = new Float32Array(Math.min(24, asset.thalweg.length) * 2 * 3)
  const pillarGeo = new THREE.BufferGeometry()
  pillarGeo.setAttribute('position', new THREE.BufferAttribute(pillarPositions, 3))
  const pillarMat = new THREE.LineBasicMaterial({
    color: 0x00d8ff,
    transparent: true,
    opacity: 0.35,
  })
  const pillarLines = new THREE.LineSegments(pillarGeo, pillarMat)

  // 顶面高亮外框轮廓线（动态跟随有水外边界）
  const topRimLines = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.58 }),
  )

  volumeGroup.add(topMesh, botMesh, wallMesh, topRimLines, pillarLines)

  // 3. 平面深度切片网格（Plan Mode — 俯视专题图模式关闭深度裁剪，防止陡峻峡谷山崖挖洞遮挡水面）
  const planPos = new Float32Array(nValid * 3)
  const planCol = new Float32Array(nValid * 3)
  const planGeo = new THREE.BufferGeometry()
  planGeo.setAttribute('position', new THREE.BufferAttribute(planPos, 3))
  planGeo.setAttribute('color', new THREE.BufferAttribute(planCol, 3))
  planGeo.setIndex(fpIndices)
  const planMesh = new THREE.Mesh(planGeo, planSurfaceMat)
  planMesh.name = 'Field_PlanSlice'
  planMesh.renderOrder = 6
  planGroup.add(planMesh)

  /**
   * 按当前水位与最小水深动态提取“有水主连通子网”：
   * 1) 剔除干涸网格与微小离群碎块（< 6 三角面）；
   * 2) 动态追踪暴露外边界边并对岸线顶点做 3 轮拉普拉斯平滑，低水位/深层切片同样保持丝滑峡谷曲线。
   */
  const curX = new Float32Array(nValid)
  const curZ = new Float32Array(nValid)
  const tmpNextX = new Float32Array(nValid)
  const tmpNextZ = new Float32Array(nValid)
  const cellAlive = new Uint8Array(nValid)

  function extractActiveWetSubmesh(waterLevelM: number, minDepthM: number) {
    for (let v = 0; v < nValid; v++) {
      const k = validGridIndices[v]
      const bed = bedElevM[k]
      cellAlive[v] = bed !== null && waterLevelM - bed >= minDepthM ? 1 : 0
      curX[v] = baseX[v]
      curZ[v] = baseZ[v]
    }

    const rawTris: number[] = []
    for (let t = 0; t < fpIndices.length; t += 3) {
      const a = fpIndices[t]
      const b = fpIndices[t + 1]
      const c = fpIndices[t + 2]
      if (cellAlive[a] && cellAlive[b] && cellAlive[c]) {
        rawTris.push(a, b, c)
      }
    }

    // 过滤低水位产生的极小离群碎块（保留所有 >= 8 个三角面的连通水体组件）
    const activeTris: number[] = []
    const inMainComp = new Uint8Array(nValid)
    if (rawTris.length > 0) {
      const parent = new Int32Array(nValid)
      const compSize = new Int32Array(nValid)
      for (let v = 0; v < nValid; v++) {
        parent[v] = v
        compSize[v] = 0
      }
      const find = (x: number): number => {
        let r = x
        while (parent[r] !== r) r = parent[r]
        let cur = x
        while (parent[cur] !== r) {
          const nxt = parent[cur]
          parent[cur] = r
          cur = nxt
        }
        return r
      }
      const unite = (a: number, b: number) => {
        const ra = find(a)
        const rb = find(b)
        if (ra !== rb) parent[rb] = ra
      }
      for (let t = 0; t < rawTris.length; t += 3) {
        unite(rawTris[t], rawTris[t + 1])
        unite(rawTris[t + 1], rawTris[t + 2])
      }
      let maxComp = 0
      let mainRoot = -1
      for (let t = 0; t < rawTris.length; t += 3) {
        const r = find(rawTris[t])
        compSize[r] += 1
        if (compSize[r] > maxComp) {
          maxComp = compSize[r]
          mainRoot = r
        }
      }
      for (let t = 0; t < rawTris.length; t += 3) {
        if (find(rawTris[t]) === mainRoot) {
          const a = rawTris[t]
          const b = rawTris[t + 1]
          const c = rawTris[t + 2]
          activeTris.push(a, b, c)
          inMainComp[a] = 1
          inMainComp[b] = 1
          inMainComp[c] = 1
        }
      }
    }

    // 统计外露边界边与边界邻接表
    const edgeCount = new Map<string, { a: number; b: number; count: number }>()
    for (let t = 0; t < activeTris.length; t += 3) {
      const tri = [activeTris[t], activeTris[t + 1], activeTris[t + 2]]
      for (let e = 0; e < 3; e++) {
        const a = tri[e]
        const b = tri[(e + 1) % 3]
        const lo = Math.min(a, b)
        const hi = Math.max(a, b)
        const key = `${lo}_${hi}`
        const rec = edgeCount.get(key)
        if (rec) rec.count += 1
        else edgeCount.set(key, { a, b, count: 1 })
      }
    }

    const activeEdges: [number, number][] = []
    const boundaryAdj = new Map<number, number[]>()
    for (const rec of edgeCount.values()) {
      if (rec.count === 1) {
        activeEdges.push([rec.a, rec.b])
        const la = boundaryAdj.get(rec.a)
        if (la) la.push(rec.b)
        else boundaryAdj.set(rec.a, [rec.b])
        const lb = boundaryAdj.get(rec.b)
        if (lb) lb.push(rec.a)
        else boundaryAdj.set(rec.b, [rec.a])
      }
    }

    // 3 轮拉普拉斯平滑动态岸线顶点
    for (let pass = 0; pass < 3; pass++) {
      for (const [v, nbrs] of boundaryAdj.entries()) {
        if (nbrs.length < 2) {
          tmpNextX[v] = curX[v]
          tmpNextZ[v] = curZ[v]
          continue
        }
        let sx = 0
        let sz = 0
        for (const nb of nbrs) {
          sx += curX[nb]
          sz += curZ[nb]
        }
        tmpNextX[v] = curX[v] * 0.5 + (sx / nbrs.length) * 0.5
        tmpNextZ[v] = curZ[v] * 0.5 + (sz / nbrs.length) * 0.5
      }
      for (const v of boundaryAdj.keys()) {
        curX[v] = tmpNextX[v]
        curZ[v] = tmpNextZ[v]
      }
    }

    return { activeTris, activeEdges, inMainComp }
  }

  // 4. 沿程纵剖面切片（Section Mode — 同步渲染干流深泓线 + 全部主要支流深泓线立体剖面网络！）
  const SEC_LAYERS = 24
  const nSt = asset.thalweg.length
  const allBranches: readonly (readonly FieldThalwegStation[])[] = [
    asset.thalweg,
    ...(asset.tributaryThalwegs ?? []).filter((br) => br.length >= 2),
  ]
  const secBedLineMat = new THREE.LineBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.95 })
  const secTopLineMat = new THREE.LineBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.85 })

  const sectionBranches = allBranches.map((stations, bIdx) => {
    const count = stations.length
    const pos = new Float32Array(count * (SEC_LAYERS + 1) * 3)
    const col = new Float32Array(count * (SEC_LAYERS + 1) * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const mesh = new THREE.Mesh(geo, fieldSurfaceMat)
    mesh.name = bIdx === 0 ? 'Field_LongitudinalSection_Main' : `Field_LongitudinalSection_Trib_${bIdx}`

    const bedPos = new Float32Array(count * 3)
    const bedGeo = new THREE.BufferGeometry()
    bedGeo.setAttribute('position', new THREE.BufferAttribute(bedPos, 3))
    const bedLine = new THREE.Line(bedGeo, secBedLineMat)

    const topPosB = new Float32Array(count * 3)
    const topGeoB = new THREE.BufferGeometry()
    topGeoB.setAttribute('position', new THREE.BufferAttribute(topPosB, 3))
    const topLine = new THREE.Line(topGeoB, secTopLineMat)

    sectionGroup.add(mesh, bedLine, topLine)
    return { stations, pos, col, geo, mesh, bedPos, bedGeo, topPos: topPosB, topGeo: topGeoB }
  })

  // 5. 动态流线粒子（沿干流与主要支流深泓线自源头汇流至坝前）
  const STREAM_COUNT = 280
  const branchCount = allBranches.length
  const streamMeta = Array.from({ length: STREAM_COUNT }, (_, idx) => {
    // 约 70% 粒子沿干流、30% 粒子均匀分布到各主要支流
    const branchIdx = branchCount > 1 && idx % 10 >= 7 ? 1 + (idx % (branchCount - 1)) : 0
    return {
      branchIdx,
      phase: (idx / STREAM_COUNT) + ((idx * 37) % 97) / 970,
      lateralFrac: (((idx * 53) % 100) / 100 - 0.5) * 0.72,
      depthFrac: 0.06 + (((idx * 29) % 100) / 100) * 0.65,
      speedScale: 0.75 + (((idx * 17) % 100) / 100) * 0.5,
    }
  })
  const streamPos = new Float32Array(STREAM_COUNT * 3)
  const streamGeo = new THREE.BufferGeometry()
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPos, 3))
  const streamMat = new THREE.PointsMaterial({
    color: 0xdffbff,
    size: 55 * visualScale,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const streamPoints = new THREE.Points(streamGeo, streamMat)
  streamPoints.name = 'Field_FlowParticles'
  streamPoints.renderOrder = 7
  group.add(streamPoints)

  // 6. 探针 3D 标柱与高亮光球（随库区尺度自适应比例）
  const probeMarkers = new Map<string, { stem: THREE.Line; head: THREE.Mesh; ring: THREE.Mesh }>()
  const headGeo = new THREE.SphereGeometry(75 * visualScale, 16, 12)
  const ringGeo = new THREE.RingGeometry(110 * visualScale, 165 * visualScale, 24)
  ringGeo.rotateX(-Math.PI / 2)

  function ensureProbeVisual(id: string, isCustom = false) {
    let existing = probeMarkers.get(id)
    if (existing) return existing
    const stemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 200, 0),
    ])
    const stem = new THREE.Line(
      stemGeo,
      new THREE.LineBasicMaterial({ color: isCustom ? 0xffd166 : 0x00f0ff, transparent: true, opacity: 0.9 }),
    )
    const head = new THREE.Mesh(
      headGeo,
      new THREE.MeshBasicMaterial({ color: isCustom ? 0xffd166 : 0x00f0ff }),
    )
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: isCustom ? 0xffd166 : 0x00f0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      }),
    )
    probeGroup.add(stem, head, ring)
    existing = { stem, head, ring }
    probeMarkers.set(id, existing)
    return existing
  }

  for (const p of asset.probes) ensureProbeVisual(p.id, false)

  let currentConfig: ReservoirFieldConfig = { ...DEFAULT_FIELD_CONFIG }
  let customProbe: FieldProbeAnchor | null = null
  const tmpColor = new THREE.Color()

  function getActiveProbeAnchor(): FieldProbeAnchor | null {
    if (customProbe && currentConfig.activeProbeId === customProbe.id) return customProbe
    const found = asset.probes.find((p) => p.id === currentConfig.activeProbeId)
    return found ?? asset.probes[Math.min(1, asset.probes.length - 1)] ?? null
  }

  function rebuildGeometriesAndColors() {
    const cfg = currentConfig
    const isOff = cfg.mode === 'off'
    group.visible = !isOff
    if (isOff) return

    volumeGroup.visible = cfg.mode === 'volume'
    planGroup.visible = cfg.mode === 'plan'
    sectionGroup.visible = cfg.mode === 'section'
    footprintGroup.visible = true
    streamPoints.visible = cfg.mode === 'plan' || cfg.mode === 'section'

    const waterY = cfg.waterLevelM - datumZ
    const lift = cfg.mode === 'volume' ? cfg.liftM : 0
    const zExag = cfg.mode === 'plan' ? 1 : cfg.zExaggeration

    // 统一按当前模式与模拟水位提取动态有水子网（低水位真正裁掉干涸河床，绝不悬空画干薄片！）
    const minDepthForMode = cfg.mode === 'plan' ? Math.max(0.25, cfg.depthSliceM + 0.25) : 0.45
    const { activeTris, activeEdges, inMainComp } = extractActiveWetSubmesh(cfg.waterLevelM, minDepthForMode)

    // 同步刷新动态青色库岸投影底框（紧贴当前实际有水边界，零旧水位错位残影）
    const isPlan = cfg.mode === 'plan'
    footprintLineMat.depthTest = !isPlan
    footprintLineMat.needsUpdate = true
    dynamicFootprintLines.renderOrder = isPlan ? 7 : 2
    fpFillMesh.visible = cfg.mode !== 'plan'
    const fpOutlineY = isPlan ? waterY + 34 - Math.max(0, cfg.depthSliceM) * 0.25 : waterY + 3.0
    for (let v = 0; v < nValid; v++) {
      fpPos[v * 3] = curX[v]
      fpPos[v * 3 + 1] = waterY + 1.0
      fpPos[v * 3 + 2] = curZ[v]
    }
    fpMeshGeo.setIndex(activeTris)
    fpMeshGeo.attributes.position.needsUpdate = true
    const fpLinePos = new Float32Array(activeEdges.length * 6)
    for (let e = 0; e < activeEdges.length; e++) {
      const [va, vb] = activeEdges[e]
      fpLinePos[e * 6] = curX[va]
      fpLinePos[e * 6 + 1] = fpOutlineY
      fpLinePos[e * 6 + 2] = curZ[va]
      fpLinePos[e * 6 + 3] = curX[vb]
      fpLinePos[e * 6 + 4] = fpOutlineY
      fpLinePos[e * 6 + 5] = curZ[vb]
    }
    const oldFpLineGeo = dynamicFootprintLines.geometry
    const newFpLineGeo = new THREE.BufferGeometry()
    newFpLineGeo.setAttribute('position', new THREE.BufferAttribute(fpLinePos, 3))
    dynamicFootprintLines.geometry = newFpLineGeo
    oldFpLineGeo.dispose()

    // A) 更新顶面、底面与动态侧壁（Volume 模式）
    if (cfg.mode === 'volume') {
      const topY = waterY + lift
      for (let v = 0; v < nValid; v++) {
        const k = validGridIndices[v]
        const bed = bedElevM[k] ?? cfg.waterLevelM
        const s = sNorm[k] ?? 0.5
        const sd = shoreDistM[k] ?? 60
        const depth = Math.max(0.5, cfg.waterLevelM - bed)

        topPos[v * 3] = curX[v]
        topPos[v * 3 + 1] = topY
        topPos[v * 3 + 2] = curZ[v]
        const sTop = evaluateReservoirFieldSample(cfg.month, s, sd, 0, depth)
        mapScalarToColor(cfg.variable, sTop.temperatureC, sTop.velocityMps, tmpColor)
        topCol[v * 3] = tmpColor.r
        topCol[v * 3 + 1] = tmpColor.g
        topCol[v * 3 + 2] = tmpColor.b

        botPos[v * 3] = curX[v]
        botPos[v * 3 + 1] = topY - depth * zExag
        botPos[v * 3 + 2] = curZ[v]
        const sBot = evaluateReservoirFieldSample(cfg.month, s, sd, depth, depth)
        mapScalarToColor(cfg.variable, sBot.temperatureC, sBot.velocityMps, tmpColor)
        botCol[v * 3] = tmpColor.r
        botCol[v * 3 + 1] = tmpColor.g
        botCol[v * 3 + 2] = tmpColor.b
      }
      const botTris = new Array<number>(activeTris.length)
      for (let t = 0; t < activeTris.length; t += 3) {
        botTris[t] = activeTris[t]
        botTris[t + 1] = activeTris[t + 2]
        botTris[t + 2] = activeTris[t + 1]
      }
      topGeo.setIndex(activeTris)
      topGeo.attributes.position.needsUpdate = true
      topGeo.attributes.color.needsUpdate = true
      topGeo.computeBoundingSphere()
      botGeo.setIndex(botTris)
      botGeo.attributes.position.needsUpdate = true
      botGeo.attributes.color.needsUpdate = true
      botGeo.computeBoundingSphere()

      // 动态构建当前有水边界的 16 层垂向闭合侧壁与顶缘轮廓
      const nEdges = activeEdges.length
      const wallPos = new Float32Array(nEdges * 2 * (WALL_LAYERS + 1) * 3)
      const wallCol = new Float32Array(nEdges * 2 * (WALL_LAYERS + 1) * 3)
      const wallIndices: number[] = []
      const topRimPos = new Float32Array(nEdges * 6)

      const maxNormalDepth = Math.max(20, asset.normalPoolLevelM - asset.minBedLevelM)
      const levelRatio = THREE.MathUtils.clamp((cfg.waterLevelM - asset.minBedLevelM) / maxNormalDepth, 0.25, 1.0)

      for (let e = 0; e < nEdges; e++) {
        const [va, vb] = activeEdges[e]
        const ka = validGridIndices[va]
        const kb = validGridIndices[vb]
        const xa = curX[va]
        const za = curZ[va]
        const xb = curX[vb]
        const zb = curZ[vb]

        const bedA = bedElevM[ka] ?? cfg.waterLevelM - 2
        const bedB = bedElevM[kb] ?? cfg.waterLevelM - 2
        const sA = sNorm[ka] ?? 0.5
        const sB = sNorm[kb] ?? 0.5
        const sdA = shoreDistM[ka] ?? 35
        const sdB = shoreDistM[kb] ?? 35
        // 真实水深与按水位比例缩放的纵深视觉剖面厚度结合（低水位同步变薄，且干涸端已彻底裁除）
        const realDepthA = Math.max(1.0, cfg.waterLevelM - bedA)
        const realDepthB = Math.max(1.0, cfg.waterLevelM - bedB)
        const localDepthA = Math.max(realDepthA, (10 + 115 * Math.pow(sA, 1.35)) * levelRatio)
        const localDepthB = Math.max(realDepthB, (10 + 115 * Math.pow(sB, 1.35)) * levelRatio)

        topRimPos[e * 6] = xa
        topRimPos[e * 6 + 1] = topY + 2
        topRimPos[e * 6 + 2] = za
        topRimPos[e * 6 + 3] = xb
        topRimPos[e * 6 + 4] = topY + 2
        topRimPos[e * 6 + 5] = zb

        const base = e * 2 * (WALL_LAYERS + 1)
        for (let l = 0; l < WALL_LAYERS; l++) {
          const a0 = base + l * 2
          const b0 = a0 + 1
          const a1 = base + (l + 1) * 2
          const b1 = a1 + 1
          wallIndices.push(a0, a1, b0, b0, a1, b1)
        }
        for (let l = 0; l <= WALL_LAYERS; l++) {
          const frac = l / WALL_LAYERS
          const dA = frac * localDepthA
          const dB = frac * localDepthB
          const idxA = (base + l * 2) * 3
          const idxB = idxA + 3

          wallPos[idxA] = xa
          wallPos[idxA + 1] = topY - dA * zExag
          wallPos[idxA + 2] = za
          wallPos[idxB] = xb
          wallPos[idxB + 1] = topY - dB * zExag
          wallPos[idxB + 2] = zb

          const rA = evaluateReservoirFieldSample(cfg.month, sA, sdA, dA, localDepthA)
          mapScalarToColor(cfg.variable, rA.temperatureC, rA.velocityMps, tmpColor)
          const wallShade = 0.88 + 0.12 * (1 - frac)
          wallCol[idxA] = tmpColor.r * wallShade
          wallCol[idxA + 1] = tmpColor.g * wallShade
          wallCol[idxA + 2] = tmpColor.b * wallShade

          const rB = evaluateReservoirFieldSample(cfg.month, sB, sdB, dB, localDepthB)
          mapScalarToColor(cfg.variable, rB.temperatureC, rB.velocityMps, tmpColor)
          wallCol[idxB] = tmpColor.r * wallShade
          wallCol[idxB + 1] = tmpColor.g * wallShade
          wallCol[idxB + 2] = tmpColor.b * wallShade
        }
      }

      const oldWallGeo = wallMesh.geometry
      const newWallGeo = new THREE.BufferGeometry()
      newWallGeo.setAttribute('position', new THREE.BufferAttribute(wallPos, 3))
      newWallGeo.setAttribute('color', new THREE.BufferAttribute(wallCol, 3))
      newWallGeo.setIndex(wallIndices)
      wallMesh.geometry = newWallGeo
      oldWallGeo.dispose()

      const oldRimGeo = topRimLines.geometry
      const newRimGeo = new THREE.BufferGeometry()
      newRimGeo.setAttribute('position', new THREE.BufferAttribute(topRimPos, 3))
      topRimLines.geometry = newRimGeo
      oldRimGeo.dispose()

      // 仅在当前主连通有水体覆盖的深泓站位绘制垂直悬浮导引柱，干涸与断流上游零悬空引线
      const wetStations = asset.thalweg.filter((st) => {
        if (cfg.waterLevelM - st.bedElevM < 1.5) return false
        const j = Math.round((st.x - xMin) / dx)
        const i = Math.round((st.z - zMin) / dz)
        if (i < 0 || i >= ny || j < 0 || j >= nx) return false
        const vIdx = gridToFp[cellIdx(i, j)]
        return vIdx >= 0 && inMainComp[vIdx] === 1
      })
      const nPilMax = pillarPositions.length / 6
      const nPil = Math.min(nPilMax, wetStations.length)
      for (let p = 0; p < nPil; p++) {
        const st = wetStations[Math.min(wetStations.length - 1, Math.floor((p / Math.max(1, nPil - 1)) * (wetStations.length - 1)))]
        const depth = Math.max(4, cfg.waterLevelM - st.bedElevM)
        const botY = topY - depth * zExag
        pillarPositions[p * 6] = st.x
        pillarPositions[p * 6 + 1] = waterY + 3
        pillarPositions[p * 6 + 2] = st.z
        pillarPositions[p * 6 + 3] = st.x
        pillarPositions[p * 6 + 4] = Math.max(waterY + 3, botY)
        pillarPositions[p * 6 + 5] = st.z
      }
      pillarGeo.setDrawRange(0, nPil * 2)
      pillarGeo.attributes.position.needsUpdate = true
    }

    // B) 更新平面切片（Plan Mode — 光滑动态岸线 + 无山体遮挡清晰专题分布）
    if (cfg.mode === 'plan') {
      const sliceD = Math.max(0, cfg.depthSliceM)
      const sliceY = waterY + 32 - sliceD * 0.25
      for (let v = 0; v < nValid; v++) {
        const k = validGridIndices[v]
        const bed = bedElevM[k] ?? cfg.waterLevelM
        const depth = Math.max(0.5, cfg.waterLevelM - bed)
        planPos[v * 3] = curX[v]
        planPos[v * 3 + 1] = sliceY
        planPos[v * 3 + 2] = curZ[v]
        const s = sNorm[k] ?? 0.5
        const sd = shoreDistM[k] ?? 60
        const res = evaluateReservoirFieldSample(cfg.month, s, sd, sliceD, depth)
        mapScalarToColor(cfg.variable, res.temperatureC, res.velocityMps, tmpColor)
        planCol[v * 3] = tmpColor.r
        planCol[v * 3 + 1] = tmpColor.g
        planCol[v * 3 + 2] = tmpColor.b
      }
      planGeo.setIndex(activeTris)
      planGeo.attributes.position.needsUpdate = true
      planGeo.attributes.color.needsUpdate = true
      planGeo.computeBoundingSphere()
    }

    // C) 更新沿程纵剖面切片（Section Mode — 同步渲染干流与所有主要支流有水河段，低水位干涸段自动裁切）
    const maxSecDepthM = Math.max(30, cfg.waterLevelM - asset.minBedLevelM)
    const secTopY = waterY + Math.max(950, maxSecDepthM * zExag + 260)
    if (cfg.mode === 'section') {
      const topY = secTopY
      for (const br of sectionBranches) {
        const sts = br.stations
        const count = sts.length
        let firstWet = -1
        let lastWet = -1
        const activeSecIndices: number[] = []
        for (let sIdx = 0; sIdx < count; sIdx++) {
          const st = sts[sIdx]
          const rawD = cfg.waterLevelM - st.bedElevM
          if (rawD >= 0.5) {
            if (firstWet < 0) firstWet = sIdx
            lastWet = sIdx
          }
          const depth = Math.max(0.5, rawD)
          br.topPos[sIdx * 3] = st.x
          br.topPos[sIdx * 3 + 1] = topY + 6
          br.topPos[sIdx * 3 + 2] = st.z
          br.bedPos[sIdx * 3] = st.x
          br.bedPos[sIdx * 3 + 1] = topY - depth * zExag - 4
          br.bedPos[sIdx * 3 + 2] = st.z

          for (let l = 0; l <= SEC_LAYERS; l++) {
            const frac = l / SEC_LAYERS
            const d = frac * depth
            const vIdx = (sIdx * (SEC_LAYERS + 1) + l) * 3
            br.pos[vIdx] = st.x
            br.pos[vIdx + 1] = topY - d * zExag
            br.pos[vIdx + 2] = st.z

            const res = evaluateReservoirFieldSample(cfg.month, st.sNorm, st.halfWidthM, d, depth)
            mapScalarToColor(cfg.variable, res.temperatureC, res.velocityMps, tmpColor)
            br.col[vIdx] = tmpColor.r
            br.col[vIdx + 1] = tmpColor.g
            br.col[vIdx + 2] = tmpColor.b
          }
        }
        for (let sIdx = 0; sIdx < count - 1; sIdx++) {
          if (cfg.waterLevelM - sts[sIdx].bedElevM >= 0.5 && cfg.waterLevelM - sts[sIdx + 1].bedElevM >= 0.5) {
            for (let l = 0; l < SEC_LAYERS; l++) {
              const a0 = sIdx * (SEC_LAYERS + 1) + l
              const a1 = a0 + 1
              const b0 = (sIdx + 1) * (SEC_LAYERS + 1) + l
              const b1 = b0 + 1
              activeSecIndices.push(a0, a1, b0, b0, a1, b1)
            }
          }
        }
        br.geo.setIndex(activeSecIndices)
        br.geo.attributes.position.needsUpdate = true
        br.geo.attributes.color.needsUpdate = true
        br.geo.computeBoundingSphere()
        const wetLineCount = firstWet >= 0 && lastWet >= firstWet ? lastWet - firstWet + 1 : 0
        br.bedGeo.setDrawRange(Math.max(0, firstWet), wetLineCount)
        br.topGeo.setDrawRange(Math.max(0, firstWet), wetLineCount)
        br.bedGeo.attributes.position.needsUpdate = true
        br.topGeo.attributes.position.needsUpdate = true
      }
    }

    // D) 更新 3D 探针标柱位置与高亮状态（干涸站位自动隐藏，平面场模式置顶清晰可见）
    const allProbes: FieldProbeAnchor[] = customProbe ? [...asset.probes, customProbe] : [...asset.probes]
    const activeId = getActiveProbeAnchor()?.id ?? null
    const baseProbeY =
      cfg.mode === 'volume'
        ? waterY + lift
        : cfg.mode === 'section'
          ? secTopY
          : waterY + 42

    for (const [pid, vis] of probeMarkers.entries()) {
      const p = allProbes.find((item) => item.id === pid)
      if (!p || cfg.waterLevelM - p.bedElevM < 0.5) {
        vis.stem.visible = vis.head.visible = vis.ring.visible = false
        continue
      }
      const isSelected = pid === activeId
      vis.stem.visible = vis.head.visible = vis.ring.visible = true
      vis.stem.renderOrder = vis.head.renderOrder = vis.ring.renderOrder = isPlan ? 8 : 4
      ;(vis.stem.material as THREE.LineBasicMaterial).depthTest = !isPlan
      ;(vis.head.material as THREE.MeshBasicMaterial).depthTest = !isPlan
      ;(vis.ring.material as THREE.MeshBasicMaterial).depthTest = !isPlan
      const stemH = (isSelected ? 420 : 260) * visualScale
      const stemAttr = vis.stem.geometry.attributes.position as THREE.BufferAttribute
      stemAttr.setXYZ(0, p.x, baseProbeY, p.z)
      stemAttr.setXYZ(1, p.x, baseProbeY + stemH, p.z)
      stemAttr.needsUpdate = true
      vis.head.position.set(p.x, baseProbeY + stemH, p.z)
      vis.head.scale.setScalar(isSelected ? 1.35 : 0.9)
      vis.ring.position.set(p.x, baseProbeY + 8, p.z)
      vis.ring.scale.setScalar(isSelected ? 1.5 : 0.85)
    }
  }

  function sampleGridAtXZ(worldX: number, worldZ: number): FieldProbeAnchor | null {
    const fj = (worldX - xMin) / dx
    const fi = (worldZ - zMin) / dz
    const j = Math.round(fj)
    const i = Math.round(fi)
    if (i < 0 || i >= ny || j < 0 || j >= nx || !isValid(i, j)) return null
    const k = cellIdx(i, j)
    const bed = bedElevM[k]
    const s = sNorm[k]
    const sd = shoreDistM[k]
    if (bed === null || s === null || sd === null) return null
    return {
      id: 'probe-custom',
      label: `交互探针 (${Math.round(s * 100)}% 坝前方向)`,
      x: worldX,
      z: worldZ,
      bedElevM: bed,
      sNorm: s,
      shoreDistM: sd,
    }
  }

  function updateConfig(next: ReservoirFieldConfig): FieldProbeReading | null {
    currentConfig = { ...next }
    rebuildGeometriesAndColors()
    const anchor = getActiveProbeAnchor()
    return anchor ? buildProbeReading(anchor, currentConfig.month, currentConfig.waterLevelM) : null
  }

  function pickAtPoint(worldPoint: THREE.Vector3): FieldProbeReading | null {
    const sampled = sampleGridAtXZ(worldPoint.x, worldPoint.z)
    if (!sampled) return null
    customProbe = sampled
    ensureProbeVisual(sampled.id, true)
    currentConfig = { ...currentConfig, activeProbeId: sampled.id }
    rebuildGeometriesAndColors()
    return buildProbeReading(sampled, currentConfig.month, currentConfig.waterLevelM)
  }

  function selectProbe(probeId: string): FieldProbeReading | null {
    currentConfig = { ...currentConfig, activeProbeId: probeId }
    rebuildGeometriesAndColors()
    const anchor = getActiveProbeAnchor()
    return anchor ? buildProbeReading(anchor, currentConfig.month, currentConfig.waterLevelM) : null
  }

  function tick(elapsedSec: number) {
    if (!group.visible || !streamPoints.visible || nSt < 2) return
    const cfg = currentConfig
    const waterY = cfg.waterLevelM - datumZ
    for (let i = 0; i < STREAM_COUNT; i++) {
      const m = streamMeta[i]
      const sts = allBranches[m.branchIdx] ?? asset.thalweg
      const bCount = sts.length
      if (bCount < 2) continue
      const u = (m.phase + elapsedSec * 0.035 * m.speedScale) % 1
      const fIdx = u * (bCount - 1)
      const i0 = Math.floor(fIdx)
      const i1 = Math.min(bCount - 1, i0 + 1)
      const t = fIdx - i0
      const st0 = sts[i0]
      const st1 = sts[i1]
      const px = st0.x + (st1.x - st0.x) * t
      const pz = st0.z + (st1.z - st0.z) * t
      const bed = st0.bedElevM + (st1.bedElevM - st0.bedElevM) * t
      const hw = st0.halfWidthM + (st1.halfWidthM - st0.halfWidthM) * t
      if (cfg.waterLevelM - bed < 0.6) {
        streamPos[i * 3] = px
        streamPos[i * 3 + 1] = -99999
        streamPos[i * 3 + 2] = pz
        continue
      }

      if (cfg.mode === 'plan') {
        const tx = st1.x - st0.x
        const tz = st1.z - st0.z
        const tLen = Math.hypot(tx, tz) || 1
        const nxDir = -tz / tLen
        const nzDir = tx / tLen
        streamPos[i * 3] = px + nxDir * hw * m.lateralFrac
        streamPos[i * 3 + 1] = waterY + 46 - cfg.depthSliceM * 0.25
        streamPos[i * 3 + 2] = pz + nzDir * hw * m.lateralFrac
      } else {
        const depth = Math.max(2, cfg.waterLevelM - bed)
        const maxSecDepthM = Math.max(30, cfg.waterLevelM - asset.minBedLevelM)
        const secTopY = waterY + Math.max(950, maxSecDepthM * cfg.zExaggeration + 260)
        streamPos[i * 3] = px
        streamPos[i * 3 + 1] = secTopY - depth * m.depthFrac * cfg.zExaggeration
        streamPos[i * 3 + 2] = pz
      }
    }
    streamGeo.attributes.position.needsUpdate = true
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) m.dispose()
      }
    })
    headGeo.dispose()
    ringGeo.dispose()
  }

  return {
    group,
    asset,
    hitTargets: [topMesh, planMesh, ...sectionBranches.map((b) => b.mesh)],
    updateConfig,
    pickAtPoint,
    selectProbe,
    tick,
    dispose,
  }
}
