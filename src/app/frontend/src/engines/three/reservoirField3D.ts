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
  readonly showFlowParticles?: boolean
  readonly longitudinalCut?: boolean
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
  readonly uMps: number
  readonly vMps: number
  readonly wMps: number
  readonly profile: readonly FieldVerticalSample[]
}

export const DEFAULT_FIELD_CONFIG: ReservoirFieldConfig = {
  mode: 'off',
  variable: 'temperature',
  month: 7,
  liftM: 1800,
  zExaggeration: 9,
  depthSliceM: 0,
  waterLevelM: 3275,
  activeProbeId: 'probe-mid',
  showFlowParticles: true,
  longitudinalCut: false,
}

/**
 * 物理形态一致的标量与三维流速场计算（供 CPU 垂向剖面、2D 纵剖面画布与 GPU 3D 着色器完全同口径使用）：
 * - 水温（°C）：高原深水库季节性温跃层 + 上游冷水入流纵梯度 + 垂向微波动
 * - 流速（m/s）：连续性断面衰减 + 离岸抛物分布 + 坝前分层取水口局部汇流 + 垂向微环流分量 (u, v, w)
 */
export function evaluateReservoirFieldSample(
  month: number,
  sNorm: number,
  shoreDistM: number,
  depthBelowSurfaceM: number,
  totalDepthM: number,
): { temperatureC: number; velocityMps: number; wMps: number; thermoclineDepthM: number | null } {
  const s = Math.max(0, Math.min(1, sNorm))
  const H = Math.max(0.5, totalDepthM)
  const d = Math.max(0, Math.min(H, depthBelowSurfaceM))

  const seasonPhi = Math.cos(((month - 7.6) / 12) * Math.PI * 2)
  const summer01 = Math.max(0, Math.min(1, 0.5 + 0.5 * seasonPhi))
  const tBot = 4.6 + 1.3 * Math.max(0, seasonPhi)
  const tSurfMain = 5.0 + 16.4 * Math.pow(summer01, 1.16)
  const tInflow = 4.2 + 6.4 * Math.pow(summer01, 1.05)

  // 沿程冷水入流过渡带（覆盖上游 0..55% 库段：冷青 → 浅绿 → 暖黄 → 坝前暖橙红，岸边浅水微增温）
  const inflowCool = Math.exp(-Math.pow(s / 0.44, 1.42))
  const shoreWarm = 0.85 * (1 - Math.min(1, shoreDistM / 380)) * summer01
  const tSurf = tSurfMain - (tSurfMain - tInflow) * inflowCool * (0.72 + 0.28 * summer01) + shoreWarm

  const autumnShift = 0.5 - 0.5 * Math.cos(((month - 6.8) / 12) * Math.PI * 2)
  const dThermo = 14.0 + 17.5 * autumnShift + 5.0 * (1 - s)
  const sigmaZ = 6.2 + 9.2 * (1 - summer01)
  const stratStrength = Math.pow(summer01, 0.80)

  const sig0 = 1 / (1 + Math.exp((0 - dThermo) / sigmaZ))
  const sigD = 1 / (1 + Math.exp((d - dThermo) / sigmaZ))
  const fStrat = sig0 > 1e-4 ? sigD / sig0 : 1
  const thermalWave = 0.28 * Math.sin(s * 10.2 + d * 0.05) * (1 - d / (H + 8))
  const temperatureC =
    tBot + (tSurf - tBot) * (1 - stratStrength + stratStrength * fStrat) + thermalWave * stratStrength

  const thermoclineDepthM = stratStrength > 0.28 && H > dThermo * 0.7 ? Math.min(H * 0.85, dThermo) : null

  const runoffSeason = 0.62 + 0.58 * Math.pow(Math.max(0, Math.sin(((month - 3.2) / 12) * Math.PI * 2)), 1.12)
  const longitudinal = 0.07 + 0.34 * Math.exp(-s * 2.75)
  const lateralFactor = 0.40 + 0.60 * Math.min(1, shoreDistM / 150)
  const verticalDecay = 0.26 + 0.74 * Math.pow(Math.max(0, 1 - d / (H + 2)), 0.58)
  const intakeJet =
    0.19 *
    Math.exp(-Math.pow((s - 0.94) / 0.10, 2)) *
    Math.exp(-Math.pow((d - Math.min(H * 0.40, 34)) / 19, 2))
  const velocityMps = Math.max(0.01, (longitudinal * lateralFactor * verticalDecay + intakeJet) * runoffSeason)

  // 垂向流速分量 W（m/s）：库尾冷水潜流微下沉(-)，坝前中上层引水微抬升(+)
  const plungeW = -0.018 * Math.exp(-Math.pow(s / 0.28, 1.8)) * Math.sin((d / H) * Math.PI)
  const withdrawalTarget = Math.min(H * 0.42, 34)
  const damUpwellW =
    0.016 *
    Math.exp(-Math.pow((1 - s) / 0.16, 2)) *
    Math.tanh((d - withdrawalTarget) / 18) *
    (1 - Math.abs(2 * (d / H) - 1) * 0.5)
  const wMps = (plungeW + damUpwellW) * runoffSeason

  return { temperatureC, velocityMps, wMps, thermoclineDepthM }
}

/** 科学分级热力色带（供 2D Canvas 纵剖面与参考色标共享） */
export function sampleThermalRGB(t01: number): [number, number, number] {
  const x = Math.max(0, Math.min(1, t01))
  const stops: [number, number, number, number][] = [
    [0.0, 20, 38, 148],
    [0.18, 18, 88, 224],
    [0.36, 12, 186, 232],
    [0.54, 118, 228, 92],
    [0.72, 252, 204, 34],
    [0.88, 252, 108, 22],
    [1.0, 232, 34, 24],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]
    const b = stops[i + 1]
    if (x <= b[0]) {
      const f = (x - a[0]) / Math.max(1e-5, b[0] - a[0])
      return [
        Math.round(a[1] + (b[1] - a[1]) * f),
        Math.round(a[2] + (b[2] - a[2]) * f),
        Math.round(a[3] + (b[3] - a[3]) * f),
      ]
    }
  }
  return [232, 34, 24]
}

/** 流速场科学色带（供 2D Canvas 纵剖面共享） */
export function sampleVelocityRGB(v01: number): [number, number, number] {
  const x = Math.max(0, Math.min(1, v01))
  const stops: [number, number, number, number][] = [
    [0.0, 14, 38, 118],
    [0.26, 10, 120, 198],
    [0.52, 18, 214, 186],
    [0.78, 250, 210, 48],
    [1.0, 248, 66, 30],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]
    const b = stops[i + 1]
    if (x <= b[0]) {
      const f = (x - a[0]) / Math.max(1e-5, b[0] - a[0])
      return [
        Math.round(a[1] + (b[1] - a[1]) * f),
        Math.round(a[2] + (b[2] - a[2]) * f),
        Math.round(a[3] + (b[3] - a[3]) * f),
      ]
    }
  }
  return [248, 66, 30]
}

function estimateProbeDirection(asset: ReservoirFieldGridAsset | undefined, probe: FieldProbeAnchor): [number, number] {
  if (!asset || asset.thalweg.length < 2) return [0.94, -0.34]
  let bestIdx = 0
  let bestDist = Infinity
  for (let i = 0; i < asset.thalweg.length; i++) {
    const st = asset.thalweg[i]
    const d = (st.x - probe.x) ** 2 + (st.z - probe.z) ** 2
    if (d < bestDist) {
      bestDist = d
      bestIdx = i
    }
  }
  const i0 = Math.max(0, bestIdx - 1)
  const i1 = Math.min(asset.thalweg.length - 1, bestIdx + 1)
  const dx = asset.thalweg[i1].x - asset.thalweg[i0].x
  const dz = asset.thalweg[i1].z - asset.thalweg[i0].z
  const len = Math.hypot(dx, dz) || 1
  return [dx / len, -dz / len]
}

export function buildProbeReading(
  probe: FieldProbeAnchor,
  month: number,
  waterLevelM: number,
  nSamples = 24,
  asset?: ReservoirFieldGridAsset,
  depthSliceM = 0,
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

  const refDepth = Math.min(totalDepthM, Math.max(0, depthSliceM))
  const refSample = evaluateReservoirFieldSample(month, probe.sNorm, probe.shoreDistM, refDepth, totalDepthM)
  const [dirE, dirN] = estimateProbeDirection(asset, probe)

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
    uMps: Number((refSample.velocityMps * dirE).toFixed(3)),
    vMps: Number((refSample.velocityMps * dirN).toFixed(3)),
    wMps: Number(refSample.wMps.toFixed(3)),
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
 * 构建带分级色带 + 抗锯齿等值线 + 真实水下三维地形光影的自定义 GPU 着色器：
 * - 混合 62% 连续平滑色带 + 38% 清晰分级色阶（一眼看出图一的分层色带层次）
 * - 基于 fwidth(vScalar) 绘制细锐半透明白色等温线/等速线（任意缩放不锯齿）
 * - 利用真实三维表面法线提供柔和立体雕刻光影与边缘高光，让水下河谷与库底地形立体凸显
 */
function createFieldScalarMaterial(options: {
  isPlan: boolean
  depthTest?: boolean
  depthWrite?: boolean
}) {
  const uniforms = {
    uVariable: { value: 0.0 }, // 0 = temperature, 1 = velocity
    uIsPlan: { value: options.isPlan ? 1.0 : 0.0 },
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    transparent: false,
    depthTest: options.depthTest ?? true,
    depthWrite: options.depthWrite ?? true,
    vertexShader: /* glsl */ `
      attribute float aScalar;
      attribute float aShadeHint;
      varying float vScalar;
      varying float vShadeHint;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vScalar = aScalar;
        vShadeHint = aShadeHint;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uVariable;
      uniform float uIsPlan;
      varying float vScalar;
      varying float vShadeHint;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      vec3 thermalPalette(float x) {
        x = clamp(x, 0.0, 1.0);
        vec3 c0 = vec3(0.08, 0.15, 0.58);
        vec3 c1 = vec3(0.07, 0.35, 0.88);
        vec3 c2 = vec3(0.04, 0.73, 0.91);
        vec3 c3 = vec3(0.46, 0.89, 0.36);
        vec3 c4 = vec3(0.99, 0.80, 0.13);
        vec3 c5 = vec3(0.99, 0.42, 0.08);
        vec3 c6 = vec3(0.91, 0.13, 0.09);
        if (x < 0.18) return mix(c0, c1, x / 0.18);
        if (x < 0.36) return mix(c1, c2, (x - 0.18) / 0.18);
        if (x < 0.54) return mix(c2, c3, (x - 0.36) / 0.18);
        if (x < 0.72) return mix(c3, c4, (x - 0.54) / 0.18);
        if (x < 0.88) return mix(c4, c5, (x - 0.72) / 0.16);
        return mix(c5, c6, (x - 0.88) / 0.12);
      }

      vec3 velocityPalette(float x) {
        x = clamp(x, 0.0, 1.0);
        vec3 c0 = vec3(0.05, 0.15, 0.46);
        vec3 c1 = vec3(0.04, 0.47, 0.78);
        vec3 c2 = vec3(0.07, 0.84, 0.73);
        vec3 c3 = vec3(0.98, 0.82, 0.19);
        vec3 c4 = vec3(0.97, 0.26, 0.12);
        if (x < 0.26) return mix(c0, c1, x / 0.26);
        if (x < 0.52) return mix(c1, c2, (x - 0.26) / 0.26);
        if (x < 0.78) return mix(c2, c3, (x - 0.52) / 0.26);
        return mix(c3, c4, (x - 0.78) / 0.22);
      }

      vec3 srgbToLinear(vec3 c) {
        return pow(max(c, vec3(0.0)), vec3(2.2));
      }

      void main() {
        float tNorm = uVariable < 0.5
          ? clamp((vScalar - 4.0) / 18.0, 0.0, 1.0)
          : clamp(vScalar / 0.36, 0.0, 1.0);

        // 分级色带效果：顶面更柔和连贯，立面/剖面分层阶梯更分明（匹配参考图一/图三）
        float bandCount = uVariable < 0.5 ? 9.0 : 8.0;
        float tBanded = (floor(tNorm * bandCount) + 0.5) / bandCount;
        float bandBlend = uIsPlan > 0.5 ? 0.22 : (abs(vWorldNormal.y) > 0.75 ? 0.24 : 0.44);
        float tMix = mix(tNorm, tBanded, bandBlend);

        vec3 colSrgb = uVariable < 0.5 ? thermalPalette(tMix) : velocityPalette(tMix);

        // 抗锯齿细等值线（水温每 2.0 °C / 流速每 0.045 m/s）
        float stepVal = uVariable < 0.5 ? 2.0 : 0.045;
        float coord = vScalar / stepVal;
        float fw = max(0.0008, fwidth(coord));
        float distLine = abs(fract(coord + 0.5) - 0.5) / fw;
        float isoAlpha = (1.0 - smoothstep(0.65, 1.55, distLine)) * (uIsPlan > 0.5 ? 0.18 : 0.36);
        colSrgb = mix(colSrgb, vec3(0.95, 0.99, 1.0), isoAlpha);

        // 3D 地形浮雕与法线光影（让水下深槽、库底坡度与立面分层具有清晰体积感）
        vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
        vec3 L1 = normalize(vec3(0.42, 0.80, 0.42));
        vec3 L2 = normalize(vec3(-0.62, 0.35, -0.70));
        float diff1 = max(0.0, dot(N, L1));
        float diff2 = max(0.0, dot(N, L2));
        float fresnel = pow(1.0 - abs(dot(N, normalize(vViewDir))), 2.6);

        float lighting = uIsPlan > 0.5
          ? 1.0
          : (0.76 + 0.24 * diff1 + 0.10 * diff2) * vShadeHint;

        vec3 finalSrgb = colSrgb * lighting + vec3(0.24, 0.62, 0.85) * fresnel * (uIsPlan > 0.5 ? 0.0 : 0.16);
        gl_FragColor = vec4(srgbToLinear(clamp(finalSrgb, 0.0, 1.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  return mat
}

/** 创建精致流线型定向箭头粒子几何体（纤细流尾 + 锐利箭头，沿 +Z 朝向，匹配参考图一/图三） */
function createFlowDartGeometry(): THREE.BufferGeometry {
  const vertices = new Float32Array([
    // Slender tapered tail
    0.0, 0.0, -0.68,
    -0.036, 0.0, 0.22,
    0.036, 0.0, 0.22,
    // Crisp narrow chevron arrowhead
    -0.165, 0.0, 0.06,
    0.0, 0.0, 0.68,
    0.0, 0.0, 0.26,

    0.165, 0.0, 0.06,
    0.0, 0.0, 0.26,
    0.0, 0.0, 0.68,
  ])
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  geo.computeVertexNormals()
  return geo
}

/** 生成 3D 空间悬停探针铭牌贴图（暗海蓝圆角胶囊 + 青色微光边框，如“入库口 / 库心 / 坝前”） */
function createProbeBadgeSprite(text: string, isCustom: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 84
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const padX = 14
    const padY = 10
    const w = canvas.width - padX * 2
    const h = canvas.height - padY * 2
    const r = 14
    ctx.fillStyle = 'rgba(7, 22, 38, 0.90)'
    ctx.strokeStyle = isCustom ? 'rgba(255, 210, 102, 0.92)' : 'rgba(92, 232, 255, 0.85)'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.roundRect(padX, padY, w, h, r)
    ctx.fill()
    ctx.stroke()

    ctx.font = '700 32px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.fillStyle = '#effbff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  })
  const sprite = new THREE.Sprite(mat)
  return sprite
}

/** 从水深网格提取多级光滑等深线（Marching Squares）绘制在暗色库盆投影面上 */
function buildBathymetryContoursPositions(
  nx: number,
  ny: number,
  xMin: number,
  zMin: number,
  dx: number,
  dz: number,
  bedElevM: readonly (number | null)[],
  waterLevelM: number,
  contourY: number,
  levels: readonly number[],
): Float32Array {
  const segs: number[] = []
  const depthAt = (i: number, j: number): number => {
    const b = bedElevM[i * nx + j]
    return b === null ? -1 : waterLevelM - b
  }

  for (const lvl of levels) {
    for (let i = 0; i < ny - 1; i++) {
      for (let j = 0; j < nx - 1; j++) {
        const d0 = depthAt(i, j)
        const d1 = depthAt(i, j + 1)
        const d2 = depthAt(i + 1, j + 1)
        const d3 = depthAt(i + 1, j)
        if (d0 < 0 || d1 < 0 || d2 < 0 || d3 < 0) continue

        const x0 = xMin + j * dx
        const x1 = x0 + dx
        const z0 = zMin + i * dz
        const z1 = z0 + dz

        const pts: [number, number][] = []
        const interp = (da: number, db: number, xa: number, za: number, xb: number, zb: number) => {
          if ((da >= lvl && db < lvl) || (da < lvl && db >= lvl)) {
            const t = (lvl - da) / (db - da)
            pts.push([xa + (xb - xa) * t, za + (zb - za) * t])
          }
        }
        interp(d0, d1, x0, z0, x1, z0)
        interp(d1, d2, x1, z0, x1, z1)
        interp(d2, d3, x1, z1, x0, z1)
        interp(d3, d0, x0, z1, x0, z0)

        if (pts.length === 2) {
          segs.push(pts[0][0], contourY, pts[0][1], pts[1][0], contourY, pts[1][1])
        } else if (pts.length === 4) {
          segs.push(pts[0][0], contourY, pts[0][1], pts[1][0], contourY, pts[1][1])
          segs.push(pts[2][0], contourY, pts[2][1], pts[3][0], contourY, pts[3][1])
        }
      }
    }
  }
  return new Float32Array(segs)
}

/**
 * 构建新一代水库三维物理场可视化引擎：
 * - volume：暗色等高线山体 + 多级等深线发光库盆投影 + 虚线导引柱 + 结合真实水下地形三维雕刻的水体块（分级色带 + 等值线 + 可选纵向剖切 + 切片水深）+ 3D 定向流场箭头粒子
 * - plan：无遮挡平面/深度切片分级专题场 + 密集定向流场箭头粒子（一眼看清流速方向与强弱）
 * - section：保留 3D 深泓线剖面幕（同时前端提供高精 2D 科学纵剖面联动视图）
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
  const spanM = Math.hypot(xMax - xMin, zMax - zMin)
  const visualScale = Math.max(1.0, spanM / 25000)

  const cellIdx = (i: number, j: number) => i * nx + j
  const isValid = (i: number, j: number) => bedElevM[cellIdx(i, j)] !== null

  // 预计算平滑水下地形高程（2 轮轻度内部拉普拉斯滤波，保留主深槽与浅岸坡度，去除 30m DEM 尖刺）
  const smoothBed = new Float32Array(nx * ny)
  const smoothTmp = new Float32Array(nx * ny)
  for (let k = 0; k < nx * ny; k++) {
    smoothBed[k] = bedElevM[k] ?? Number.NaN
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < ny; i++) {
      for (let j = 0; j < nx; j++) {
        const k = cellIdx(i, j)
        const v0 = smoothBed[k]
        if (Number.isNaN(v0)) {
          smoothTmp[k] = Number.NaN
          continue
        }
        let sum = v0 * 2.0
        let w = 2.0
        const nbrs = [
          [i - 1, j],
          [i + 1, j],
          [i, j - 1],
          [i, j + 1],
        ]
        for (const [ni, nj] of nbrs) {
          if (ni >= 0 && ni < ny && nj >= 0 && nj < nx) {
            const nv = smoothBed[cellIdx(ni, nj)]
            if (!Number.isNaN(nv)) {
              sum += nv
              w += 1.0
            }
          }
        }
        smoothTmp[k] = sum / w
      }
    }
    smoothBed.set(smoothTmp)
  }

  // 预计算每个网格点的局部二维水流方向场 (flowDirX, flowDirZ) = 归一化 ∇sNorm（顺河道向下游流动）
  const flowDirX = new Float32Array(nx * ny)
  const flowDirZ = new Float32Array(nx * ny)
  const fallbackDir = (() => {
    if (asset.thalweg.length >= 2) {
      const a = asset.thalweg[0]
      const b = asset.thalweg[asset.thalweg.length - 1]
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
      return [(b.x - a.x) / l, (b.z - a.z) / l] as const
    }
    return [1, 0] as const
  })()

  for (let i = 0; i < ny; i++) {
    for (let j = 0; j < nx; j++) {
      const k = cellIdx(i, j)
      const sc = sNorm[k]
      if (sc === null) continue
      const sL = j > 0 ? sNorm[cellIdx(i, j - 1)] : null
      const sR = j < nx - 1 ? sNorm[cellIdx(i, j + 1)] : null
      const sU = i > 0 ? sNorm[cellIdx(i - 1, j)] : null
      const sD = i < ny - 1 ? sNorm[cellIdx(i + 1, j)] : null

      let gx = 0
      let gz = 0
      if (sL !== null && sR !== null) gx = (sR - sL) / (2 * dx)
      else if (sR !== null) gx = (sR - sc) / dx
      else if (sL !== null) gx = (sc - sL) / dx

      if (sU !== null && sD !== null) gz = (sD - sU) / (2 * dz)
      else if (sD !== null) gz = (sD - sc) / dz
      else if (sU !== null) gz = (sc - sU) / dz

      const gLen = Math.hypot(gx, gz)
      if (gLen > 1e-7) {
        flowDirX[k] = gx / gLen
        flowDirZ[k] = gz / gLen
      } else {
        flowDirX[k] = fallbackDir[0]
        flowDirZ[k] = fallbackDir[1]
      }
    }
  }
  // 对方向场做 3 轮平滑，让流线箭头在弯道与库湾中丝滑转向
  const dirTmpX = new Float32Array(nx * ny)
  const dirTmpZ = new Float32Array(nx * ny)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < ny; i++) {
      for (let j = 0; j < nx; j++) {
        const k = cellIdx(i, j)
        if (sNorm[k] === null) continue
        let sx = flowDirX[k] * 2
        let sz = flowDirZ[k] * 2
        for (let di = -1; di <= 1; di++) {
          for (let dj = -1; dj <= 1; dj++) {
            const ni = i + di
            const nj = j + dj
            if (ni >= 0 && ni < ny && nj >= 0 && nj < nx && sNorm[cellIdx(ni, nj)] !== null) {
              sx += flowDirX[cellIdx(ni, nj)]
              sz += flowDirZ[cellIdx(ni, nj)]
            }
          }
        }
        const l = Math.hypot(sx, sz) || 1
        dirTmpX[k] = sx / l
        dirTmpZ[k] = sz / l
      }
    }
    flowDirX.set(dirTmpX)
    flowDirZ.set(dirTmpZ)
  }

  // 1. 库岸发光投影底框 + 多级水下等深线（参考图一底盆视觉）
  const footprintLineMat = new THREE.LineBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.92,
  })
  const footprintContourMat = new THREE.LineBasicMaterial({
    color: 0x2ec8e6,
    transparent: true,
    opacity: 0.42,
  })
  const footprintFillMat = new THREE.MeshBasicMaterial({
    color: 0x073c56,
    transparent: true,
    opacity: 0.40,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const baseWaterY = asset.normalPoolLevelM - datumZ

  // 构建全库区基础规则网格顶点与三角索引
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

  // 预计算每个网格顶点相对干流深泓线的有符号侧向位置（用于“纵向剖切”精准切开水库一半！）
  const sideSign = new Int8Array(nValid)
  const thPts = asset.thalweg
  for (let v = 0; v < nValid; v++) {
    if (thPts.length < 2) {
      sideSign[v] = 1
      continue
    }
    const vx = baseX[v]
    const vz = baseZ[v]
    let bestI = 0
    let bestD = Infinity
    for (let i = 0; i < thPts.length; i++) {
      const d = (thPts[i].x - vx) ** 2 + (thPts[i].z - vz) ** 2
      if (d < bestD) {
        bestD = d
        bestI = i
      }
    }
    const i0 = Math.max(0, bestI - 1)
    const i1 = Math.min(thPts.length - 1, bestI + 1)
    const tx = thPts[i1].x - thPts[i0].x
    const tz = thPts[i1].z - thPts[i0].z
    const cross = tx * (vz - thPts[bestI].z) - tz * (vx - thPts[bestI].x)
    sideSign[v] = cross >= 0 ? 1 : -1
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
  const bathContoursLines = new THREE.LineSegments(new THREE.BufferGeometry(), footprintContourMat)
  bathContoursLines.name = 'Field_BathymetryContours'
  footprintGroup.add(fpFillMesh, bathContoursLines, dynamicFootprintLines)

  // 2. 构建体积块顶面 + 真实水下地形库底面 + 严格贴合真实水深的闭合侧壁（分级色带 + 等值线着色器）
  const volumeScalarMat = createFieldScalarMaterial({ isPlan: false, depthTest: true, depthWrite: true })
  const planScalarMat = createFieldScalarMaterial({ isPlan: true, depthTest: false, depthWrite: false })

  const topPos = new Float32Array(nValid * 3)
  const topScalar = new Float32Array(nValid)
  const topShade = new Float32Array(nValid).fill(1.0)
  const topGeo = new THREE.BufferGeometry()
  topGeo.setAttribute('position', new THREE.BufferAttribute(topPos, 3))
  topGeo.setAttribute('aScalar', new THREE.BufferAttribute(topScalar, 1))
  topGeo.setAttribute('aShadeHint', new THREE.BufferAttribute(topShade, 1))
  topGeo.setIndex(fpIndices)

  const botPos = new Float32Array(nValid * 3)
  const botScalar = new Float32Array(nValid)
  const botShade = new Float32Array(nValid).fill(0.94)
  const botGeo = new THREE.BufferGeometry()
  botGeo.setAttribute('position', new THREE.BufferAttribute(botPos, 3))
  botGeo.setAttribute('aScalar', new THREE.BufferAttribute(botScalar, 1))
  botGeo.setAttribute('aShadeHint', new THREE.BufferAttribute(botShade, 1))
  botGeo.setIndex([])

  const topMesh = new THREE.Mesh(topGeo, volumeScalarMat)
  topMesh.name = 'Field_VolumeTop'
  const botMesh = new THREE.Mesh(botGeo, volumeScalarMat)
  botMesh.name = 'Field_VolumeBottom'

  const WALL_LAYERS = 18
  const wallMesh = new THREE.Mesh(new THREE.BufferGeometry(), volumeScalarMat)
  wallMesh.name = 'Field_VolumeWall'

  // 虚线垂直导引柱 + 底部发亮锚点圆环（匹配参考图一悬空投影连线）
  const MAX_PILLARS = 18
  const pillarLinesList: THREE.Line[] = []
  const pillarAnchors: THREE.Mesh[] = []
  const pillarMat = new THREE.LineDashedMaterial({
    color: 0x72e8ff,
    transparent: true,
    opacity: 0.56,
    dashSize: 95 * visualScale,
    gapSize: 75 * visualScale,
  })
  const anchorGeo = new THREE.RingGeometry(24 * visualScale, 46 * visualScale, 16)
  anchorGeo.rotateX(-Math.PI / 2)
  const anchorMat = new THREE.MeshBasicMaterial({
    color: 0xaef6ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  })
  for (let p = 0; p < MAX_PILLARS; p++) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 100, 0)])
    const ln = new THREE.Line(g, pillarMat)
    ln.visible = false
    const anc = new THREE.Mesh(anchorGeo, anchorMat)
    anc.visible = false
    volumeGroup.add(ln, anc)
    pillarLinesList.push(ln)
    pillarAnchors.push(anc)
  }

  const topRimLines = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.65 }),
  )

  volumeGroup.add(topMesh, botMesh, wallMesh, topRimLines)

  // 3. 平面深度切片网格（Plan Mode）
  const planPos = new Float32Array(nValid * 3)
  const planScalar = new Float32Array(nValid)
  const planShade = new Float32Array(nValid).fill(1.0)
  const planGeo = new THREE.BufferGeometry()
  planGeo.setAttribute('position', new THREE.BufferAttribute(planPos, 3))
  planGeo.setAttribute('aScalar', new THREE.BufferAttribute(planScalar, 1))
  planGeo.setAttribute('aShadeHint', new THREE.BufferAttribute(planShade, 1))
  planGeo.setIndex(fpIndices)
  const planMesh = new THREE.Mesh(planGeo, planScalarMat)
  planMesh.name = 'Field_PlanSlice'
  planMesh.renderOrder = 6
  planGroup.add(planMesh)

  // 4. 沿程纵剖面 3D 幕（Section Mode 底层辅助，前端同时提供图二式高精 2D 科学纵剖面视图）
  const SEC_LAYERS = 24
  const allBranches: readonly (readonly FieldThalwegStation[])[] = [
    asset.thalweg,
    ...(asset.tributaryThalwegs ?? []).filter((br) => br.length >= 2),
  ]
  const secBedLineMat = new THREE.LineBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.95 })
  const secTopLineMat = new THREE.LineBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.85 })

  const sectionBranches = allBranches.map((stations, bIdx) => {
    const count = stations.length
    const pos = new Float32Array(count * (SEC_LAYERS + 1) * 3)
    const scArr = new Float32Array(count * (SEC_LAYERS + 1))
    const shArr = new Float32Array(count * (SEC_LAYERS + 1)).fill(1.0)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aScalar', new THREE.BufferAttribute(scArr, 1))
    geo.setAttribute('aShadeHint', new THREE.BufferAttribute(shArr, 1))
    const mesh = new THREE.Mesh(geo, volumeScalarMat)
    mesh.name = bIdx === 0 ? 'Field_LongitudinalSection_Main' : `Field_LongitudinalSection_Trib_${bIdx}`

    const bedPos = new Float32Array(count * 3)
    const bedGeo = new THREE.BufferGeometry()
    bedGeo.setAttribute('position', new THREE.BufferAttribute(bedPos, 3))
    const bedLine = new THREE.Line(bedGeo, secBedLineMat)

    const topPosB = new Float32Array(count * 3)
    const topGeoB = new THREE.BufferGeometry()
    topGeoB.setAttribute('position', new THREE.BufferAttribute(topPosB, 3))
    const topLine = new THREE.Line(topGeoB, secTopLineMat)

    const totalLenKm = stations.length >= 2 ? Math.max(0.2, Math.abs(stations[stations.length - 1].distKm - stations[0].distKm)) : 1
    sectionGroup.add(mesh, bedLine, topLine)
    return { stations, pos, scArr, geo, mesh, bedPos, bedGeo, topPos: topPosB, topGeo: topGeoB, totalLenKm }
  })

  // 纵剖面 3D 幕底部虚线垂直导引柱 + 锚点环（将悬空 3D 纵剖面与底盆等深线空间锚定）
  const MAX_SEC_PILLARS = 14
  const secPillarLines: THREE.Line[] = []
  const secPillarAnchors: THREE.Mesh[] = []
  for (let p = 0; p < MAX_SEC_PILLARS; p++) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 100, 0)])
    const ln = new THREE.Line(g, pillarMat)
    ln.visible = false
    const anc = new THREE.Mesh(anchorGeo, anchorMat)
    anc.visible = false
    sectionGroup.add(ln, anc)
    secPillarLines.push(ln)
    secPillarAnchors.push(anc)
  }

  // 5. 高密度 3D 定向流场箭头粒子系统（立体场/平面场用水平面箭头；纵剖面用贴合 3D 垂直剖面幕的立体流向箭头！）
  const PARTICLE_COUNT = 960
  const wetAreaSideM = Math.sqrt(Math.max(1, nValid) * dx * dz)
  const dartGeo = createFlowDartGeometry()
  const dartMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  })
  const flowArrows = new THREE.InstancedMesh(dartGeo, dartMat, PARTICLE_COUNT)
  flowArrows.name = 'Field_FlowArrowParticles'
  flowArrows.frustumCulled = false
  flowArrows.renderOrder = 8
  group.add(flowArrows)

  const SECTION_PARTICLE_COUNT = 960
  const secDartMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
  })
  const sectionFlowArrows = new THREE.InstancedMesh(dartGeo, secDartMat, SECTION_PARTICLE_COUNT)
  sectionFlowArrows.name = 'Field_SectionFlowArrowParticles'
  sectionFlowArrows.frustumCulled = false
  sectionFlowArrows.renderOrder = 9
  sectionGroup.add(sectionFlowArrows)

  interface SectionParticleState {
    slot: number
    branchIdx: number
    tFrac: number
    depthFrac: number
    side: 1 | -1
    age: number
    maxAge: number
  }
  const branchTotalKmSum = sectionBranches.reduce((acc, br) => acc + br.totalLenKm, 0) || 1
  const sectionParticles: SectionParticleState[] = []

  interface FlowParticleState {
    slot: number
    x: number
    z: number
    age: number
    maxAge: number
    depthFrac: number
  }
  const particles: FlowParticleState[] = []
  let activeWetPool: number[] = []
  let activeMainComp = new Uint8Array(nValid)

  // Deterministic pseudo-random helper so particles distribute evenly without clumping
  let rngSeed = 1337
  function rand01() {
    rngSeed = (rngSeed * 16807) % 2147483647
    return (rngSeed - 1) / 2147483646
  }

  function respawnSectionParticle(sp: SectionParticleState, initialAge = false) {
    // 按各干/支流长度比例分层均匀布点，保证主干与支流 3D 剖面幕全深度皆有清晰定向箭头
    const slotFrac = (sp.slot + rand01()) / SECTION_PARTICLE_COUNT
    let targetKm = slotFrac * branchTotalKmSum
    let bIdx = 0
    for (let i = 0; i < sectionBranches.length; i++) {
      if (targetKm <= sectionBranches[i].totalLenKm || i === sectionBranches.length - 1) {
        bIdx = i
        break
      }
      targetKm -= sectionBranches[i].totalLenKm
    }
    sp.branchIdx = bIdx
    sp.tFrac = Math.min(0.985, Math.max(0.015, targetKm / Math.max(0.2, sectionBranches[bIdx].totalLenKm)))
    sp.depthFrac = 0.12 + rand01() * 0.74
    sp.side = sp.slot % 2 === 0 ? 1 : -1
    sp.maxAge = 2.2 + rand01() * 2.2
    sp.age = initialAge ? rand01() * sp.maxAge : 0
  }

  for (let i = 0; i < SECTION_PARTICLE_COUNT; i++) {
    const sp: SectionParticleState = {
      slot: i,
      branchIdx: 0,
      tFrac: 0.5,
      depthFrac: 0.3,
      side: i % 2 === 0 ? 1 : -1,
      age: 0,
      maxAge: 3.2,
    }
    respawnSectionParticle(sp, true)
    sectionParticles.push(sp)
  }

  function respawnParticle(p: FlowParticleState, initialAge = false) {
    if (activeWetPool.length > 0) {
      // 分层均匀采样（按粒子槽位覆盖全库每个区域，防止宽阔库湾空洞或河道堆积）
      const stratum = ((p.slot + rand01()) / PARTICLE_COUNT) * activeWetPool.length
      const poolIdx = Math.min(activeWetPool.length - 1, Math.floor(stratum))
      const vIdx = activeWetPool[poolIdx]
      p.x = curX[vIdx] + (rand01() - 0.5) * dx * 0.85
      p.z = curZ[vIdx] + (rand01() - 0.5) * dz * 0.85
    } else if (nValid > 0) {
      const vIdx = Math.min(nValid - 1, Math.floor(((p.slot + rand01()) / PARTICLE_COUNT) * nValid))
      p.x = baseX[vIdx]
      p.z = baseZ[vIdx]
    }
    p.maxAge = 2.0 + rand01() * 2.2
    p.age = initialAge ? rand01() * p.maxAge : 0
    p.depthFrac = 0.08 + rand01() * 0.72
  }

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p: FlowParticleState = { slot: i, x: 0, z: 0, age: 0, maxAge: 3, depthFrac: 0.2 }
    respawnParticle(p, true)
    particles.push(p)
  }

  // 6. 探针 3D 标柱、高亮光球与空间胶囊铭牌（入库口 / 库心 / 坝前）
  const probeMarkers = new Map<string, { stem: THREE.Line; head: THREE.Mesh; ring: THREE.Mesh; label: THREE.Sprite }>()
  const headGeo = new THREE.SphereGeometry(56 * visualScale, 16, 12)
  const ringGeo = new THREE.RingGeometry(92 * visualScale, 138 * visualScale, 24)
  ringGeo.rotateX(-Math.PI / 2)

  function shortProbeBadgeText(probe: FieldProbeAnchor, idx: number, total: number): string {
    if (probe.id === 'probe-custom') return '取样点'
    if (idx === 0) return '入库口'
    if (idx === total - 1 && total >= 2) return '坝前'
    return '库心'
  }

  function ensureProbeVisual(id: string, badgeText: string, isCustom = false) {
    let existing = probeMarkers.get(id)
    if (existing) return existing
    const stemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 200, 0),
    ])
    const stem = new THREE.Line(
      stemGeo,
      new THREE.LineBasicMaterial({ color: isCustom ? 0xffd166 : 0x56f4ff, transparent: true, opacity: 0.92 }),
    )
    const head = new THREE.Mesh(
      headGeo,
      new THREE.MeshBasicMaterial({ color: isCustom ? 0xffd166 : 0x56f4ff }),
    )
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: isCustom ? 0xffd166 : 0x56f4ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      }),
    )
    const label = createProbeBadgeSprite(badgeText, isCustom)
    probeGroup.add(stem, head, ring, label)
    existing = { stem, head, ring, label }
    probeMarkers.set(id, existing)
    return existing
  }

  asset.probes.forEach((p, idx) => ensureProbeVisual(p.id, shortProbeBadgeText(p, idx, asset.probes.length), false))

  // 动态提取主连通有水子网（支持纵向剖切 + 3 轮光滑岸线）
  const curX = new Float32Array(nValid)
  const curZ = new Float32Array(nValid)
  const tmpNextX = new Float32Array(nValid)
  const tmpNextZ = new Float32Array(nValid)
  const cellAlive = new Uint8Array(nValid)

  function extractActiveWetSubmesh(waterLevelM: number, minDepthM: number, cutLongitudinal: boolean) {
    for (let v = 0; v < nValid; v++) {
      const k = validGridIndices[v]
      const bed = smoothBed[k]
      const wet = !Number.isNaN(bed) && waterLevelM - bed >= minDepthM
      const sideOk = !cutLongitudinal || sideSign[v] >= 0
      cellAlive[v] = wet && sideOk ? 1 : 0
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

    const activeTris: number[] = []
    const inMainComp = new Uint8Array(nValid)
    if (rawTris.length > 0) {
      const parent = new Int32Array(nValid)
      const compSize = new Int32Array(nValid)
      for (let v = 0; v < nValid; v++) parent[v] = v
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

  let currentConfig: ReservoirFieldConfig = { ...DEFAULT_FIELD_CONFIG }
  let customProbe: FieldProbeAnchor | null = null
  let lastTickSec = 0

  function getActiveProbeAnchor(): FieldProbeAnchor | null {
    if (customProbe && currentConfig.activeProbeId === customProbe.id) return customProbe
    const found = asset.probes.find((p) => p.id === currentConfig.activeProbeId)
    return found ?? asset.probes[Math.min(1, asset.probes.length - 1)] ?? null
  }

  function pickScalarVal(variable: ReservoirFieldVariable, sample: { temperatureC: number; velocityMps: number }) {
    return variable === 'temperature' ? sample.temperatureC : sample.velocityMps
  }

  function rebuildGeometriesAndColors() {
    const cfg = currentConfig
    const isOff = cfg.mode === 'off'
    group.visible = !isOff
    if (isOff) return

    const showParticles = cfg.showFlowParticles ?? true
    const cutLong = cfg.mode === 'volume' && Boolean(cfg.longitudinalCut)

    volumeScalarMat.uniforms.uVariable.value = cfg.variable === 'temperature' ? 0.0 : 1.0
    planScalarMat.uniforms.uVariable.value = cfg.variable === 'temperature' ? 0.0 : 1.0

    volumeGroup.visible = cfg.mode === 'volume'
    planGroup.visible = cfg.mode === 'plan'
    sectionGroup.visible = cfg.mode === 'section'
    footprintGroup.visible = true
    flowArrows.visible = showParticles && (cfg.mode === 'volume' || cfg.mode === 'plan')
    sectionFlowArrows.visible = showParticles && cfg.mode === 'section'
    dartMat.depthTest = cfg.mode !== 'plan'
    dartMat.needsUpdate = true

    const waterY = cfg.waterLevelM - datumZ
    const sliceD = cfg.mode === 'section' ? 0 : Math.max(0, cfg.depthSliceM)
    const lift = cfg.mode === 'volume' ? cfg.liftM : 0
    const zExag = cfg.mode === 'plan' ? 1 : cfg.zExaggeration

    // 1) 完整未剖切的底盆投影边界与多级水下等深线（立体场与 3D 纵剖面均保留完整底盆轮廓与等深线参照！）
    const fullWet = extractActiveWetSubmesh(cfg.waterLevelM, 0.45, false)
    const isPlan = cfg.mode === 'plan'
    footprintLineMat.depthTest = !isPlan
    footprintLineMat.needsUpdate = true
    dynamicFootprintLines.renderOrder = isPlan ? 7 : 2
    fpFillMesh.visible = cfg.mode === 'volume' || cfg.mode === 'section'
    bathContoursLines.visible = cfg.mode === 'volume' || cfg.mode === 'section'

    const fpOutlineY = isPlan ? waterY + 34 - sliceD * 0.25 : waterY + 3.0
    for (let v = 0; v < nValid; v++) {
      fpPos[v * 3] = curX[v]
      fpPos[v * 3 + 1] = waterY + 1.0
      fpPos[v * 3 + 2] = curZ[v]
    }
    fpMeshGeo.setIndex(fullWet.activeTris)
    fpMeshGeo.attributes.position.needsUpdate = true

    const fpLinePos = new Float32Array(fullWet.activeEdges.length * 6)
    for (let e = 0; e < fullWet.activeEdges.length; e++) {
      const [va, vb] = fullWet.activeEdges[e]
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

    // 在底盆内提取 4 级水下等深线（18%, 38%, 58%, 78% 最大水深）
    if (cfg.mode === 'volume' || cfg.mode === 'section') {
      const maxD = Math.max(8, cfg.waterLevelM - asset.minBedLevelM)
      const contourPos = buildBathymetryContoursPositions(
        nx,
        ny,
        xMin,
        zMin,
        dx,
        dz,
        bedElevM,
        cfg.waterLevelM,
        waterY + 2.2,
        [maxD * 0.18, maxD * 0.38, maxD * 0.58, maxD * 0.78],
      )
      const oldCGeo = bathContoursLines.geometry
      const newCGeo = new THREE.BufferGeometry()
      newCGeo.setAttribute('position', new THREE.BufferAttribute(contourPos, 3))
      bathContoursLines.geometry = newCGeo
      oldCGeo.dispose()
    }

    // 2) 当前激活显示子网（考虑切片深度 + 纵向剖切）
    const minDepthForActive = Math.max(0.45, sliceD + 0.45)
    const { activeTris, activeEdges, inMainComp } =
      sliceD > 0.05 || cutLong ? extractActiveWetSubmesh(cfg.waterLevelM, minDepthForActive, cutLong) : fullWet

    // 更新粒子出生池（仅在当前主连通有水区内生成；同时重布越界粒子，彻底消除剖切残留浮空粒子）
    activeMainComp = inMainComp
    activeWetPool = []
    for (let v = 0; v < nValid; v++) {
      if (inMainComp[v] === 1) activeWetPool.push(v)
    }
    if (activeWetPool.length > 0) {
      for (const p of particles) {
        const pj = Math.round((p.x - xMin) / dx)
        const pi = Math.round((p.z - zMin) / dz)
        const pk = pi >= 0 && pi < ny && pj >= 0 && pj < nx ? cellIdx(pi, pj) : -1
        const pv = pk >= 0 ? gridToFp[pk] : -1
        if (pv < 0 || activeMainComp[pv] !== 1) {
          respawnParticle(p, true)
        }
      }
    }

    // A) 立体场（Volume Mode）：结合真实水下地形三维雕刻（顶面可随切片剥离 + 真实雕刻水下库底 + 严格贴合真实水深的垂向分层侧壁）
    if (cfg.mode === 'volume') {
      const topY = waterY + lift - sliceD * zExag
      const maxBedD = Math.max(12, cfg.waterLevelM - asset.minBedLevelM)

      for (let v = 0; v < nValid; v++) {
        const k = validGridIndices[v]
        const bed = Number.isNaN(smoothBed[k]) ? cfg.waterLevelM - 1 : smoothBed[k]
        const s = sNorm[k] ?? 0.5
        const sd = shoreDistM[k] ?? 60
        const fullDepth = Math.max(0.6, cfg.waterLevelM - bed)
        const remainDepth = Math.max(0.5, fullDepth - sliceD)

        // 顶面（在切片深度 sliceD 处采样真实温度/流速）
        topPos[v * 3] = curX[v]
        topPos[v * 3 + 1] = topY
        topPos[v * 3 + 2] = curZ[v]
        const sTop = evaluateReservoirFieldSample(cfg.month, s, sd, sliceD, fullDepth)
        topScalar[v] = pickScalarVal(cfg.variable, sTop)
        topShade[v] = 1.02

        // 真实水下库底面（严格按 smoothBed 真实水深 × zExag 雕刻深槽、浅湾与库尾缓坡！）
        botPos[v * 3] = curX[v]
        botPos[v * 3 + 1] = topY - remainDepth * zExag
        botPos[v * 3 + 2] = curZ[v]
        const sBot = evaluateReservoirFieldSample(cfg.month, s, sd, fullDepth, fullDepth)
        botScalar[v] = pickScalarVal(cfg.variable, sBot)
        // 轻微加深深槽底部立体阴影层次
        botShade[v] = 0.84 + 0.14 * (1.0 - Math.min(1.0, fullDepth / maxBedD))
      }

      const botTris = new Array<number>(activeTris.length)
      for (let t = 0; t < activeTris.length; t += 3) {
        botTris[t] = activeTris[t]
        botTris[t + 1] = activeTris[t + 2]
        botTris[t + 2] = activeTris[t + 1]
      }

      topGeo.setIndex(activeTris)
      topGeo.attributes.position.needsUpdate = true
      topGeo.attributes.aScalar.needsUpdate = true
      topGeo.attributes.aShadeHint.needsUpdate = true
      topGeo.computeVertexNormals()
      topGeo.computeBoundingSphere()

      botGeo.setIndex(botTris)
      botGeo.attributes.position.needsUpdate = true
      botGeo.attributes.aScalar.needsUpdate = true
      botGeo.attributes.aShadeHint.needsUpdate = true
      botGeo.computeVertexNormals()
      botGeo.computeBoundingSphere()

      // 严格水密闭合侧壁：从顶面 topY 精准连到每一点真实水下库底 botY（零假平底直筒，纵向剖切时直接剖出深泓彩虹分层剖面！）
      const nEdges = activeEdges.length
      const wallPos = new Float32Array(nEdges * 2 * (WALL_LAYERS + 1) * 3)
      const wallScalar = new Float32Array(nEdges * 2 * (WALL_LAYERS + 1))
      const wallShade = new Float32Array(nEdges * 2 * (WALL_LAYERS + 1))
      const wallIndices: number[] = []
      const topRimPos = new Float32Array(nEdges * 6)

      for (let e = 0; e < nEdges; e++) {
        const [va, vb] = activeEdges[e]
        const ka = validGridIndices[va]
        const kb = validGridIndices[vb]
        const xa = curX[va]
        const za = curZ[va]
        const xb = curX[vb]
        const zb = curZ[vb]

        const bedA = Number.isNaN(smoothBed[ka]) ? cfg.waterLevelM - 1 : smoothBed[ka]
        const bedB = Number.isNaN(smoothBed[kb]) ? cfg.waterLevelM - 1 : smoothBed[kb]
        const sA = sNorm[ka] ?? 0.5
        const sB = sNorm[kb] ?? 0.5
        const sdA = shoreDistM[ka] ?? 35
        const sdB = shoreDistM[kb] ?? 35

        const fullDepthA = Math.max(0.6, cfg.waterLevelM - bedA)
        const fullDepthB = Math.max(0.6, cfg.waterLevelM - bedB)
        const remainA = Math.max(0.5, fullDepthA - sliceD)
        const remainB = Math.max(0.5, fullDepthB - sliceD)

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
          const dBelowSliceA = frac * remainA
          const dBelowSliceB = frac * remainB
          const vA = base + l * 2
          const vB = vA + 1

          wallPos[vA * 3] = xa
          wallPos[vA * 3 + 1] = topY - dBelowSliceA * zExag
          wallPos[vA * 3 + 2] = za
          wallPos[vB * 3] = xb
          wallPos[vB * 3 + 1] = topY - dBelowSliceB * zExag
          wallPos[vB * 3 + 2] = zb

          const rA = evaluateReservoirFieldSample(cfg.month, sA, sdA, sliceD + dBelowSliceA, fullDepthA)
          const rB = evaluateReservoirFieldSample(cfg.month, sB, sdB, sliceD + dBelowSliceB, fullDepthB)
          wallScalar[vA] = pickScalarVal(cfg.variable, rA)
          wallScalar[vB] = pickScalarVal(cfg.variable, rB)
          const sh = 0.88 + 0.14 * (1 - frac)
          wallShade[vA] = sh
          wallShade[vB] = sh
        }
      }

      const oldWallGeo = wallMesh.geometry
      const newWallGeo = new THREE.BufferGeometry()
      newWallGeo.setAttribute('position', new THREE.BufferAttribute(wallPos, 3))
      newWallGeo.setAttribute('aScalar', new THREE.BufferAttribute(wallScalar, 1))
      newWallGeo.setAttribute('aShadeHint', new THREE.BufferAttribute(wallShade, 1))
      newWallGeo.setIndex(wallIndices)
      newWallGeo.computeVertexNormals()
      wallMesh.geometry = newWallGeo
      oldWallGeo.dispose()

      const oldRimGeo = topRimLines.geometry
      const newRimGeo = new THREE.BufferGeometry()
      newRimGeo.setAttribute('position', new THREE.BufferAttribute(topRimPos, 3))
      topRimLines.geometry = newRimGeo
      oldRimGeo.dispose()

      // 沿外轮廓均匀布设虚线垂直导引柱 + 底部亮锚点（当悬浮高度 > 60 m 时显示）
      const showPillars = lift > 60 && activeEdges.length > 0
      const stepE = Math.max(1, Math.floor(activeEdges.length / MAX_PILLARS))
      let pCount = 0
      for (let e = 0; e < activeEdges.length && pCount < MAX_PILLARS; e += stepE) {
        const va = activeEdges[e][0]
        const ka = validGridIndices[va]
        const bedA = Number.isNaN(smoothBed[ka]) ? cfg.waterLevelM - 2 : smoothBed[ka]
        const remainA = Math.max(0.5, cfg.waterLevelM - bedA - sliceD)
        const botY = topY - remainA * zExag
        const ln = pillarLinesList[pCount]
        const anc = pillarAnchors[pCount]
        if (showPillars && botY > waterY + 25) {
          const posAttr = ln.geometry.attributes.position as THREE.BufferAttribute
          posAttr.setXYZ(0, curX[va], waterY + 3, curZ[va])
          posAttr.setXYZ(1, curX[va], botY, curZ[va])
          posAttr.needsUpdate = true
          ln.computeLineDistances()
          ln.visible = true
          anc.position.set(curX[va], waterY + 4, curZ[va])
          anc.visible = true
        } else {
          ln.visible = false
          anc.visible = false
        }
        pCount++
      }
      for (let p = pCount; p < MAX_PILLARS; p++) {
        pillarLinesList[p].visible = false
        pillarAnchors[p].visible = false
      }
    }

    // B) 平面深度切片（Plan Mode）
    if (cfg.mode === 'plan') {
      const sliceY = waterY + 32 - sliceD * 0.25
      for (let v = 0; v < nValid; v++) {
        const k = validGridIndices[v]
        const bed = Number.isNaN(smoothBed[k]) ? cfg.waterLevelM - 1 : smoothBed[k]
        const depth = Math.max(0.5, cfg.waterLevelM - bed)
        planPos[v * 3] = curX[v]
        planPos[v * 3 + 1] = sliceY
        planPos[v * 3 + 2] = curZ[v]
        const s = sNorm[k] ?? 0.5
        const sd = shoreDistM[k] ?? 60
        const res = evaluateReservoirFieldSample(cfg.month, s, sd, sliceD, depth)
        planScalar[v] = pickScalarVal(cfg.variable, res)
      }
      planGeo.setIndex(activeTris)
      planGeo.attributes.position.needsUpdate = true
      planGeo.attributes.aScalar.needsUpdate = true
      planGeo.computeVertexNormals()
      planGeo.computeBoundingSphere()
    }

    // C) 沿程纵剖面 3D 幕（Section Mode）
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
            const vIdx = sIdx * (SEC_LAYERS + 1) + l
            br.pos[vIdx * 3] = st.x
            br.pos[vIdx * 3 + 1] = topY - d * zExag
            br.pos[vIdx * 3 + 2] = st.z
            const res = evaluateReservoirFieldSample(cfg.month, st.sNorm, st.halfWidthM, d, depth)
            br.scArr[vIdx] = pickScalarVal(cfg.variable, res)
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
        br.geo.attributes.aScalar.needsUpdate = true
        br.geo.computeVertexNormals()
        br.geo.computeBoundingSphere()
        const wetLineCount = firstWet >= 0 && lastWet >= firstWet ? lastWet - firstWet + 1 : 0
        br.bedGeo.setDrawRange(Math.max(0, firstWet), wetLineCount)
        br.topGeo.setDrawRange(Math.max(0, firstWet), wetLineCount)
        br.bedGeo.attributes.position.needsUpdate = true
        br.topGeo.attributes.position.needsUpdate = true
      }

      // 沿干流 3D 纵剖面幕均匀布设虚线导引柱与底盆锚点环
      const mainSts = sectionBranches[0]?.stations ?? []
      let spIdx = 0
      if (mainSts.length >= 2) {
        const stepS = Math.max(1, Math.floor((mainSts.length - 1) / (MAX_SEC_PILLARS - 1)))
        for (let sIdx = 0; sIdx < mainSts.length && spIdx < MAX_SEC_PILLARS; sIdx += stepS) {
          const st = mainSts[sIdx]
          const d = cfg.waterLevelM - st.bedElevM
          const ln = secPillarLines[spIdx]
          const anc = secPillarAnchors[spIdx]
          const botY = topY - Math.max(0.5, d) * zExag
          if (d >= 0.5 && botY > waterY + 25) {
            const posAttr = ln.geometry.attributes.position as THREE.BufferAttribute
            posAttr.setXYZ(0, st.x, waterY + 3, st.z)
            posAttr.setXYZ(1, st.x, botY, st.z)
            posAttr.needsUpdate = true
            ln.computeLineDistances()
            ln.visible = true
            anc.position.set(st.x, waterY + 4, st.z)
            anc.visible = true
          } else {
            ln.visible = false
            anc.visible = false
          }
          spIdx++
        }
      }
      for (let p = spIdx; p < MAX_SEC_PILLARS; p++) {
        secPillarLines[p].visible = false
        secPillarAnchors[p].visible = false
      }
    }

    // D) 更新 3D 探针标柱与空间铭牌（立体场 / 平面场 / 3D 纵剖面全模式显示）
    const allProbes: FieldProbeAnchor[] = customProbe ? [...asset.probes, customProbe] : [...asset.probes]
    const activeId = getActiveProbeAnchor()?.id ?? null
    const baseProbeY =
      cfg.mode === 'volume'
        ? waterY + lift - sliceD * zExag
        : cfg.mode === 'section'
          ? secTopY
          : waterY + 42

    for (const [pid, vis] of probeMarkers.entries()) {
      const p = allProbes.find((item) => item.id === pid)
      if (!p || cfg.waterLevelM - p.bedElevM < 0.5) {
        vis.stem.visible = vis.head.visible = vis.ring.visible = vis.label.visible = false
        continue
      }
      const isSelected = pid === activeId
      vis.stem.visible = vis.head.visible = vis.ring.visible = vis.label.visible = true
      vis.stem.renderOrder = vis.head.renderOrder = vis.ring.renderOrder = isPlan ? 9 : 5
      vis.label.renderOrder = 12
      ;(vis.stem.material as THREE.LineBasicMaterial).depthTest = !isPlan
      ;(vis.head.material as THREE.MeshBasicMaterial).depthTest = !isPlan
      ;(vis.ring.material as THREE.MeshBasicMaterial).depthTest = !isPlan
      ;(vis.label.material as THREE.SpriteMaterial).depthTest = false
      const stemH = (isSelected ? 420 : 280) * visualScale
      const stemAttr = vis.stem.geometry.attributes.position as THREE.BufferAttribute
      stemAttr.setXYZ(0, p.x, baseProbeY, p.z)
      stemAttr.setXYZ(1, p.x, baseProbeY + stemH, p.z)
      stemAttr.needsUpdate = true
      vis.head.position.set(p.x, baseProbeY + stemH, p.z)
      vis.head.scale.setScalar(isSelected ? 1.25 : 0.85)
      vis.ring.position.set(p.x, baseProbeY + 8, p.z)
      vis.ring.scale.setScalar(isSelected ? 1.38 : 0.82)
      const badgeW = (isSelected ? 1480 : 1220) * Math.max(0.55, spanM / 34000)
      const badgeH = badgeW * (84 / 256)
      vis.label.position.set(p.x, baseProbeY + stemH + badgeH * 0.72, p.z)
      vis.label.scale.set(badgeW, badgeH, 1)
    }

    // 刷新一帧箭头粒子布局，确保静态首帧即清晰可见流向箭头！
    updateFlowArrows(0.016)
    updateSectionFlowArrows(0.016)
  }

  const dummyObj = new THREE.Object3D()
  const hiddenMat = new THREE.Matrix4().makeScale(0, 0, 0)
  const tmpColor = new THREE.Color()
  const secBasisMat = new THREE.Matrix4()
  const secDirVec = new THREE.Vector3()
  const secNormVec = new THREE.Vector3()
  const secWingVec = new THREE.Vector3()

  function updateSectionFlowArrows(dtSec: number) {
    if (!group.visible || !sectionFlowArrows.visible || sectionBranches.length === 0) return
    const cfg = currentConfig
    const waterY = cfg.waterLevelM - datumZ
    const zExag = cfg.zExaggeration
    const maxSecDepthM = Math.max(30, cfg.waterLevelM - asset.minBedLevelM)
    const secTopY = waterY + Math.max(950, maxSecDepthM * zExag + 260)
    const curtainHeightWorld = Math.max(200, maxSecDepthM * zExag)
    const sideOffsetMag = Math.max(14, spanM * 0.00105)
    const baseArrowLen = Math.min(
      spanM * 0.0105,
      Math.max(dx * 2.1, wetAreaSideM * 0.024),
      curtainHeightWorld * 0.16,
    )

    for (let i = 0; i < SECTION_PARTICLE_COUNT; i++) {
      const sp = sectionParticles[i]
      sp.age += dtSec
      const br = sectionBranches[sp.branchIdx]
      const sts = br?.stations
      if (!sts || sts.length < 2 || sp.age >= sp.maxAge || sp.tFrac > 0.992 || sp.tFrac < 0.005) {
        respawnSectionParticle(sp, false)
        sectionFlowArrows.setMatrixAt(i, hiddenMat)
        continue
      }

      const fIdx = sp.tFrac * (sts.length - 1)
      const i0 = Math.max(0, Math.min(sts.length - 2, Math.floor(fIdx)))
      const i1 = i0 + 1
      const alpha = fIdx - i0
      const st0 = sts[i0]
      const st1 = sts[i1]

      const px = st0.x + (st1.x - st0.x) * alpha
      const pz = st0.z + (st1.z - st0.z) * alpha
      const bed = st0.bedElevM + (st1.bedElevM - st0.bedElevM) * alpha
      const sVal = st0.sNorm + (st1.sNorm - st0.sNorm) * alpha
      const halfW = st0.halfWidthM + (st1.halfWidthM - st0.halfWidthM) * alpha
      const depth = cfg.waterLevelM - bed

      if (depth < 1.2) {
        respawnSectionParticle(sp, false)
        sectionFlowArrows.setMatrixAt(i, hiddenMat)
        continue
      }

      // 取平滑局部切向量（保证方向恒由入库口 sNorm=0 指向坝前 sNorm=1）
      const prevI = Math.max(0, i0 - 1)
      const nextI = Math.min(sts.length - 1, i1 + 1)
      let tx = sts[nextI].x - sts[prevI].x
      let tz = sts[nextI].z - sts[prevI].z
      const tLen = Math.hypot(tx, tz) || 1
      const sDir = sts[nextI].sNorm >= sts[prevI].sNorm ? 1 : -1
      tx = (tx / tLen) * sDir
      tz = (tz / tLen) * sDir

      const dCur = sp.depthFrac * depth
      const res = evaluateReservoirFieldSample(cfg.month, sVal, halfW, dCur, depth)

      // 沿 3D 剖面幕推进水平与垂向位置
      const speedFracPerSec = (res.velocityMps * 0.20) / Math.max(0.25, br.totalLenKm / Math.max(1, sectionBranches[0].totalLenKm))
      sp.tFrac += speedFracPerSec * dtSec * sDir
      sp.depthFrac = Math.max(0.10, Math.min(0.88, sp.depthFrac - (res.wMps / Math.max(10, depth)) * dtSec * 2.0))

      const lifeFrac = sp.age / sp.maxAge
      const env = Math.sin(lifeFrac * Math.PI)
      const localCurtainH = depth * zExag
      const velFactor = 0.62 + Math.min(1.15, res.velocityMps * 3.2)
      const arrowLen = Math.min(baseArrowLen * velFactor, localCurtainH * 0.34) * (0.50 + 0.50 * env)
      const arrowW = arrowLen * 0.44

      // 贴合垂直 3D 剖面幕坐标系：+Z 沿三维流向 (tx*u, wVis, tz*u)，+Y 沿剖面法向，+X 沿幕内翼展方向
      const uVis = Math.max(0.06, res.velocityMps)
      const wVis = res.wMps * Math.min(10, Math.max(3, zExag * 0.35))
      secDirVec.set(tx * uVis, wVis, tz * uVis).normalize()
      secNormVec.set(-tz * sp.side, 0, tx * sp.side).normalize()
      secWingVec.crossVectors(secNormVec, secDirVec).normalize()

      const py = secTopY - dCur * zExag
      const offX = -tz * sp.side * sideOffsetMag
      const offZ = tx * sp.side * sideOffsetMag

      secBasisMat.makeBasis(
        secWingVec.multiplyScalar(arrowW),
        secNormVec,
        secDirVec.multiplyScalar(arrowLen),
      )
      secBasisMat.setPosition(px + offX, py, pz + offZ)
      sectionFlowArrows.setMatrixAt(i, secBasisMat)

      const bright = 0.78 + 0.22 * Math.min(1, res.velocityMps * 3.2)
      tmpColor.setRGB(bright * 0.96, bright * 0.99, 1.0, THREE.SRGBColorSpace)
      sectionFlowArrows.setColorAt(i, tmpColor)
    }

    sectionFlowArrows.instanceMatrix.needsUpdate = true
    if (sectionFlowArrows.instanceColor) sectionFlowArrows.instanceColor.needsUpdate = true
  }

  function updateFlowArrows(dtSec: number) {
    if (!group.visible || !flowArrows.visible || activeWetPool.length === 0) return
    const cfg = currentConfig
    const waterY = cfg.waterLevelM - datumZ
    const sliceD = Math.max(0, cfg.depthSliceM)
    const zExag = cfg.mode === 'plan' ? 1 : cfg.zExaggeration
    const topY = cfg.mode === 'volume' ? waterY + cfg.liftM - sliceD * zExag + 14 * visualScale : waterY + 46 - sliceD * 0.25
    const cutLong = cfg.mode === 'volume' && Boolean(cfg.longitudinalCut)

    // 按水面等效宽度自适应箭头尺寸与推进速度：宽库（龙羊峡）与窄峡（玛尔挡）均纤细精致不遮挡色带
    const worldSpeedScale = Math.max(220, wetAreaSideM * 0.055)
    const baseArrowLen = Math.min(spanM * 0.0105, Math.max(dx * 2.1, wetAreaSideM * 0.024))
    const baseArrowWidth = baseArrowLen * 0.44

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i]
      p.age += dtSec
      const j = Math.round((p.x - xMin) / dx)
      const ii = Math.round((p.z - zMin) / dz)

      let validHere = false
      let vx = fallbackDir[0]
      let vz = fallbackDir[1]
      let vel = 0.12

      if (ii >= 0 && ii < ny && j >= 0 && j < nx) {
        const k = cellIdx(ii, j)
        const vIdx = gridToFp[k]
        const bed = smoothBed[k]
        if (
          vIdx >= 0 &&
          activeMainComp[vIdx] === 1 &&
          !Number.isNaN(bed) &&
          cfg.waterLevelM - bed >= sliceD + 0.5 &&
          (!cutLong || sideSign[vIdx] >= 0)
        ) {
          validHere = true
          vx = flowDirX[k]
          vz = flowDirZ[k]
          const s = sNorm[k] ?? 0.5
          const sd = shoreDistM[k] ?? 60
          const depth = Math.max(0.6, cfg.waterLevelM - bed)
          vel = evaluateReservoirFieldSample(cfg.month, s, sd, sliceD, depth).velocityMps
        }
      }

      if (!validHere || p.age >= p.maxAge) {
        respawnParticle(p, false)
        flowArrows.setMatrixAt(i, hiddenMat)
        continue
      }

      // 沿真实局部流向推进位置
      const stepDist = vel * worldSpeedScale * dtSec
      p.x += vx * stepDist
      p.z += vz * stepDist

      // 生命周期柔和缩放（出生/消逝无闪烁跳变），长度与局部流速正相关
      const lifeFrac = p.age / p.maxAge
      const env = Math.sin(lifeFrac * Math.PI)
      const velFactor = 0.62 + Math.min(1.25, vel * 3.4)
      const arrowLen = baseArrowLen * velFactor * (0.48 + 0.52 * env)
      const arrowW = baseArrowWidth * (0.58 + 0.42 * env)

      dummyObj.position.set(p.x, topY, p.z)
      dummyObj.rotation.set(0, Math.atan2(vx, vz), 0)
      dummyObj.scale.set(arrowW, 1, arrowLen)
      dummyObj.updateMatrix()
      flowArrows.setMatrixAt(i, dummyObj.matrix)

      // 流速快处更亮纯白，缓流处淡冰青，在红/橙/青/蓝背景上均清晰锐利
      const bright = 0.76 + 0.24 * Math.min(1, vel * 3.2)
      tmpColor.setRGB(bright * 0.96, bright * 0.99, 1.0, THREE.SRGBColorSpace)
      flowArrows.setColorAt(i, tmpColor)
    }

    flowArrows.instanceMatrix.needsUpdate = true
    if (flowArrows.instanceColor) flowArrows.instanceColor.needsUpdate = true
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
    return anchor
      ? buildProbeReading(anchor, currentConfig.month, currentConfig.waterLevelM, 24, asset, currentConfig.depthSliceM)
      : null
  }

  function pickAtPoint(worldPoint: THREE.Vector3): FieldProbeReading | null {
    const sampled = sampleGridAtXZ(worldPoint.x, worldPoint.z)
    if (!sampled) return null
    customProbe = sampled
    ensureProbeVisual(sampled.id, '取样点', true)
    currentConfig = { ...currentConfig, activeProbeId: sampled.id }
    rebuildGeometriesAndColors()
    return buildProbeReading(sampled, currentConfig.month, currentConfig.waterLevelM, 24, asset, currentConfig.depthSliceM)
  }

  function selectProbe(probeId: string): FieldProbeReading | null {
    currentConfig = { ...currentConfig, activeProbeId: probeId }
    rebuildGeometriesAndColors()
    const anchor = getActiveProbeAnchor()
    return anchor
      ? buildProbeReading(anchor, currentConfig.month, currentConfig.waterLevelM, 24, asset, currentConfig.depthSliceM)
      : null
  }

  function tick(elapsedSec: number) {
    if (!group.visible || (!flowArrows.visible && !sectionFlowArrows.visible)) {
      lastTickSec = elapsedSec
      return
    }
    const dt = lastTickSec > 0 ? Math.min(0.06, Math.max(0.005, elapsedSec - lastTickSec)) : 0.016
    lastTickSec = elapsedSec
    if (flowArrows.visible) updateFlowArrows(dt)
    if (sectionFlowArrows.visible) updateSectionFlowArrows(dt)
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) m.dispose()
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose()
        obj.material.dispose()
      }
    })
    dartGeo.dispose()
    anchorGeo.dispose()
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
