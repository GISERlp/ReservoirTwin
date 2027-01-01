import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { resolveAssetHref, resolveAssetUrl } from '@/config/assetBase'
import { getRealSceneDescriptor } from '@/data/realSceneRegistry'
import { createDracoGltfLoader } from './gltfLoader'
import { mountDamPartPicking, type DamPartAnchor } from './damPartPicking'
import { mountDamWeather, type DamWeather } from './virtualDamWeather'
import { configureReflections } from './reflectiveWater'
import {
  createReservoirField3D,
  DEFAULT_FIELD_CONFIG,
  type FieldProbeReading,
  type ReservoirField3DController,
  type ReservoirFieldConfig,
  type ReservoirFieldGridAsset,
} from './reservoirField3D'
import {
  createWatershedChain3D,
  type WatershedChain3DController,
  type WatershedChainGeoJson,
  type WatershedChainLiveValues,
} from './watershedChain3D'
import type { DamCamera, ReservoirWaterMode } from './virtualDam'
import type { DamPart } from './virtualDamParts'

export interface RealDemGateSpec {
  readonly index: number
  readonly id: string
  readonly nodeName?: string
  readonly chuteMeshNodeName?: string
  readonly name: string
  readonly kind?: 'tunnel-jet' | 'spillway-chute' | 'chute-and-jet'
  readonly portalBlender: readonly [number, number, number]
  readonly chuteKneeBlender?: readonly [number, number, number]
  readonly chuteEndBlender?: readonly [number, number, number]
  readonly chuteLipSpread?: number
  readonly jetDirBlender: readonly [number, number, number]
  readonly jetSpeedMps: number
  readonly landingY?: number
  readonly openingWidthM: number
  readonly openingHeightM: number
  readonly maxLiftM: number
}

export interface RealDemCameraPreset {
  readonly position: readonly [number, number, number]
  readonly focus: readonly [number, number, number]
}

export interface RealDemCollisionEnvelope {
  readonly minX: number
  readonly maxX: number
  readonly minZ: number
  readonly maxZ: number
  readonly floorY: number
}

export interface RealDemProceduralUpstreamWater {
  readonly kind: 'rect' | 'arch-clipped'
  readonly width: number
  readonly length: number
  readonly centerX: number
  readonly centerZ: number
  readonly archClip?:
    | {
        readonly mode: 'parabola'
        readonly halfSpanX: number
        readonly crownOffsetZ: number
        readonly baseZ: number
      }
    | {
        readonly mode: 'circle'
        readonly radius: number
        readonly maxX: number
        readonly zOffset: number
        readonly blendOutStartX?: number
        readonly blendOutSpanX?: number
        readonly outerZ?: number
        readonly extraClearanceZ?: number
        readonly leftExtraClearanceX?: number
        readonly leftExtraClearanceZ?: number
      }
}

export interface RealDemProceduralDownstreamWater {
  readonly kind: 'rect' | 'ribbon'
  readonly width?: number
  readonly length?: number
  readonly centerX?: number
  readonly centerZ?: number
  readonly elevationY?: number
  readonly centerlineXZ?: readonly (readonly [number, number])[]
  readonly halfWidthStartM?: number
  readonly halfWidthEndM?: number
  readonly widthWaveAmpM?: number
  readonly yStartM?: number
  readonly yEndM?: number
  readonly coveZone?: {
    readonly minZ: number
    readonly maxZ: number
    readonly extraHalfWidthM: number
    readonly centerShiftX: number
  }
  readonly plungePool?: {
    readonly kind: 'rect' | 'curved-transition'
    readonly width?: number
    readonly length?: number
    readonly centerX?: number
    readonly centerZ?: number
    readonly elevationY: number
    readonly zStart?: number
    readonly zEnd?: number
    readonly xStart?: number
    readonly xEnd?: number
    readonly halfWidthBase?: number
    readonly halfWidthBulge?: number
  }
}

export interface RealDemWaterConfig {
  readonly upstreamNodeName?: string
  readonly downstreamNodeName?: string
  readonly depthScaleM?: number
  readonly plungeZoneThree?: { readonly cx: number; readonly cz: number; readonly rx: number; readonly rz: number }
  readonly secondaryPlungeZoneThree?: { readonly cx: number; readonly cz: number; readonly rx: number; readonly rz: number }
  readonly tailraceZoneThree?: { readonly cx: number; readonly cz: number; readonly rx: number; readonly rz: number }
  readonly shallowColor?: readonly [number, number, number]
  readonly deepColor?: readonly [number, number, number]
  readonly riverBaseDark?: readonly [number, number, number]
  readonly riverBaseLight?: readonly [number, number, number]
  readonly wetRimAlwaysOnShore?: boolean
  readonly proceduralUpstream?: RealDemProceduralUpstreamWater
  readonly proceduralDownstream?: RealDemProceduralDownstreamWater
}

export interface RealDemTerrainConfig {
  readonly nodeNames?: readonly string[]
  readonly shaderMode?:
    | 'v3-splat'
    | 'embedded-pbr'
    | 'triplanar-liujiaxia'
    | 'triplanar-gongboxia'
    | 'triplanar-granite'
    | 'triplanar-kanbula'
  readonly useGrassLayer?: boolean
  readonly normalRepeat?: number
  readonly normalScale?: number
  readonly wetPoolY?: number
  readonly wetTailY?: number
  readonly weatheredConcreteMaterials?: readonly string[]
  readonly rockfillMaterials?: readonly string[]
  readonly alphaCutoutNodes?: readonly string[]
  readonly nodeNormalScale?: Readonly<Record<string, number>>
}

export interface RealDemGateToggleNodes {
  readonly hideWhenOpen?: readonly string[]
  readonly showWhenOpen?: readonly string[]
  readonly alwaysHide?: readonly string[]
}

export interface RealDemTerrainVisualConfig {
  readonly rockScale?: readonly [number, number, number]
  readonly rockBias?: readonly [number, number, number]
  readonly grassScale?: readonly [number, number, number]
  readonly grassBias?: readonly [number, number, number]
  readonly screeScale?: readonly [number, number, number]
  readonly screeBias?: readonly [number, number, number]
  readonly s2BlendNear?: number
  readonly s2BlendFar?: number
}

export interface RealDemBasinRimConfig {
  readonly yDnMax: number
  readonly rrFillet: number
  readonly rlFillet: number
  readonly backedRightMaxBy: number
  readonly backedLeftMaxBy: number
}

export interface RealDemBasinExtensionConfig {
  readonly modelUrl: string
  readonly hdBathymetryUrl?: string
  readonly fieldGridUrl?: string
  readonly watershedChainUrl?: string
  readonly bathymetryProvenance?: {
    readonly tier: string
    readonly label: string
    readonly maxDepthM?: number
    readonly storageMm3?: number
    readonly areaKm2?: number
  }
  readonly maxDistance?: number
  readonly maxTargetRadius?: number
  readonly safeEdgeM?: number
  readonly basinCenterThree?: readonly [number, number]
  readonly basinSpanM?: number
  readonly rimConfig?: RealDemBasinRimConfig
  readonly presets?: Partial<Record<'basin' | 'fullReservoir' | 'underwater', RealDemCameraPreset>>
}

export interface RealDemMeta {
  readonly version: number
  readonly schemaVersion?: string
  readonly siteId: string
  readonly siteName?: string
  readonly modelUrl: string
  readonly waterDataUrl: string
  readonly geoSplatUrl?: string
  readonly foliageBinUrl?: string
  readonly basinExtension?: RealDemBasinExtensionConfig
  readonly assetVersions?: {
    readonly model?: string
    readonly waterData?: string
    readonly geoSplat?: string
    readonly foliage?: string
    readonly basinExtension?: string
    readonly hdBathymetry?: string
    readonly fieldGrid?: string
    readonly watershedChain?: string
  }
  readonly foliageCount?: number
  readonly domainHalfExtentM: number
  readonly elevationsLocalM: {
    readonly wave_wall_top: number
    readonly dam_crest: number
    readonly display_pool_level: number
    readonly downstream_tailwater: number
    readonly suolin_tailwater?: number
  }
  readonly cameraConfig?: {
    readonly maxTargetRadius?: number
    readonly minDistance?: number
    readonly maxDistance?: number
    readonly presets?: Partial<Record<DamCamera, RealDemCameraPreset>>
    readonly partViews?: Readonly<Record<string, RealDemCameraPreset>>
  }
  readonly terrainConfig?: RealDemTerrainConfig
  readonly gateToggleNodes?: RealDemGateToggleNodes
  readonly waterConfig?: RealDemWaterConfig
  readonly terrainVisual?: RealDemTerrainVisualConfig
  readonly collisionEnvelopes?: readonly RealDemCollisionEnvelope[]
  readonly gates: readonly RealDemGateSpec[]
  readonly damParts: readonly (DamPart & { readonly nodeName: string; readonly nodeNames?: readonly string[] })[]
  readonly sources: readonly string[]
}

export interface RealDemSceneInstance {
  readonly ready: Promise<RealDemMeta>
  preset(id: DamCamera): void
  focusPart(partId: string, id: DamCamera): void
  selectPart(id: string | null): void
  setWeather(weather: DamWeather): void
  setGate(index: number, open: boolean): void
  setWaterMode?(mode: ReservoirWaterMode): void
  setWaterLevelOffset?(offsetM: number): void
  setFieldConfig?(config: ReservoirFieldConfig): void
  selectFieldProbe?(probeId: string): void
  setWatershedChain?(state: WatershedChainLiveValues): void
  dispose(): void
}

/** Blender (X, Y Downstream, Z Up) -> glTF/Three.js (X, Y Up, Z = -Y). */
function blenderToThree(x: number, y: number, z: number) {
  return new THREE.Vector3(x, z, -y)
}

function toVec3(triple: readonly [number, number, number]) {
  return new THREE.Vector3(triple[0], triple[1], triple[2])
}

const turbulenceGLSL = `
  float hash2(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float patchNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    vec2 w = f*f*(3.-2.*f);
    return mix(
      mix(hash2(cell), hash2(cell+vec2(1.,0.)), w.x),
      mix(hash2(cell+vec2(0.,1.)), hash2(cell+vec2(1.,1.)), w.x),
      w.y
    );
  }
  float turb(vec2 p) {
    return patchNoise(p)*.55 + patchNoise(p*2.03+vec2(7.,-3.))*.31 + patchNoise(p*4.11)*.14;
  }
`

const MAX_GATE_IMPACTS = 6
const MAX_RIVER_ROCKS = 8
const MAX_INTERACT_RIPPLES = 12

const lacyWaterGLSL = `
  float wHash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }
  float wVnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(wHash21(i), wHash21(i + vec2(1.0, 0.0)), u.x),
      mix(wHash21(i + vec2(0.0, 1.0)), wHash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float wFbm4(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * wVnoise(p);
      p = m * p * 2.04 + vec2(1.7, 3.3);
      a *= 0.5;
    }
    return v;
  }
  float lacyNoise(vec2 p) {
    float n1 = wVnoise(p);
    float n2 = wVnoise(p * 2.13 + vec2(5.2, 1.3));
    float n3 = wVnoise(p * 4.45 - vec2(2.7, 8.1));
    float ridge = 1.0 - abs(n2 * 2.0 - 1.0);
    return n1 * 0.42 + ridge * 0.36 + n3 * 0.22;
  }
  float sampleAdvectedLacy(vec2 pos, vec2 flowDir, float scale, float cyc) {
    float p0 = fract(cyc);
    float p1 = fract(cyc + 0.5);
    float blend = abs(2.0 * p0 - 1.0);
    vec2 uv0 = pos * scale - flowDir * p0 * 2.8;
    vec2 uv1 = pos * scale - flowDir * p1 * 2.8 + vec2(3.9, 7.4);
    return mix(lacyNoise(uv0), lacyNoise(uv1), blend);
  }
`

const interactiveRipplesGLSL = `
  uniform vec4 uRipples[${MAX_INTERACT_RIPPLES}];
  uniform vec2 uRippleDirs[${MAX_INTERACT_RIPPLES}];
  void evalInteractiveRipples(
    vec2 xz,
    float nowT,
    vec2 driftDir,
    float driftSpeed,
    out vec2 rippleSlope,
    out float rippleFoam,
    out float rippleLift
  ) {
    rippleSlope = vec2(0.0);
    rippleFoam = 0.0;
    rippleLift = 0.0;
    for (int i = 0; i < ${MAX_INTERACT_RIPPLES}; i++) {
      vec4 rp = uRipples[i];
      float str = rp.w;
      if (str <= 0.01) continue;
      float age = nowT - rp.z;
      if (age < 0.0 || age > 3.2) continue;
      vec2 center = rp.xy + driftDir * age * driftSpeed;
      vec2 d = xz - center;
      float dist = length(d) + 0.001;
      vec2 radDir = d / dist;
      float waveSpeed = 20.0;
      float waveR = age * waveSpeed;
      float bandW = 6.5 + age * 4.8;
      float env = exp(-pow((dist - waveR) / bandW, 2.0)) * exp(-age * 0.90) * str;
      float phase = (dist - waveR) * 0.56;
      float w = sin(phase) * env;
      float dw = cos(phase) * env;
      vec2 stirDir = uRippleDirs[i];
      float stirBias = 1.0 + clamp(dot(radDir, stirDir), -0.35, 0.55) * 0.55;
      rippleSlope += radDir * (dw * 1.55 * stirBias);
      rippleLift += w * 0.72 * stirBias;
      float ringCrest = smoothstep(0.28, 0.90, w) * env * 0.65;
      float centerSplash = exp(-age * 2.3) * exp(-(dist * dist) / (62.0 * max(str, 0.25))) * str * 0.84;
      rippleFoam = max(rippleFoam, clamp(ringCrest + centerSplash, 0.0, 0.94));
    }
  }
`

function makeAlpineSkyDome(clock: { value: number }, sunDir: THREE.Vector3) {
  const uniforms = {
    time: clock,
    uSunDir: { value: sunDir.clone().normalize() },
    uZenith: { value: new THREE.Color('#1f5d9c') },
    uHorizon: { value: new THREE.Color('#b6d6ea') },
    uCloudColor: { value: new THREE.Color('#ffffff') },
    uCloudCover: { value: 0.42 },
    uSunStrength: { value: 1.0 },
    uBasinBackdrop: { value: 0.0 },
  }
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uCloudColor;
      uniform float uCloudCover;
      uniform float uSunStrength;
      uniform float uBasinBackdrop;
      varying vec3 vDir;
      ${turbulenceGLSL}

      float fbmClouds(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * patchNoise(p);
          p = rot * p * 2.04 + vec2(3.1, -1.7);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(elev, 0.52));
        float sunDot = max(0.0, dot(d, uSunDir));
        sky += vec3(1.0, 0.94, 0.82) * (pow(sunDot, 12.0) * 0.24 + pow(sunDot, 180.0) * 0.85) * uSunStrength;

        if (d.y > 0.015) {
          vec2 cloudUv = d.xz / (d.y + 0.16) * 1.45 + vec2(time * 0.0045, time * 0.0022);
          float c1 = fbmClouds(cloudUv);
          float c2 = fbmClouds(cloudUv * 2.3 - vec2(time * 0.003, -2.4));
          float density = c1 * 0.72 + c2 * 0.28;
          float thresh = mix(0.68, 0.26, uCloudCover);
          float cloudMask = smoothstep(thresh, thresh + 0.24, density);
          cloudMask *= smoothstep(0.015, 0.16, d.y);
          float lit = smoothstep(0.32, 0.78, c1 + sunDot * 0.25);
          vec3 cloudShade = mix(uHorizon * 0.82, uCloudColor, lit);
          sky = mix(sky, cloudShade, cloudMask * 0.86);
        } else {
          vec3 groundBelow = mix(vec3(0.28, 0.35, 0.38), vec3(0.008, 0.024, 0.052), uBasinBackdrop);
          float belowFade = mix(smoothstep(-0.22, 0.015, d.y), smoothstep(-0.28, 0.018, d.y), uBasinBackdrop);
          sky = mix(groundBelow, uHorizon, belowFade);
        }

        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(6800, 32, 20), mat)
  mesh.name = 'AlpineSkyDome'
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  mesh.userData.partPickThrough = true

  const setSkyWeather = (w: DamWeather) => {
    if (w === 'sunny') {
      uniforms.uZenith.value.set('#1d5b9c')
      uniforms.uHorizon.value.set('#b4d5ea')
      uniforms.uCloudColor.value.set('#ffffff')
      uniforms.uCloudCover.value = 0.42
      uniforms.uSunStrength.value = 1.0
    } else if (w === 'overcast') {
      uniforms.uZenith.value.set('#73899b')
      uniforms.uHorizon.value.set('#b5c3cc')
      uniforms.uCloudColor.value.set('#d4dce2')
      uniforms.uCloudCover.value = 0.84
      uniforms.uSunStrength.value = 0.22
    } else if (w === 'rain') {
      uniforms.uZenith.value.set('#4c5f6f')
      uniforms.uHorizon.value.set('#8699a6')
      uniforms.uCloudColor.value.set('#9cadb8')
      uniforms.uCloudCover.value = 0.94
      uniforms.uSunStrength.value = 0.08
    } else {
      uniforms.uZenith.value.set('#a8bec7')
      uniforms.uHorizon.value.set('#cad6d9')
      uniforms.uCloudColor.value.set('#dce5e7')
      uniforms.uCloudCover.value = 0.72
      uniforms.uSunStrength.value = 0.18
    }
  }
  return { mesh, uniforms, setSkyWeather }
}

function createSeamlessWaveNormalTexture(size = 256): THREE.DataTexture {
  const waves: readonly [number, number, number, number][] = [
    [1, 2, 0.24, 0.3], [-2, 1, 0.20, 1.7], [3, -2, 0.16, 2.9], [-3, -3, 0.14, 0.8],
    [5, 2, 0.10, 4.1], [-4, 5, 0.09, 2.2], [7, -4, 0.075, 5.0], [-6, -7, 0.065, 1.3],
    [9, 6, 0.05, 3.6], [-10, 4, 0.042, 0.5], [13, -9, 0.032, 4.8], [-14, -11, 0.026, 2.4],
  ]
  const data = new Uint8Array(size * size * 4)
  const twoPi = Math.PI * 2
  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      let dHdu = 0
      let dHdv = 0
      for (let k = 0; k < waves.length; k++) {
        const [kx, ky, amp, phase] = waves[k]
        const c = Math.cos(twoPi * (kx * u + ky * v) + phase) * amp
        dHdu += c * kx * 0.28
        dHdv += c * ky * 0.28
      }
      let nx = -dHdu
      let ny = -dHdv
      let nz = 1.0
      const inv = 1.0 / Math.hypot(nx, ny, nz)
      nx *= inv
      ny *= inv
      nz *= inv
      const idx = (y * size + x) * 4
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255)
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255)
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255)
      data[idx + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 8
  tex.colorSpace = THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

interface TerrainPbrPack {
  readonly ready: { value: number }
  readonly cliffDiff: THREE.Texture
  readonly cliffNor: THREE.Texture
  readonly cliffArh: THREE.Texture
  readonly grassDiff: THREE.Texture
  readonly grassNor: THREE.Texture
  readonly grassArh: THREE.Texture
  readonly screeDiff: THREE.Texture
  readonly screeNor: THREE.Texture
  readonly screeArh: THREE.Texture
  dispose(): void
}

function loadTerrainPbrPack(onReady: () => void): TerrainPbrPack {
  const loader = new THREE.TextureLoader()
  loader.setCrossOrigin('anonymous')
  const root = resolveAssetUrl('textures/virtual-terrain/')
  const ready = { value: 0 }
  const all: THREE.Texture[] = []
  let remaining = 9
  const done = () => {
    remaining -= 1
    if (remaining <= 0) {
      ready.value = 1
      onReady()
    }
  }
  const loadTex = (file: string, isColor: boolean) => {
    const t = loader.load(root + file, done, undefined, done)
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 4
    all.push(t)
    return t
  }
  return {
    ready,
    cliffDiff: loadTex('rock_face.jpg', true),
    cliffNor: loadTex('rock_face_nor.jpg', false),
    cliffArh: loadTex('rock_face_arh.jpg', false),
    grassDiff: loadTex('aerial_grass_rock.jpg', true),
    grassNor: loadTex('aerial_grass_rock_nor.jpg', false),
    grassArh: loadTex('aerial_grass_rock_arh.jpg', false),
    screeDiff: loadTex('rocky_terrain.jpg', true),
    screeNor: loadTex('rocky_terrain_nor.jpg', false),
    screeArh: loadTex('rocky_terrain_arh.jpg', false),
    dispose() {
      for (const t of all) t.dispose()
    },
  }
}

/** Shared GLSL & uniform helper for seamless C1 downstream rim clipping + backed-edge IGN dissolve across all 5 terrain shaders. */
const BASIN_RIM_CLIP_GLSL = `
uniform float uBasinBlendHalfM;
uniform float uRimYDnMax;
uniform float uRimRr;
uniform float uRimRl;
uniform float uRimBackR;
uniform float uRimBackL;
float _brH31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float _brV3n(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(_brH31(i), _brH31(i+vec3(1,0,0)), f.x), mix(_brH31(i+vec3(0,1,0)), _brH31(i+vec3(1,1,0)), f.x), f.y),
    mix(mix(_brH31(i+vec3(0,0,1)), _brH31(i+vec3(1,0,1)), f.x), mix(_brH31(i+vec3(0,1,1)), _brH31(i+vec3(1,1,1)), f.x), f.y),
    f.z
  );
}
float applyBasinRimClip(vec3 wp, inout vec3 rgb) {
  if (uBasinBlendHalfM <= 100.0) return 0.0;
  float bx = wp.x;
  float by = -wp.z;
  float H = uBasinBlendHalfM;
  float edgeN = (_brV3n(wp * 0.0028) - 0.5) * 140.0 + (_brV3n(wp * 0.0085) - 0.5) * 50.0;

  // 1) Exact C1-smooth downstream gorge rim matching 20 m watertight geological skirt
  float rxC = -H + uRimRr;
  float ryC = uRimYDnMax - uRimRr;
  float lxC = H - uRimRl;
  float lyC = uRimYDnMax - uRimRl;
  float dFront = by - uRimYDnMax;
  float dSide = abs(bx) - H;
  float dArcR = (bx < rxC && by > ryC) ? (length(vec2(bx - rxC, by - ryC)) - uRimRr) : -1e5;
  float dArcL = (bx > lxC && by > lyC) ? (length(vec2(bx - lxC, by - lyC)) - uRimRl) : -1e5;
  float dnRimDist = max(max(dFront, dSide), max(dArcR, dArcL));
  if (by > 0.0 && dnRimDist > 0.0) discard;

  float exposedDn = (by > 0.0) ? max(
    smoothstep(uRimBackR - 20.0, uRimBackR + 140.0, by) * step(bx, 0.0),
    max(smoothstep(uRimBackL - 60.0, uRimBackL + 100.0, by) * step(0.0, bx), smoothstep(uRimYDnMax - 120.0, uRimYDnMax, by))
  ) : 0.0;
  float rimBevel = smoothstep(-28.0, 0.0, dnRimDist) * exposedDn;
  rgb = mix(rgb, vec3(0.045, 0.068, 0.095), rimBevel * 0.55);

  // 2) Seamless organic IGN dissolve ONLY along edges backed by Basin_Terrain_Mid
  float backedUp = smoothstep(80.0, -140.0, by);
  float backedRight = (1.0 - smoothstep(uRimBackR - 200.0, uRimBackR, by)) * step(bx, 0.0);
  float backedLeft = (1.0 - smoothstep(uRimBackL - 200.0, uRimBackL, by)) * step(0.0, bx);
  float edgeUp = (-by) * backedUp;
  float edgeLat = abs(bx) * max(backedRight, backedLeft);
  float backedEdge = max(edgeUp, edgeLat);
  float fadeT = smoothstep(H - 380.0, H - 55.0, backedEdge + edgeN * 0.45);
  float keepF = 1.0 - smoothstep(H - 120.0, H - 20.0, backedEdge + edgeN);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (keepF < ign) discard;
  return fadeT;
}
`

function bindBasinRimUniforms(
  uniforms: Record<string, THREE.IUniform>,
  halfExtentM: number,
  rim?: RealDemBasinRimConfig,
) {
  uniforms.uBasinBlendHalfM = { value: halfExtentM }
  uniforms.uRimYDnMax = { value: rim?.yDnMax ?? Math.max(200, halfExtentM - 140) }
  uniforms.uRimRr = { value: rim?.rrFillet ?? 900 }
  uniforms.uRimRl = { value: rim?.rlFillet ?? 440 }
  uniforms.uRimBackR = { value: rim?.backedRightMaxBy ?? 80 }
  uniforms.uRimBackL = { value: rim?.backedLeftMaxBy ?? 840 }
}

function enhanceTerrainMaterialV3(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  geoSplatTex: THREE.Texture,
  poolHeight: number,
  halfExtentM: number,
  isBoulderMesh = false,
  visual?: RealDemTerrainVisualConfig,
  wetRimAlwaysOnShore = false,
  basinBlendHalfExtentM = 0,
  basinRim?: RealDemBasinRimConfig,
) {
  const rockScale = toVec3(visual?.rockScale ?? [1.96, 1.96, 1.92])
  const rockBias = toVec3(visual?.rockBias ?? [0.12, 0.12, 0.115])
  const grassScale = toVec3(visual?.grassScale ?? [1.05, 1.58, 0.86])
  const grassBias = toVec3(visual?.grassBias ?? [0.024, 0.068, 0.018])
  const screeScale = toVec3(visual?.screeScale ?? [1.62, 1.54, 1.38])
  const screeBias = toVec3(visual?.screeBias ?? [0.14, 0.13, 0.105])
  const pbrBlendNear = visual?.s2BlendNear ?? 0.88
  const pbrBlendFar = visual?.s2BlendFar ?? 0.46

  material.roughness = 0.92
  material.metalness = 0.0
  material.customProgramCacheKey = () =>
    `terrain_v3_${poolHeight}_${halfExtentM}_${isBoulderMesh ? 1 : 0}_${basinBlendHalfExtentM}`
  material.onBeforeCompile = (shader) => {
    bindBasinRimUniforms(shader.uniforms, isBoulderMesh ? 0 : basinBlendHalfExtentM, basinRim)
    shader.uniforms.uPbrReady = pbr.ready
    shader.uniforms.uCliffDiff = { value: pbr.cliffDiff }
    shader.uniforms.uCliffNor = { value: pbr.cliffNor }
    shader.uniforms.uCliffArh = { value: pbr.cliffArh }
    shader.uniforms.uGrassDiff = { value: pbr.grassDiff }
    shader.uniforms.uGrassNor = { value: pbr.grassNor }
    shader.uniforms.uGrassArh = { value: pbr.grassArh }
    shader.uniforms.uScreeDiff = { value: pbr.screeDiff }
    shader.uniforms.uScreeNor = { value: pbr.screeNor }
    shader.uniforms.uScreeArh = { value: pbr.screeArh }
    shader.uniforms.uGeoSplat = { value: geoSplatTex }
    shader.uniforms.uPoolHeight = { value: poolHeight }
    shader.uniforms.uHalfExtent = { value: halfExtentM }
    shader.uniforms.uForceRock = { value: isBoulderMesh ? 1.0 : 0.0 }
    shader.uniforms.uRockScale = { value: rockScale }
    shader.uniforms.uRockBias = { value: rockBias }
    shader.uniforms.uGrassScale = { value: grassScale }
    shader.uniforms.uGrassBias = { value: grassBias }
    shader.uniforms.uScreeScale = { value: screeScale }
    shader.uniforms.uScreeBias = { value: screeBias }
    shader.uniforms.uPbrBlendNear = { value: pbrBlendNear }
    shader.uniforms.uPbrBlendFar = { value: pbrBlendFar }
    shader.uniforms.uWetShoreAll = { value: wetRimAlwaysOnShore ? 1.0 : 0.0 }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 demWorldPos;\nvarying vec3 demWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ndemWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;\ndemWorldNormal = normalize(mat3(modelMatrix) * normal);',
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 demWorldPos;
        varying vec3 demWorldNormal;
        uniform float uPbrReady;
        uniform sampler2D uCliffDiff;
        uniform sampler2D uCliffNor;
        uniform sampler2D uCliffArh;
        uniform sampler2D uGrassDiff;
        uniform sampler2D uGrassNor;
        uniform sampler2D uGrassArh;
        uniform sampler2D uScreeDiff;
        uniform sampler2D uScreeNor;
        uniform sampler2D uScreeArh;
        uniform sampler2D uGeoSplat;
        uniform float uPoolHeight;
        uniform float uHalfExtent;
        uniform float uForceRock;
        uniform vec3 uRockScale;
        uniform vec3 uRockBias;
        uniform vec3 uGrassScale;
        uniform vec3 uGrassBias;
        uniform vec3 uScreeScale;
        uniform vec3 uScreeBias;
        uniform float uPbrBlendNear;
        uniform float uPbrBlendFar;
        uniform float uWetShoreAll;
        ${BASIN_RIM_CLIP_GLSL}

        vec3 triSample(sampler2D tex, vec3 p, vec3 bw, vec2 scaleSide, float scaleTop) {
          vec3 sx = texture2D(tex, p.zy * scaleSide).rgb;
          vec3 sy = texture2D(tex, p.xz * scaleTop).rgb;
          vec3 sz = texture2D(tex, p.xy * scaleSide).rgb;
          return sx * bw.x + sy * bw.y + sz * bw.z;
        }
        vec3 triNormalWorld(sampler2D norTex, vec3 p, vec3 wn, vec3 bw, vec2 scaleSide, float scaleTop) {
          vec3 tx = (texture2D(norTex, p.zy * scaleSide).xyz * 2.0 - 1.0) * vec3(0.65, 0.65, 1.0);
          vec3 ty = (texture2D(norTex, p.xz * scaleTop).xyz * 2.0 - 1.0) * vec3(0.65, 0.65, 1.0);
          vec3 tz = (texture2D(norTex, p.xy * scaleSide).xyz * 2.0 - 1.0) * vec3(0.65, 0.65, 1.0);
          vec3 nx = vec3(wn.x, wn.y + tx.y, wn.z + tx.x * sign(wn.x));
          vec3 ny = vec3(wn.x + ty.x, wn.y, wn.z + ty.y);
          vec3 nz = vec3(wn.x + tz.x * sign(wn.z), wn.y + tz.y, wn.z);
          return normalize(nx * bw.x + ny * bw.y + nz * bw.z);
        }
        vec3 heightBlend3(float w0, float h0, float w1, float h1, float w2, float h2, float depth) {
          float s0 = w0 + h0 * 0.45;
          float s1 = w1 + h1 * 0.45;
          float s2 = w2 + h2 * 0.45;
          float m = max(max(s0, s1), s2) - depth;
          float b0 = max(s0 - m, 0.0001) * smoothstep(0.0, 0.04, w0);
          float b1 = max(s1 - m, 0.0001) * smoothstep(0.0, 0.04, w1);
          float b2 = max(s2 - m, 0.0001) * smoothstep(0.0, 0.04, w2);
          return vec3(b0, b1, b2) / max(0.0001, b0 + b1 + b2);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float v3RimFadeT = applyBasinRimClip(demWorldPos, diffuseColor.rgb);
        float v3Dist = length(cameraPosition - demWorldPos);
        float v3Near = 1.0 - smoothstep(320.0, 1450.0, v3Dist);
        vec3 v3Wn = normalize(demWorldNormal);
        vec3 v3Bw = pow(abs(v3Wn), vec3(4.5));
        v3Bw /= max(0.0001, v3Bw.x + v3Bw.y + v3Bw.z);

        vec2 geoUv = clamp(vec2((demWorldPos.x + uHalfExtent) / (2.0 * uHalfExtent), (-demWorldPos.z + uHalfExtent) / (2.0 * uHalfExtent)), 0.001, 0.999);
        vec4 geo = texture2D(uGeoSplat, geoUv);
        float curv = geo.r;
        float geoCliff = geo.g;
        float geoAo = mix(0.68, 1.08, geo.b);
        float ddMask = geo.a;

        float geomSteep = 1.0 - smoothstep(0.42, 0.84, v3Wn.y);
        float rockMask = clamp(max(geomSteep * 1.10, geoCliff * 0.78) + max(0.0, curv - 0.54) * 1.55 + uForceRock, 0.0, 1.0);
        float screeW = clamp(ddMask * 1.15 * (1.0 - uForceRock * 0.5), 0.0, 1.0);
        float cliffW = clamp(rockMask * (1.0 - screeW * 0.75), 0.0, 1.0);
        float grassW = max(0.0, 1.0 - max(cliffW, screeW));

        float v3RoughOut = 0.92;
        vec3 v3WorldNorOut = v3Wn;

        if (uPbrReady > 0.5) {
          vec2 cScale = vec2(0.030, 0.042);
          vec3 cDiffRaw = triSample(uCliffDiff, demWorldPos, v3Bw, cScale, 0.025);
          vec3 cArh = triSample(uCliffArh, demWorldPos, v3Bw, cScale, 0.025);
          vec3 cMacro = texture2D(uCliffDiff, (demWorldPos.xz + vec2(demWorldPos.y * 0.45)) * 0.0062).rgb;
          vec3 cDiff = mix(cDiffRaw, cDiffRaw * (0.76 + 0.54 * cMacro), 0.36);
          float strataBand = sin(demWorldPos.y * 0.52 + demWorldPos.x * 0.028 + cArh.b * 3.0) * 0.11;
          cDiff = (cDiff * uRockScale + uRockBias) * (0.94 + strataBand);

          vec3 gDiffNear = texture2D(uGrassDiff, demWorldPos.xz * 0.022).rgb;
          vec3 gDiffFar = texture2D(uGrassDiff, demWorldPos.xz * 0.0068).rgb;
          vec3 gDiff = mix(gDiffFar, gDiffNear, 0.58);
          vec3 gArh = texture2D(uGrassArh, demWorldPos.xz * 0.022).rgb;
          gDiff = gDiff * uGrassScale + uGrassBias;

          vec3 sDiffRaw = triSample(uScreeDiff, demWorldPos, v3Bw, vec2(0.036, 0.042), 0.032);
          vec3 sArh = triSample(uScreeArh, demWorldPos, v3Bw, vec2(0.036, 0.042), 0.032);
          vec3 sDiff = sDiffRaw * uScreeScale + uScreeBias;

          vec3 hb = heightBlend3(grassW, gArh.b, cliffW, cArh.b, screeW, sArh.b, 0.18);

          vec3 pbrDiff = gDiff * hb.x + cDiff * hb.y + sDiff * hb.z;
          float pbrAo = gArh.r * hb.x + cArh.r * hb.y + sArh.r * hb.z;
          v3RoughOut = clamp(gArh.g * hb.x + cArh.g * hb.y + sArh.g * hb.z, 0.58, 0.98);

          vec3 s2Macro = diffuseColor.rgb;
          vec3 s2Tint = clamp(s2Macro * 1.85 + vec3(0.32), vec3(0.72), vec3(1.24));
          vec3 finalPbr = pbrDiff * s2Tint;
          float pbrBlend = mix(uPbrBlendFar, uPbrBlendNear, v3Near);
          diffuseColor.rgb = mix(s2Macro * 1.24, finalPbr, pbrBlend);
          diffuseColor.rgb *= mix(1.0, (0.72 + 0.34 * pbrAo), v3Near) * geoAo;

          if (v3Near > 0.02) {
            vec3 nGrass = triNormalWorld(uGrassNor, demWorldPos, v3Wn, v3Bw, vec2(0.022), 0.022);
            vec3 nCliff = triNormalWorld(uCliffNor, demWorldPos, v3Wn, v3Bw, cScale, 0.025);
            vec3 nScree = triNormalWorld(uScreeNor, demWorldPos, v3Wn, v3Bw, vec2(0.036, 0.042), 0.032);
            vec3 blendedN = normalize(nGrass * hb.x + nCliff * hb.y + nScree * hb.z);
            float nStr = mix(0.42, 0.80, clamp(hb.y + hb.z * 0.60, 0.0, 1.0)) * v3Near;
            v3WorldNorOut = normalize(mix(v3Wn, blendedN, nStr));
          }
        } else {
          diffuseColor.rgb = diffuseColor.rgb * 1.25 * geoAo;
        }

        float shoreGate = mix(smoothstep(10.0, 26.0, demWorldPos.z), smoothstep(0.05, 0.35, ddMask), uWetShoreAll);
        float wetRim = smoothstep(-1.2, 0.0, demWorldPos.y - uPoolHeight)
          * (1.0 - smoothstep(0.3, 1.9, demWorldPos.y - uPoolHeight))
          * shoreGate;
        diffuseColor.rgb *= (1.0 - 0.34 * wetRim);
        v3RoughOut = mix(v3RoughOut, 0.30, wetRim);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = v3RoughOut;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uPbrReady > 0.5 && v3Near > 0.02) {
          vec3 pViewN = normalize((viewMatrix * vec4(v3WorldNorOut, 0.0)).xyz);
          normal = normalize(mix(normal, pViewN, 0.90));
        }`,
      )
  }
  material.needsUpdate = true
}

function enhanceTerrainEmbeddedPbr(material: THREE.MeshStandardMaterial, cfg: RealDemTerrainConfig) {
  if (material.normalMap && cfg.normalRepeat) {
    material.normalMap.repeat.set(cfg.normalRepeat, cfg.normalRepeat)
    material.normalMap.wrapS = material.normalMap.wrapT = THREE.RepeatWrapping
    material.normalMap.anisotropy = 8
    material.normalMap.needsUpdate = true
  }
  if (cfg.normalScale !== undefined) {
    material.normalScale.set(cfg.normalScale, cfg.normalScale)
  }
  const wetPool = cfg.wetPoolY
  const wetTail = cfg.wetTailY
  if (wetPool === undefined && wetTail === undefined) {
    material.needsUpdate = true
    return
  }
  material.customProgramCacheKey = () => `embedded_pbr_wet_${wetPool ?? 0}_${wetTail ?? 0}`
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWetPoolY = { value: wetPool ?? -9999 }
    shader.uniforms.uWetTailY = { value: wetTail ?? -9999 }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEmbWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmbWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEmbWPos;\nuniform float uWetPoolY;\nuniform float uWetTailY;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float embWetUp = step(0.0, vEmbWPos.z) * (1.0 - smoothstep(0.0, 3.8, abs(vEmbWPos.y - uWetPoolY)));
        float embWetDn = step(vEmbWPos.z, -20.0) * (1.0 - smoothstep(0.0, 4.5, max(0.0, vEmbWPos.y - uWetTailY)));
        float embWet = clamp(max(embWetUp, embWetDn), 0.0, 1.0);
        diffuseColor.rgb *= (1.0 - 0.34 * embWet);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float embWetUpR = step(0.0, vEmbWPos.z) * (1.0 - smoothstep(0.0, 3.8, abs(vEmbWPos.y - uWetPoolY)));
        float embWetDnR = step(vEmbWPos.z, -20.0) * (1.0 - smoothstep(0.0, 4.5, max(0.0, vEmbWPos.y - uWetTailY)));
        roughnessFactor = mix(roughnessFactor, 0.28, clamp(max(embWetUpR, embWetDnR), 0.0, 1.0) * 0.72);`,
      )
  }
  material.needsUpdate = true
}

function enhanceTerrainLiujiaxia(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  cfg: RealDemTerrainConfig,
  basinBlendHalfExtentM = 0,
  basinRim?: RealDemBasinRimConfig,
) {
  if (material.normalMap && cfg.normalRepeat) {
    material.normalMap.repeat.set(cfg.normalRepeat, cfg.normalRepeat)
    material.normalMap.wrapS = material.normalMap.wrapT = THREE.RepeatWrapping
    material.normalMap.anisotropy = 8
    material.normalMap.needsUpdate = true
  }
  if (cfg.normalScale !== undefined) {
    material.normalScale.set(cfg.normalScale, cfg.normalScale)
  }
  const wetPool = cfg.wetPoolY ?? 110.5
  material.customProgramCacheKey = () => `triplanar_liujiaxia_v3_${basinBlendHalfExtentM}`
  material.onBeforeCompile = (shader) => {
    bindBasinRimUniforms(shader.uniforms, basinBlendHalfExtentM, basinRim)
    shader.uniforms.uPbrReady = pbr.ready
    shader.uniforms.uCliffTex = { value: pbr.cliffDiff }
    shader.uniforms.uCliffNor = { value: pbr.cliffNor }
    shader.uniforms.uWetPoolY = { value: wetPool }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriWorldPos;\nvarying vec3 vTriWorldNormal;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTriWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTriWorldNormal = normalize(mat3(modelMatrix) * objectNormal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPbrReady;
        uniform sampler2D uCliffTex;
        uniform sampler2D uCliffNor;
        uniform float uWetPoolY;
        varying vec3 vTriWorldPos;
        varying vec3 vTriWorldNormal;
        ${BASIN_RIM_CLIP_GLSL}
        vec3 _ljxSampleTri(sampler2D tex, vec3 wp, vec3 w, vec2 sc) {
          vec3 tx = texture2D(tex, vec2(wp.z * sc.x, wp.y * sc.y)).rgb;
          vec3 ty = texture2D(tex, wp.xz * sc.x).rgb;
          vec3 tz = texture2D(tex, vec2(wp.x * sc.x, wp.y * sc.y)).rgb;
          return pow(max(tx * w.x + ty * w.y + tz * w.z, vec3(0.001)), vec3(0.45));
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float ljxRimFadeT = applyBasinRimClip(vTriWorldPos, diffuseColor.rgb);
        if (uPbrReady > 0.5) {
          vec3 _wnRaw = normalize(vTriWorldNormal);
          vec3 _wn = abs(_wnRaw);
          float _steep = smoothstep(0.14, 0.48, 1.0 - _wn.y);
          vec3 _w = pow(_wn, vec3(5.0));
          _w /= max(_w.x + _w.y + _w.z, 0.0001);
          vec3 _macro = _ljxSampleTri(uCliffTex, vTriWorldPos, _w, vec2(0.032, 0.056));
          vec3 _micro = _ljxSampleTri(uCliffTex, vTriWorldPos + vec3(17.3, 9.1, 23.7), _w, vec2(0.165, 0.185));
          float _mLum = dot(_macro, vec3(0.299, 0.587, 0.114));
          float _fLum = dot(_micro, vec3(0.299, 0.587, 0.114));
          float _rockVal = clamp(_mLum * 0.62 + _fLum * 0.54 - 0.14, 0.08, 0.96);
          float _bedWave = sin(vTriWorldPos.y * 0.34 + _mLum * 4.8 + sin(vTriWorldPos.z * 0.015) * 2.2);
          float _strata = 0.84 + 0.24 * _bedWave;
          float _crevice = smoothstep(0.16, 0.42, _fLum);
          vec3 _schist = vec3(0.165, 0.138, 0.112) * (0.44 + 1.18 * _rockVal) * _strata;
          vec3 _danxia = vec3(0.325, 0.155, 0.092) * (0.46 + 1.14 * _rockVal) * _strata;
          float _danxiaW = smoothstep(42.0, 92.0, vTriWorldPos.y + (_mLum - 0.5) * 20.0);
          vec3 _cliffRock = mix(_schist, _danxia, _danxiaW * 0.74) * (0.68 + 0.32 * _crevice);
          vec3 _s2Tint = mix(vec3(1.0), clamp(diffuseColor.rgb / max(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), 0.08), 0.75, 1.28), 0.24);
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.78 + 0.44 * _fLum), _cliffRock * _s2Tint, _steep * 0.92);
        }
        float _dnRiver = smoothstep(-35.0, -65.0, vTriWorldPos.z);
        float _wetLine = smoothstep(7.2, 0.6, vTriWorldPos.y) * _dnRiver;
        float _wetPool = smoothstep(uWetPoolY + 3.0, uWetPoolY - 2.0, vTriWorldPos.y) * smoothstep(-5.0, 25.0, vTriWorldPos.z);
        diffuseColor.rgb *= (1.0 - 0.46 * max(_wetLine, _wetPool));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float _dnR2 = smoothstep(-35.0, -65.0, vTriWorldPos.z);
        float _wetR = max(smoothstep(6.5, 0.6, vTriWorldPos.y) * _dnR2, smoothstep(uWetPoolY + 2.5, uWetPoolY - 2.0, vTriWorldPos.y) * smoothstep(-5.0, 25.0, vTriWorldPos.z));
        roughnessFactor = mix(clamp(roughnessFactor, 0.84, 0.96), 0.34, _wetR * 0.80);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uPbrReady > 0.5) {
          vec3 _nRaw = normalize(vTriWorldNormal);
          vec3 _nAbs = abs(_nRaw);
          float _nSteep = smoothstep(0.14, 0.48, 1.0 - _nAbs.y);
          vec3 _nw = pow(_nAbs, vec3(5.0));
          _nw /= max(_nw.x + _nw.y + _nw.z, 0.0001);
          vec2 _nx = (texture2D(uCliffNor, vec2(vTriWorldPos.z * 0.032, vTriWorldPos.y * 0.056)).xy * 2.0 - 1.0) * 0.65
                   + (texture2D(uCliffNor, vec2(vTriWorldPos.z * 0.165, vTriWorldPos.y * 0.185) + 0.37).xy * 2.0 - 1.0) * 0.55;
          vec2 _ny = (texture2D(uCliffNor, vTriWorldPos.xz * 0.032).xy * 2.0 - 1.0) * 0.65
                   + (texture2D(uCliffNor, vTriWorldPos.xz * 0.165 + 0.37).xy * 2.0 - 1.0) * 0.55;
          vec2 _nz = (texture2D(uCliffNor, vec2(vTriWorldPos.x * 0.032, vTriWorldPos.y * 0.056)).xy * 2.0 - 1.0) * 0.65
                   + (texture2D(uCliffNor, vec2(vTriWorldPos.x * 0.165, vTriWorldPos.y * 0.185) + 0.37).xy * 2.0 - 1.0) * 0.55;
          vec3 _pX = vec3(0.0, _nx.y, _nx.x * sign(_nRaw.x));
          vec3 _pY = vec3(_ny.x, 0.0, _ny.y * sign(_nRaw.y));
          vec3 _pZ = vec3(_nz.x * sign(_nRaw.z), _nz.y, 0.0);
          vec3 _worldDelta = (_pX * _nw.x + _pY * _nw.y + _pZ * _nw.z) * (0.28 + 0.62 * _nSteep);
          normal = normalize(normal + (viewMatrix * vec4(_worldDelta, 0.0)).xyz);
        }`,
      )
  }
  material.needsUpdate = true
}

function enhanceTerrainGongboxia(
  material: THREE.MeshStandardMaterial,
  rockDiffTex: THREE.Texture,
  gravelDiffTex: THREE.Texture,
  cfg: RealDemTerrainConfig,
  basinBlendHalfExtentM = 0,
  basinRim?: RealDemBasinRimConfig,
) {
  const wetPool = cfg.wetPoolY ?? 105.0
  const wetTail = cfg.wetTailY ?? 5.8
  material.customProgramCacheKey = () => `triplanar_gongboxia_v5_${basinBlendHalfExtentM}`
  material.onBeforeCompile = (shader) => {
    bindBasinRimUniforms(shader.uniforms, basinBlendHalfExtentM, basinRim)
    shader.uniforms.uRockDetail = { value: rockDiffTex }
    shader.uniforms.uGravelDetail = { value: gravelDiffTex }
    shader.uniforms.uWetPoolY = { value: wetPool }
    shader.uniforms.uWetTailY = { value: wetTail }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerrWPos;\nvarying vec3 vTerrWNorm;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTerrWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTerrWNorm = normalize(mat3(modelMatrix) * normal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uRockDetail;
        uniform sampler2D uGravelDetail;
        uniform float uWetPoolY;
        uniform float uWetTailY;
        varying vec3 vTerrWPos;
        varying vec3 vTerrWNorm;
        ${BASIN_RIM_CLIP_GLSL}
        vec3 _gbxSampleTri(sampler2D tex, vec3 p, vec3 n, float scale) {
          vec3 a = abs(n) + vec3(0.001);
          vec3 w = a * a * a;
          w /= (w.x + w.y + w.z);
          return texture2D(tex, p.zy * scale).rgb * w.x + texture2D(tex, p.xz * scale).rgb * w.y + texture2D(tex, p.xy * scale).rgb * w.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float gbxRimFadeT = applyBasinRimClip(vTerrWPos, diffuseColor.rgb);
        vec3 wn = normalize(vTerrWNorm);
        float cliffMask = smoothstep(0.14, 0.44, clamp(1.0 - wn.y, 0.0, 1.0));
        vec3 rockCol = mix(_gbxSampleTri(uRockDetail, vTerrWPos, wn, 0.038), _gbxSampleTri(uRockDetail, vTerrWPos + vec3(19.3, 7.1, 11.7), wn, 0.012), 0.42);
        vec3 screeCol = mix(_gbxSampleTri(uGravelDetail, vTerrWPos, wn, 0.048), _gbxSampleTri(uGravelDetail, vTerrWPos, wn, 0.015), 0.40);
        float strata = 0.88 + 0.22 * sin(vTerrWPos.y * 0.40 + sin(vTerrWPos.x * 0.015 + vTerrWPos.z * 0.013) * 2.2);
        vec3 detailTex = mix(screeCol, rockCol, cliffMask) * strata;
        float camDist = length(cameraPosition - vTerrWPos);
        float detailWeight = mix(0.72, 0.36, smoothstep(140.0, 1500.0, camDist));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.56 + detailTex * 1.32), min(detailWeight * 1.15, 0.88));
        float wetUp = smoothstep(uWetPoolY + 3.2, uWetPoolY - 0.2, vTerrWPos.y) * smoothstep(uWetPoolY - 4.5, uWetPoolY - 0.8, vTerrWPos.y);
        float wetDn = smoothstep(uWetTailY + 3.0, uWetTailY - 0.4, vTerrWPos.y) * smoothstep(uWetTailY - 4.3, uWetTailY - 0.8, vTerrWPos.y);
        diffuseColor.rgb *= (1.0 - 0.40 * clamp(wetUp + wetDn, 0.0, 1.0));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 wnB = normalize(vTerrWNorm);
          float slpB = smoothstep(0.10, 0.42, clamp(1.0 - wnB.y, 0.0, 1.0));
          float eps = 0.65;
          float h0 = _gbxSampleTri(uRockDetail, vTerrWPos, wnB, 0.042).r;
          float hx = _gbxSampleTri(uRockDetail, vTerrWPos + vec3(eps, 0.0, 0.0), wnB, 0.042).r;
          float hy = _gbxSampleTri(uRockDetail, vTerrWPos + vec3(0.0, eps, 0.0), wnB, 0.042).r;
          float hz = _gbxSampleTri(uRockDetail, vTerrWPos + vec3(0.0, 0.0, eps), wnB, 0.042).r;
          float stGradY = cos(vTerrWPos.y * 0.42 + sin(vTerrWPos.x * 0.015 + vTerrWPos.z * 0.013) * 2.2) * 0.18;
          vec3 worldBump = vec3(h0 - hx, (h0 - hy) + stGradY, h0 - hz) * mix(0.65, 1.45, slpB);
          normal = normalize(normal + (viewMatrix * vec4(worldBump, 0.0)).xyz * 0.52);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wetUpR = smoothstep(uWetPoolY + 3.0, uWetPoolY - 0.2, vTerrWPos.y) * smoothstep(uWetPoolY - 4.5, uWetPoolY - 0.8, vTerrWPos.y);
        float wetDnR = smoothstep(uWetTailY + 2.8, uWetTailY - 0.4, vTerrWPos.y) * smoothstep(uWetTailY - 4.3, uWetTailY - 0.8, vTerrWPos.y);
        roughnessFactor = mix(clamp(roughnessFactor * 1.05, 0.78, 0.97), 0.22, clamp(wetUpR + wetDnR, 0.0, 1.0));`,
      )
  }
  material.needsUpdate = true
}

function enhanceTerrainGranite(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  cfg: RealDemTerrainConfig,
  basinBlendHalfExtentM = 0,
  basinRim?: RealDemBasinRimConfig,
) {
  const useGrass = Boolean(cfg.useGrassLayer)
  const wetPool = cfg.wetPoolY ?? 204.0
  const wetTail = cfg.wetTailY ?? 6.0
  material.roughness = 0.92
  material.metalness = 0.0
  material.customProgramCacheKey = () =>
    `triplanar_granite_${useGrass ? 'grass' : 'rock'}_${wetPool}_${basinBlendHalfExtentM}_${basinRim?.rrFillet ?? 0}`
  material.onBeforeCompile = (shader) => {
    bindBasinRimUniforms(shader.uniforms, basinBlendHalfExtentM, basinRim)
    shader.uniforms.uPbrReady = pbr.ready
    shader.uniforms.uRockAlb = { value: pbr.cliffDiff }
    shader.uniforms.uRockNor = { value: pbr.cliffNor }
    shader.uniforms.uRockArh = { value: pbr.cliffArh }
    shader.uniforms.uScreeAlb = { value: pbr.screeDiff }
    shader.uniforms.uScreeNor = { value: pbr.screeNor }
    shader.uniforms.uGrassAlb = { value: pbr.grassDiff }
    shader.uniforms.uGrassNor = { value: pbr.grassNor }
    shader.uniforms.uUseGrass = { value: useGrass ? 1.0 : 0.0 }
    shader.uniforms.uWetPoolY = { value: wetPool }
    shader.uniforms.uWetTailY = { value: wetTail }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrWPos;\nvarying vec3 vGrWNor;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGrWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvGrWNor = normalize(mat3(modelMatrix) * objectNormal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPbrReady;
        uniform sampler2D uRockAlb, uRockNor, uRockArh, uScreeAlb, uScreeNor, uGrassAlb, uGrassNor;
        uniform float uUseGrass, uWetPoolY, uWetTailY;
        varying vec3 vGrWPos;
        varying vec3 vGrWNor;
        ${BASIN_RIM_CLIP_GLSL}
        float _grH31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
        float _grV3n(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(_grH31(i), _grH31(i+vec3(1,0,0)), f.x), mix(_grH31(i+vec3(0,1,0)), _grH31(i+vec3(1,1,0)), f.x), f.y),
            mix(mix(_grH31(i+vec3(0,0,1)), _grH31(i+vec3(1,0,1)), f.x), mix(_grH31(i+vec3(0,1,1)), _grH31(i+vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        float _grRidged(vec3 p) {
          float s = 0.0, a = 0.55;
          for (int i = 0; i < 2; i++) { float n = 1.0 - abs(_grV3n(p) * 2.0 - 1.0); s += n * n * a; p = p * 2.13 + vec3(13.7, 7.1, 19.3); a *= 0.48; }
          return s;
        }
        vec3 _grTriAlb(sampler2D t, vec3 p, vec3 w, float sc) {
          vec3 raw = texture2D(t, p.zy * sc).rgb * w.x + texture2D(t, p.xz * sc).rgb * w.y + texture2D(t, p.xy * sc).rgb * w.z;
          return pow(max(raw, vec3(0.001)), vec3(0.45));
        }
        vec3 _grTriLin(sampler2D t, vec3 p, vec3 w, float sc) {
          return texture2D(t, p.zy * sc).rgb * w.x + texture2D(t, p.xz * sc).rgb * w.y + texture2D(t, p.xy * sc).rgb * w.z;
        }
        vec3 _grTriNor(sampler2D t, vec3 p, vec3 w, float sc, vec2 off) {
          vec3 nx = texture2D(t, p.zy * sc + off).xyz * 2.0 - 1.0;
          vec3 ny = texture2D(t, p.xz * sc + off).xyz * 2.0 - 1.0;
          vec3 nz = texture2D(t, p.xy * sc + off).xyz * 2.0 - 1.0;
          return vec3(0.0, nx.y, nx.x) * w.x + vec3(ny.x, 0.0, ny.y) * w.y + vec3(nz.x, nz.y, 0.0) * w.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float grEdgeFadeT = applyBasinRimClip(vGrWPos, diffuseColor.rgb);
        float grCrack = _grRidged(vGrWPos * vec3(0.036, 0.060, 0.036));
        if (uPbrReady > 0.5) {
          vec3 wn = abs(normalize(vGrWNor));
          vec3 tw = pow(wn, vec3(5.0));
          tw /= max(tw.x + tw.y + tw.z, 1e-4);
          float slopeAmt = 1.0 - wn.y;
          float cliffW = smoothstep(0.32, 0.70, slopeAmt);
          vec3 cliffCol = _grTriAlb(uRockAlb, vGrWPos, tw, 0.0085) * 0.45
                        + _grTriAlb(uRockAlb, vGrWPos + vec3(37.0, 19.0, 53.0), tw, 0.028) * 0.35
                        + _grTriAlb(uRockAlb, vGrWPos + vec3(11.0, 61.0, 23.0), tw, 0.095) * 0.20;
          vec3 screeCol = mix(_grTriAlb(uScreeAlb, vGrWPos, tw, 0.012), _grTriAlb(uScreeAlb, vGrWPos + vec3(29.0, 13.0, 41.0), tw, 0.048), 0.45);
          vec3 rockTex;
          if (uUseGrass > 0.5) {
            float screeW = smoothstep(0.14, 0.42, slopeAmt);
            vec3 grassCol = mix(_grTriAlb(uGrassAlb, vGrWPos, tw, 0.011), _grTriAlb(uGrassAlb, vGrWPos + vec3(19.0, 7.0, 31.0), tw, 0.042), 0.42);
            vec3 texRaw = mix(mix(grassCol, screeCol, screeW), cliffCol, cliffW);
            float tLum = dot(texRaw, vec3(0.299, 0.587, 0.114));
            rockTex = mix(vec3(tLum), texRaw, 0.45);
          } else {
            rockTex = mix(screeCol, cliffCol, cliffW);
          }
          float fineGrit = _grV3n(vGrWPos * 0.20);
          float strata = 0.85 + 0.21 * sin(vGrWPos.y * 0.14 + vGrWPos.x * 0.025 + grCrack * 4.2);
          vec3 ratio = clamp(rockTex / 0.48, 0.42, 1.72);
          float cav = _grTriLin(uRockArh, vGrWPos, tw, 0.024).r;
          vec3 cliffCool = mix(vec3(1.0), vec3(0.92, 0.95, 0.99), cliffW * (1.0 - uUseGrass) * 0.65);
          vec3 grMul = ratio * strata * mix(0.68, 1.18, grCrack) * mix(0.86, 1.12, fineGrit) * mix(0.68, 1.08, cav) * cliffCool;
          // Ease granite darkening cleanly to 0.85x linear (= 0.93x sRGB in Basin_Terrain_Mid) across the outer backed rim
          diffuseColor.rgb *= mix(grMul, vec3(0.85), grEdgeFadeT);
        }
        float grUpWet = step(0.0, vGrWPos.z) * (1.0 - smoothstep(uWetPoolY - 0.2, uWetPoolY + 3.8, vGrWPos.y)) * smoothstep(uWetPoolY - 8.0, uWetPoolY - 3.0, vGrWPos.y);
        float grDnWet = step(vGrWPos.z, 0.0) * (1.0 - smoothstep(uWetTailY - 1.5, uWetTailY + 5.5, vGrWPos.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.52, clamp(max(grUpWet, grDnWet), 0.0, 1.0));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uPbrReady > 0.5) {
          vec3 wn_n = normalize(vGrWNor);
          vec3 tw_n = pow(abs(wn_n), vec3(5.0));
          tw_n /= max(tw_n.x + tw_n.y + tw_n.z, 1e-4);
          float cliffW_n = smoothstep(0.30, 0.70, 1.0 - abs(wn_n.y));
          vec3 p1 = _grTriNor(uRockNor, vGrWPos, tw_n, 0.0085, vec2(0.0));
          vec3 p2 = _grTriNor(uRockNor, vGrWPos, tw_n, 0.028, vec2(0.31, 0.73));
          vec3 ps = _grTriNor(uScreeNor, vGrWPos, tw_n, 0.032, vec2(0.41, 0.23));
          vec3 pg = uUseGrass > 0.5 ? _grTriNor(uGrassNor, vGrWPos, tw_n, 0.028, vec2(0.17, 0.59)) : p2;
          vec3 wPert = mix(mix(ps * 0.75 + p2 * 0.55, pg * 0.65 + ps * 0.65, uUseGrass), p1 * 0.70 + p2 * 0.95, cliffW_n);
          vec3 dH = dFdx(grCrack) * normalize(dFdx(vGrWPos) + 1e-5) + dFdy(grCrack) * normalize(dFdy(vGrWPos) + 1e-5);
          vec3 wNew = normalize(wn_n + wPert * 1.45 - dH * 1.15);
          normal = normalize(mat3(viewMatrix) * wNew);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uPbrReady > 0.5) {
          vec3 wn_r = abs(normalize(vGrWNor));
          vec3 tw_r = pow(wn_r, vec3(4.0));
          tw_r /= max(tw_r.x + tw_r.y + tw_r.z, 1e-4);
          float rghTex = _grTriLin(uRockArh, vGrWPos, tw_r, 0.032).g;
          roughnessFactor = mix(0.84, 0.98, rghTex);
        }
        float grUpW = step(0.0, vGrWPos.z) * (1.0 - smoothstep(uWetPoolY - 0.2, uWetPoolY + 3.5, vGrWPos.y));
        float grDnW = step(vGrWPos.z, 0.0) * (1.0 - smoothstep(uWetTailY - 1.5, uWetTailY + 5.0, vGrWPos.y));
        roughnessFactor = mix(roughnessFactor, 0.30, clamp(max(grUpW, grDnW), 0.0, 1.0));`,
      )
  }
  material.needsUpdate = true
}

/** Distance-attenuated triplanar granite micro-detail for Basin_Terrain_Mid so ±1460 m blends seamlessly with Terrain_FABDEM. */
/**
 * 为高密水下库盆网格（Basin_Bathymetry_HD）注入三向世界坐标 CC0 岩石/砾石 PBR 细节与法线浮雕，
 * 消除远景 2K 贴图近看发糊的“贴纸感”，使其河床岩石质感与局部 1:1 大坝峡谷浑然一体。
 */
function enhanceHdBathymetryPbr(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
) {
  material.roughness = 0.90
  material.metalness = 0.0
  material.customProgramCacheKey = () => 'hd_bathymetry_rock_pbr_v1'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPbrReady = pbr.ready
    shader.uniforms.uRockAlb = { value: pbr.cliffDiff }
    shader.uniforms.uRockNor = { value: pbr.cliffNor }
    shader.uniforms.uScreeAlb = { value: pbr.screeDiff }
    shader.uniforms.uScreeNor = { value: pbr.screeNor }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHdWPos;\nvarying vec3 vHdWNor;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvHdWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvHdWNor = normalize(mat3(modelMatrix) * objectNormal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPbrReady;
        uniform sampler2D uRockAlb, uRockNor, uScreeAlb, uScreeNor;
        varying vec3 vHdWPos, vHdWNor;
        vec3 _hdTriAlb(sampler2D t, vec3 p, vec3 w, float sc) {
          vec3 raw = texture2D(t, p.zy * sc).rgb * w.x + texture2D(t, p.xz * sc).rgb * w.y + texture2D(t, p.xy * sc).rgb * w.z;
          return pow(max(raw, vec3(0.001)), vec3(0.45));
        }
        vec3 _hdTriNor(sampler2D t, vec3 p, vec3 w, float sc, vec2 off) {
          vec3 nx = texture2D(t, p.zy * sc + off).xyz * 2.0 - 1.0;
          vec3 ny = texture2D(t, p.xz * sc + off).xyz * 2.0 - 1.0;
          vec3 nz = texture2D(t, p.xy * sc + off).xyz * 2.0 - 1.0;
          return vec3(0.0, nx.y, nx.x) * w.x + vec3(ny.x, 0.0, ny.y) * w.y + vec3(nz.x, nz.y, 0.0) * w.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float hdCamDist = length(cameraPosition - vHdWPos);
        float hdDetW = 1.0 - smoothstep(4200.0, 26000.0, hdCamDist);
        if (uPbrReady > 0.5 && hdDetW > 0.01) {
          vec3 wn = abs(normalize(vHdWNor));
          vec3 tw = pow(wn, vec3(4.5));
          tw /= max(tw.x + tw.y + tw.z, 1e-4);
          float cliffW = smoothstep(0.18, 0.55, 1.0 - wn.y);
          vec3 rockCol = _hdTriAlb(uRockAlb, vHdWPos, tw, 0.011) * 0.55
                       + _hdTriAlb(uRockAlb, vHdWPos + vec3(23.0, 17.0, 41.0), tw, 0.036) * 0.45;
          vec3 screeCol = _hdTriAlb(uScreeAlb, vHdWPos, tw, 0.018);
          float lum = dot(mix(screeCol, rockCol, cliffW), vec3(0.299, 0.587, 0.114));
          float grain = clamp(0.76 + (lum - 0.42) * 0.95, 0.62, 1.32);
          diffuseColor.rgb *= mix(1.0, grain, hdDetW);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float hdNrmW = 1.0 - smoothstep(3200.0, 18000.0, length(cameraPosition - vHdWPos));
        if (uPbrReady > 0.5 && hdNrmW > 0.02) {
          vec3 wn_n = normalize(vHdWNor);
          vec3 tw_n = pow(abs(wn_n), vec3(4.5));
          tw_n /= max(tw_n.x + tw_n.y + tw_n.z, 1e-4);
          float cliffW_n = smoothstep(0.18, 0.58, 1.0 - abs(wn_n.y));
          vec3 p1 = _hdTriNor(uRockNor, vHdWPos, tw_n, 0.011, vec2(0.0));
          vec3 ps = _hdTriNor(uScreeNor, vHdWPos, tw_n, 0.024, vec2(0.31, 0.67));
          vec3 wNew = normalize(wn_n + mix(ps * 0.60, p1 * 0.85, cliffW_n) * (0.90 * hdNrmW));
          normal = normalize(mat3(viewMatrix) * wNew);
        }`,
      )
  }
  material.needsUpdate = true
}

interface UnifiedBathymetryUniforms {
  readonly waterY: { value: number }
  readonly damMinZ: { value: number }
  readonly overlayMix: { value: number }
  readonly maxDepth: { value: number }
}

/**
 * 统一实时 GPU 水深着色与矢量等深线着色器（同时注入 model.glb 局部大坝地形、Basin_Bathymetry_HD 与 Basin_Terrain_Mid）：
 * 1) 基于真实世界坐标高度实时计算水深 d = uBathWaterY - worldPos.y，彻底消除大坝局部与库区外圈的直线接缝；
 * 2) 保留 100% 真实岩石 PBR 肌理与 3D 山体光影，以克制高级的矿物地质水深过渡取代“卡通蓝白贴图感”；
 * 3) 用屏幕空间微分 fwidth() 绘制任意缩放下均锐利抗锯齿的 10 m / 25 m 矢量等深线与实时联动模拟水位的 0 m 岸线；
 * 4) 正常水面模式下自动退回写实暗湿河床岩色（零干扰线），半透明/隐藏水体模式下流畅展开科学水下库盆视图。
 */
function attachUnifiedBathymetryShader(
  material: THREE.MeshStandardMaterial,
  bath: UnifiedBathymetryUniforms,
  isHdMesh: boolean,
  cacheTag: string,
) {
  const prevCompile = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey?.bind(material)
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : 'std'}_bathv2_${isHdMesh ? 1 : 0}_${cacheTag}`
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer)
    shader.uniforms.uBathWaterY = bath.waterY
    shader.uniforms.uBathDamMinZ = bath.damMinZ
    shader.uniforms.uBathOverlayMix = bath.overlayMix
    shader.uniforms.uBathMaxDepth = bath.maxDepth
    shader.uniforms.uBathIsHdMesh = { value: isHdMesh ? 1.0 : 0.0 }

    if (!shader.vertexShader.includes('varying vec3 vBathWPos;')) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBathWPos;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvBathWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        )
    }
    if (!shader.fragmentShader.includes('uniform float uBathWaterY;')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBathWPos;
        uniform float uBathWaterY;
        uniform float uBathDamMinZ;
        uniform float uBathOverlayMix;
        uniform float uBathMaxDepth;
        uniform float uBathIsHdMesh;`,
      )
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float _bUpGate = uBathIsHdMesh > 0.5 ? 1.0 : smoothstep(uBathDamMinZ - 14.0, uBathDamMinZ + 22.0, vBathWPos.z);
        float _bDepth = uBathWaterY - vBathWPos.y;
        if (_bUpGate > 0.005 && _bDepth > -1.4) {
          float _bD = max(0.0, _bDepth);
          float _bSub = smoothstep(-0.25, 1.15, _bDepth) * _bUpGate;
          float _bWetDark = mix(1.0, 0.58, smoothstep(0.0, 4.2, _bD));
          vec3 _bNaturalRock = diffuseColor.rgb * _bWetDark;

          if (uBathOverlayMix > 0.01) {
            // 线性光空间校准的自然地质矿物水深梯度（与周边 Sentinel-2 实景山体反射率精准匹配，杜绝发白卡通贴纸感）
            float _bLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            float _bTexGrain = mix(
              clamp(_bLum * 1.45 + 0.40, 0.60, 1.24),
              clamp(0.84 + (_bLum - 0.14) * 0.95, 0.72, 1.24),
              smoothstep(4.0, 16.0, _bD)
            );
            float _bDn = clamp(_bD / max(uBathMaxDepth, 60.0), 0.0, 1.0);
            vec3 _cShore = vec3(0.095, 0.090, 0.072);  // 湿润暗岩/消落泥砂（与实景山坡零色差过渡）
            vec3 _cShal  = vec3(0.052, 0.118, 0.142);  // 沉稳矿物岩青
            vec3 _cMid   = vec3(0.024, 0.078, 0.158);  // 深水冰川钴蓝
            vec3 _cDeep  = vec3(0.009, 0.035, 0.096);  // 古河道深峡幽蓝
            vec3 _bPal = mix(_cShore, _cShal, smoothstep(0.0, 0.18, _bDn));
            _bPal = mix(_bPal, _cMid, smoothstep(0.16, 0.52, _bDn));
            _bPal = mix(_bPal, _cDeep, smoothstep(0.48, 0.94, _bDn));
            vec3 _bMineral = _bPal * _bTexGrain;

            // 前 7 m 柔和渐变浸润，让干岸山脊自然沉入水下河床
            float _bTintW = smoothstep(0.0, 7.0, _bD) * 0.88 * uBathOverlayMix * _bUpGate;
            vec3 _bCol = mix(_bNaturalRock, _bMineral, _bTintW);

            // 克制精致的屏幕空间抗锯齿矢量等深线（20 m 细线 + 40 m 主线 + 0 m 实时水位线，线性空间色调不刺眼不糊白）
            float _bFw = max(fwidth(_bDepth), 0.06);
            float _bMinFade = 1.0 - smoothstep(1.8, 4.6, _bFw);
            float _bMajFade = 1.0 - smoothstep(4.8, 12.0, _bFw);
            float _d20 = abs(fract(_bD / 20.0 + 0.5) - 0.5) * 20.0;
            float _d40 = abs(fract(_bD / 40.0 + 0.5) - 0.5) * 40.0;
            float _l20 = (1.0 - smoothstep(0.42 * _bFw, 1.15 * _bFw, _d20)) * 0.22 * _bMinFade * smoothstep(5.0, 12.0, _bD);
            float _l40 = (1.0 - smoothstep(0.50 * _bFw, 1.35 * _bFw, _d40)) * 0.44 * _bMajFade * smoothstep(14.0, 22.0, _bD);
            float _lShore = (1.0 - smoothstep(0.48 * _bFw, 1.40 * _bFw, abs(_bDepth))) * 0.36 * _bMajFade;

            vec3 _isoCol = mix(vec3(0.16, 0.36, 0.46), vec3(0.28, 0.56, 0.68), clamp(_l40 * 2.0, 0.0, 1.0));
            _bCol = mix(_bCol, _isoCol, max(_l20, _l40) * uBathOverlayMix * _bSub);
            _bCol = mix(_bCol, vec3(0.22, 0.48, 0.54), _lShore * uBathOverlayMix * _bUpGate);

            diffuseColor.rgb = mix(diffuseColor.rgb, _bCol, max(_bSub, _lShore * uBathOverlayMix * _bUpGate));
          } else {
            diffuseColor.rgb = mix(diffuseColor.rgb, _bNaturalRock, _bSub);
          }
        }
      }`,
    )
  }
  material.needsUpdate = true
}

/**
 * 为任意山体/库盆 MeshStandardMaterial 注入统一的“三维物理场深蓝雕塑底图”着色器片段：
 * 当 uFieldDarkMode > 0.5 时，将局部精细地形（model.glb）、中环山体（Basin_Terrain_Mid）、
 * 远景全流域（Basin_Terrain_Outer）及高密库盆（Basin_Bathymetry_HD）统一映射到同一套冷蓝灰度反射率，
 * 由真实三维地形法线与光照统一雕刻山脊沟谷，彻底消除局部黑色方补丁与中环矩形色差接缝；
 * 切回关闭（uFieldDarkMode = 0.0）时零开销 100% 还原白天实景贴图与光照。
 */
function attachFieldDarkTerrainShader(
  material: THREE.MeshStandardMaterial,
  fieldDarkModeUniform: { value: number },
  cacheTag: string,
) {
  const prevCompile = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey?.bind(material)
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : 'std'}_fielddark_v2_${cacheTag}`
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile?.(shader, renderer)
    shader.uniforms.uFieldDarkMode = fieldDarkModeUniform
    if (!shader.vertexShader.includes('varying float vFdWorldY;')) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vFdWorldY;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvFdWorldY = (modelMatrix * vec4(transformed, 1.0)).y;',
        )
    }
    if (!shader.fragmentShader.includes('uniform float uFieldDarkMode;')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        '#include <common>\nuniform float uFieldDarkMode;\nvarying float vFdWorldY;',
      )
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (uFieldDarkMode > 0.5) {
        float _fdLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 _fdBase = mix(vec3(0.024, 0.046, 0.078), vec3(0.072, 0.116, 0.168), clamp(_fdLum * 1.12, 0.0, 1.0));
        float _cMinor = abs(fract(vFdWorldY / 50.0 + 0.5) - 0.5) / max(0.001, fwidth(vFdWorldY / 50.0));
        float _cMajor = abs(fract(vFdWorldY / 200.0 + 0.5) - 0.5) / max(0.001, fwidth(vFdWorldY / 200.0));
        float _lineMinor = 1.0 - smoothstep(0.45, 1.25, _cMinor);
        float _lineMajor = 1.0 - smoothstep(0.55, 1.45, _cMajor);
        _fdBase = mix(_fdBase, vec3(0.16, 0.30, 0.42), _lineMinor * 0.13 + _lineMajor * 0.24);
        diffuseColor.rgb = _fdBase;
      }`,
    )
  }
  material.needsUpdate = true
}

function enhanceBasinMidTerrain(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  cfg: RealDemTerrainConfig | undefined,
  poolY: number,
) {
  const useGrass = Boolean(cfg?.useGrassLayer ?? true)
  material.roughness = 0.91
  material.metalness = 0.0
  material.customProgramCacheKey = () => `basin_mid_granite_v3_${useGrass ? 'g' : 'r'}_${poolY}`
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPbrReady = pbr.ready
    shader.uniforms.uRockAlb = { value: pbr.cliffDiff }
    shader.uniforms.uRockNor = { value: pbr.cliffNor }
    shader.uniforms.uRockArh = { value: pbr.cliffArh }
    shader.uniforms.uScreeAlb = { value: pbr.screeDiff }
    shader.uniforms.uScreeNor = { value: pbr.screeNor }
    shader.uniforms.uGrassAlb = { value: pbr.grassDiff }
    shader.uniforms.uGrassNor = { value: pbr.grassNor }
    shader.uniforms.uUseGrass = { value: useGrass ? 1.0 : 0.0 }
    shader.uniforms.uPoolY = { value: poolY }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBmWPos;\nvarying vec3 vBmWNor;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvBmWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvBmWNor = normalize(mat3(modelMatrix) * objectNormal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPbrReady, uUseGrass, uPoolY;
        uniform sampler2D uRockAlb, uRockNor, uRockArh, uScreeAlb, uScreeNor, uGrassAlb, uGrassNor;
        varying vec3 vBmWPos, vBmWNor;
        float _bmH31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
        float _bmV3n(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(_bmH31(i), _bmH31(i+vec3(1,0,0)), f.x), mix(_bmH31(i+vec3(0,1,0)), _bmH31(i+vec3(1,1,0)), f.x), f.y),
            mix(mix(_bmH31(i+vec3(0,0,1)), _bmH31(i+vec3(1,0,1)), f.x), mix(_bmH31(i+vec3(0,1,1)), _bmH31(i+vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        float _bmRidged(vec3 p) {
          float s = 0.0, a = 0.55;
          for (int i = 0; i < 2; i++) { float n = 1.0 - abs(_bmV3n(p) * 2.0 - 1.0); s += n * n * a; p = p * 2.13 + vec3(13.7, 7.1, 19.3); a *= 0.48; }
          return s;
        }
        vec3 _bmTriAlb(sampler2D t, vec3 p, vec3 w, float sc) {
          vec3 raw = texture2D(t, p.zy * sc).rgb * w.x + texture2D(t, p.xz * sc).rgb * w.y + texture2D(t, p.xy * sc).rgb * w.z;
          return pow(max(raw, vec3(0.001)), vec3(0.45));
        }
        vec3 _bmTriLin(sampler2D t, vec3 p, vec3 w, float sc) {
          return texture2D(t, p.zy * sc).rgb * w.x + texture2D(t, p.xz * sc).rgb * w.y + texture2D(t, p.xy * sc).rgb * w.z;
        }
        vec3 _bmTriNor(sampler2D t, vec3 p, vec3 w, float sc, vec2 off) {
          vec3 nx = texture2D(t, p.zy * sc + off).xyz * 2.0 - 1.0;
          vec3 ny = texture2D(t, p.xz * sc + off).xyz * 2.0 - 1.0;
          vec3 nz = texture2D(t, p.xy * sc + off).xyz * 2.0 - 1.0;
          return vec3(0.0, nx.y, nx.x) * w.x + vec3(ny.x, 0.0, ny.y) * w.y + vec3(nz.x, nz.y, 0.0) * w.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float bmCamDist = length(cameraPosition - vBmWPos);
        // Preserve crisp underwater bathymetry contours (below poolY - 2 m); apply subtle stripe-free rock micro-grain on dry Sentinel-2 land
        float bmDryMask = smoothstep(uPoolY - 2.5, uPoolY + 1.5, vBmWPos.y);
        float bmDetailW = (1.0 - smoothstep(4500.0, 22000.0, bmCamDist)) * bmDryMask;
        if (uPbrReady > 0.5 && bmDetailW > 0.01) {
          vec3 wn = abs(normalize(vBmWNor));
          vec3 tw = pow(wn, vec3(5.0));
          tw /= max(tw.x + tw.y + tw.z, 1e-4);
          float slopeAmt = 1.0 - wn.y;
          float cliffW = smoothstep(0.24, 0.62, slopeAmt);
          vec3 cliffCol = _bmTriAlb(uRockAlb, vBmWPos, tw, 0.008) * 0.45
                        + _bmTriAlb(uRockAlb, vBmWPos + vec3(37.0, 19.0, 53.0), tw, 0.026) * 0.35
                        + _bmTriAlb(uRockAlb, vBmWPos + vec3(11.0, 61.0, 23.0), tw, 0.075) * 0.20;
          vec3 screeCol = mix(_bmTriAlb(uScreeAlb, vBmWPos, tw, 0.014), _bmTriAlb(uScreeAlb, vBmWPos + vec3(29.0, 13.0, 41.0), tw, 0.044), 0.45);
          vec3 rockTex = mix(screeCol, cliffCol, cliffW);
          float rLum = dot(rockTex, vec3(0.299, 0.587, 0.114));
          // Pure non-periodic micro-contrast centered at 1.0 (zero contour zebra stripes!)
          float microContrast = clamp(0.82 + (rLum - 0.42) * 0.85, 0.68, 1.26);
          float fineGrit = mix(0.90, 1.10, _bmV3n(vBmWPos * 0.16));
          diffuseColor.rgb *= mix(1.0, microContrast * fineGrit, bmDetailW);
        }
        float bmShoreWet = (1.0 - smoothstep(0.0, 4.2, abs(vBmWPos.y - uPoolY))) * smoothstep(uPoolY - 3.5, uPoolY - 0.2, vBmWPos.y);
        diffuseColor.rgb *= (1.0 - 0.26 * bmShoreWet);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float bmNrmW = (1.0 - smoothstep(3200.0, 16000.0, length(cameraPosition - vBmWPos))) * smoothstep(uPoolY - 2.5, uPoolY + 1.5, vBmWPos.y);
        if (uPbrReady > 0.5 && bmNrmW > 0.02) {
          vec3 wn_n = normalize(vBmWNor);
          vec3 tw_n = pow(abs(wn_n), vec3(5.0));
          tw_n /= max(tw_n.x + tw_n.y + tw_n.z, 1e-4);
          float cliffW_n = smoothstep(0.28, 0.68, 1.0 - abs(wn_n.y));
          vec3 p1 = _bmTriNor(uRockNor, vBmWPos, tw_n, 0.009, vec2(0.0));
          vec3 ps = _bmTriNor(uScreeNor, vBmWPos, tw_n, 0.024, vec2(0.41, 0.23));
          vec3 wPert = mix(ps * 0.65, p1 * 0.85, cliffW_n);
          vec3 wNew = normalize(wn_n + wPert * (0.95 * bmNrmW));
          normal = normalize(mat3(viewMatrix) * wNew);
        }`,
      )
  }
  material.needsUpdate = true
}

function enhanceTerrainKanbula(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  cfg: RealDemTerrainConfig,
  basinBlendHalfExtentM = 0,
  basinRim?: RealDemBasinRimConfig,
) {
  const wetPool = cfg.wetPoolY ?? 130.0
  const wetTail = cfg.wetTailY ?? 10.0
  material.roughness = 0.94
  material.metalness = 0.0
  material.customProgramCacheKey = () => `triplanar_kanbula_${wetPool}_${basinBlendHalfExtentM}`
  material.onBeforeCompile = (shader) => {
    bindBasinRimUniforms(shader.uniforms, basinBlendHalfExtentM, basinRim)
    shader.uniforms.uPbrReady = pbr.ready
    shader.uniforms.uRockAlb = { value: pbr.cliffDiff }
    shader.uniforms.uRockNor = { value: pbr.cliffNor }
    shader.uniforms.uRockArh = { value: pbr.cliffArh }
    shader.uniforms.uScreeAlb = { value: pbr.screeDiff }
    shader.uniforms.uScreeNor = { value: pbr.screeNor }
    shader.uniforms.uWetPoolY = { value: wetPool }
    shader.uniforms.uWetTailY = { value: wetTail }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKbPos;\nvarying vec3 vKbNrm;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvKbPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvKbNrm = normalize(mat3(modelMatrix) * objectNormal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPbrReady;
        uniform sampler2D uRockAlb, uRockNor, uRockArh, uScreeAlb, uScreeNor;
        uniform float uWetPoolY, uWetTailY;
        varying vec3 vKbPos;
        varying vec3 vKbNrm;
        ${BASIN_RIM_CLIP_GLSL}
        float _kbH21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float _kbNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(_kbH21(i), _kbH21(i+vec2(1,0)), f.x), mix(_kbH21(i+vec2(0,1)), _kbH21(i+vec2(1,1)), f.x), f.y); }
        float _kbRidged2(vec2 p){ float a = 1.0 - abs(_kbNoise(p)*2.0 - 1.0); float b = 1.0 - abs(_kbNoise(p*2.17 + vec2(7.3, 3.1))*2.0 - 1.0); return a*0.65 + b*0.35; }
        vec3 _kbTriAlb(sampler2D t, vec3 wp, vec3 wn, float sc){
          vec3 w = pow(abs(wn), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-5);
          vec3 raw = texture2D(t, wp.zy*sc).rgb*w.x + texture2D(t, wp.xz*sc).rgb*w.y + texture2D(t, wp.xy*sc).rgb*w.z;
          return pow(max(raw, vec3(0.001)), vec3(0.45));
        }
        vec3 _kbTriLin(sampler2D t, vec3 wp, vec3 wn, float sc){
          vec3 w = pow(abs(wn), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-5);
          return texture2D(t, wp.zy*sc).rgb*w.x + texture2D(t, wp.xz*sc).rgb*w.y + texture2D(t, wp.xy*sc).rgb*w.z;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float kbRimFadeT = applyBasinRimClip(vKbPos, diffuseColor.rgb);
        vec3 kbWn = normalize(vKbNrm);
        float kbCliffW = smoothstep(0.14, 0.42, 1.0 - clamp(kbWn.y, 0.0, 1.0));
        float kbStrata = sin(vKbPos.y * 0.34 + _kbNoise(vKbPos.xz * 0.018) * 4.5) * 0.5 + 0.5;
        float kbRidge = _kbRidged2(vKbPos.xz * 0.026 + vec2(vKbPos.y * 0.032, -vKbPos.y * 0.014));
        if (uPbrReady > 0.5) {
          vec3 rockFine = _kbTriAlb(uRockAlb, vKbPos, kbWn, 0.095);
          vec3 rockMid = _kbTriAlb(uRockAlb, vKbPos, kbWn, 0.024);
          vec3 pRotA = vec3(vKbPos.x*0.80 - vKbPos.z*0.60, vKbPos.y, vKbPos.x*0.60 + vKbPos.z*0.80);
          vec3 screeLo = mix(_kbTriAlb(uScreeAlb, vKbPos, kbWn, 0.042), _kbTriAlb(uScreeAlb, pRotA + vec3(19.0, 7.0, 31.0), kbWn, 0.019), 0.50);
          vec3 detailAlb = mix(screeLo * 0.62 + rockFine * 0.38, rockFine * 0.52 + rockMid * 0.48, kbCliffW);
          float cragShade = mix(0.64, 1.26, kbRidge) * mix(0.84, 1.14, kbStrata);
          diffuseColor.rgb = mix(diffuseColor.rgb, pow(max(diffuseColor.rgb, vec3(0.02)), vec3(0.80)) * vec3(1.08, 1.04, 0.98), 0.50);
          float detLuma = dot(detailAlb, vec3(0.299, 0.587, 0.114));
          float microMod = mix(0.58, 1.36, clamp((detLuma - 0.14) * 1.95, 0.0, 1.0));
          vec3 rockTint = mix(vec3(0.50, 0.47, 0.43), vec3(0.62, 0.40, 0.31), smoothstep(145.0, 320.0, vKbPos.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, rockTint * microMod, 0.24 * kbCliffW);
          diffuseColor.rgb *= mix(1.0, microMod * cragShade, 0.72 + 0.20 * kbCliffW);
        }
        float kbWetUp = 1.0 - smoothstep(0.0, 4.5, abs(vKbPos.y - uWetPoolY));
        float kbWetDn = step(vKbPos.z, 0.0) * (1.0 - smoothstep(0.0, 4.0, abs(vKbPos.y - uWetTailY)));
        diffuseColor.rgb *= mix(1.0, 0.66, max(kbWetUp * step(0.0, vKbPos.z), kbWetDn));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uPbrReady > 0.5) {
          vec3 arh = _kbTriLin(uRockArh, vKbPos, normalize(vKbNrm), 0.035);
          roughnessFactor = clamp(0.86 + (arh.g - 0.5) * 0.22, 0.80, 0.98);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uPbrReady > 0.5) {
          vec3 wn2 = normalize(vKbNrm);
          float cW = smoothstep(0.14, 0.42, 1.0 - clamp(wn2.y, 0.0, 1.0));
          vec3 nRF = _kbTriLin(uRockNor, vKbPos, wn2, 0.095) * 2.0 - 1.0;
          vec3 nRM = _kbTriLin(uRockNor, vKbPos, wn2, 0.026) * 2.0 - 1.0;
          vec3 pRot = vec3(vKbPos.x*0.80 - vKbPos.z*0.60, vKbPos.y, vKbPos.x*0.60 + vKbPos.z*0.80);
          vec3 nSc = mix(_kbTriLin(uScreeNor, vKbPos, wn2, 0.042), _kbTriLin(uScreeNor, pRot + vec3(19.0, 7.0, 31.0), wn2, 0.019), 0.50) * 2.0 - 1.0;
          vec3 nMix = mix(nSc * 0.75 + nRF * 0.45, nRF * 0.95 + nRM * 0.85, cW);
          float hBump = kbRidge * 0.60 + kbStrata * 0.40;
          vec3 dBump = vec3(dFdx(hBump), dFdy(hBump), 0.0) * (2.4 + 3.6 * cW);
          normal = normalize(normal + vec3(nMix.x * 0.68 - dBump.x, nMix.y * 0.68 - dBump.y, 0.0));
        }`,
      )
  }
  material.needsUpdate = true
}

function enhanceWeatheredConcrete(material: THREE.MeshStandardMaterial, poolY: number, tailY: number) {
  material.roughness = 0.88
  material.metalness = 0.0
  material.customProgramCacheKey = () => `weathered_conc_${poolY}_${tailY}`
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPoolY = { value: poolY }
    shader.uniforms.uTailY = { value: tailY }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCWPos;\nvarying vec3 vCWNor;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvCWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvCWNor = normalize(mat3(modelMatrix) * objectNormal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPoolY, uTailY;
        varying vec3 vCWPos, vCWNor;
        float _ch21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
        float _cvn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(_ch21(i), _ch21(i+vec2(1,0)), u.x), mix(_ch21(i+vec2(0,1)), _ch21(i+vec2(1,1)), u.x), u.y); }
        float _cfbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += _cvn(p) * a; p *= 2.07; a *= 0.5; } return v; }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 cUV = vec2(vCWPos.x + vCWPos.z * 0.7, vCWPos.y);
        float macroAge = _cfbm(cUV * 0.032);
        float microGrit = _cfbm(cUV * 0.35);
        float streak = _cfbm(vec2((vCWPos.x + vCWPos.z) * 0.24, vCWPos.y * 0.025));
        float horizSeam = 1.0 - 0.10 * smoothstep(0.93, 1.0, abs(sin(vCWPos.y * 0.785)));
        float upFace = clamp(vCWNor.y, 0.0, 1.0);
        diffuseColor.rgb *= mix(0.78, 1.08, macroAge) * mix(0.84, 1.06, streak) * mix(0.92, 1.08, microGrit) * horizSeam;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.96, 0.92, 0.84), upFace * 0.30);
        float toeWet = (1.0 - smoothstep(uTailY + 2.0, uTailY + 34.0, vCWPos.y)) * step(vCWPos.z, 2.0);
        float poolBand = 1.0 - smoothstep(0.0, 5.0, abs(vCWPos.y - uPoolY));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62, max(toeWet * 0.68, poolBand * 0.45));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rNoise = _cfbm(vec2(vCWPos.x + vCWPos.z, vCWPos.y) * 0.18);
        roughnessFactor = mix(0.78, 0.96, rNoise);
        float spWetR = (1.0 - smoothstep(uTailY + 2.0, uTailY + 30.0, vCWPos.y)) * step(vCWPos.z, 2.0);
        roughnessFactor = mix(roughnessFactor, 0.28, spWetR * 0.70);`,
      )
  }
  material.needsUpdate = true
}

function enhanceRockfillMaterial(material: THREE.MeshStandardMaterial, pbr: TerrainPbrPack) {
  material.roughness = 0.94
  material.metalness = 0.0
  material.customProgramCacheKey = () => 'rockfill_crushed_v4'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPbrReady = pbr.ready
    shader.uniforms.uRockAlb = { value: pbr.cliffDiff }
    shader.uniforms.uRockNor = { value: pbr.cliffNor }
    shader.uniforms.uScreeAlb = { value: pbr.screeDiff }
    shader.uniforms.uScreeNor = { value: pbr.screeNor }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRFPos;\nvarying vec3 vRFNor;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRFPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRFNor = normalize(mat3(modelMatrix) * objectNormal);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPbrReady;
        uniform sampler2D uRockAlb, uRockNor, uScreeAlb, uScreeNor;
        varying vec3 vRFPos, vRFNor;
        float _rfh(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
        float _rfvn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(_rfh(i), _rfh(i+vec2(1,0)), u.x), mix(_rfh(i+vec2(0,1)), _rfh(i+vec2(1,1)), u.x), u.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uPbrReady > 0.5) {
          vec2 uvA = vec2(vRFPos.x, vRFPos.y * 1.45 - vRFPos.z * 0.45);
          vec3 r1 = pow(max(texture2D(uScreeAlb, uvA * 0.048).rgb, vec3(0.001)), vec3(0.45));
          vec3 r2 = pow(max(texture2D(uRockAlb, uvA * 0.135 + vec2(0.37, 0.19)).rgb, vec3(0.001)), vec3(0.45));
          vec3 r3 = pow(max(texture2D(uScreeAlb, uvA * 0.28 + vec2(0.61, 0.43)).rgb, vec3(0.001)), vec3(0.45));
          vec3 mixR = r1 * 0.45 + r2 * 0.35 + r3 * 0.20;
          float batchVar = 0.84 + 0.30 * _rfvn(uvA * 0.028);
          float liftB = 0.90 + 0.12 * sin(vRFPos.y * 0.92 + _rfvn(uvA * 0.12) * 2.2);
          float lumR = dot(mixR, vec3(0.299, 0.587, 0.114));
          vec3 coolR = mix(vec3(lumR), mixR, 0.42);
          float rubbleC = clamp((lumR - 0.46) * 1.45 + 0.52, 0.24, 0.92);
          diffuseColor.rgb = coolR * vec3(0.58, 0.54, 0.50) * (0.72 + 0.56 * rubbleC) * batchVar * liftB;
          float toeWet = 1.0 - smoothstep(3.0, 14.0, vRFPos.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55, toeWet * 0.7);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uPbrReady > 0.5) {
          vec2 uvN = vec2(vRFPos.x, vRFPos.y * 1.45 - vRFPos.z * 0.45);
          vec3 n1 = texture2D(uScreeNor, uvN * 0.055).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uRockNor, uvN * 0.16 + vec2(0.23, 0.57)).xyz * 2.0 - 1.0;
          vec3 wNew = normalize(normalize(vRFNor) + vec3(n1.x + n2.x * 0.75, n1.y + n2.y * 0.75, 0.0) * 1.35);
          normal = normalize(mat3(viewMatrix) * wNew);
        }`,
      )
  }
  material.needsUpdate = true
}

function createAlpineFoliageSpriteTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)

  let seed = 20261209
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const lobes: readonly [number, number, number, number][] = [
    [0.50, 0.56, 0.30, 0.25],
    [0.29, 0.64, 0.24, 0.20],
    [0.71, 0.63, 0.24, 0.20],
    [0.42, 0.37, 0.21, 0.19],
    [0.60, 0.40, 0.20, 0.18],
  ]

  for (let i = 0; i < 420; i++) {
    const [lx, ly, lrx, lry] = lobes[i % lobes.length]
    const ang = rand() * Math.PI * 2
    const rad = Math.sqrt(rand())
    const x = (lx + Math.cos(ang) * rad * lrx) * size
    const y = (ly + Math.sin(ang) * rad * lry) * size
    const rx = size * (0.024 + rand() * 0.034)
    const ry = rx * (0.58 + rand() * 0.42)
    const rot = (rand() - 0.5) * 3.14

    const heightLight = Math.min(1, Math.max(0, 1.0 - (y / size - 0.14) / 0.78))
    const radialRim = 0.78 + 0.22 * rad
    const shade = Math.min(1, Math.max(0.18, (0.28 + heightLight * 0.62) * radialRim + (rand() - 0.5) * 0.16))
    const r = Math.round(110 * shade + 34)
    const g = Math.round(138 * shade + 44)
    const b = Math.round(84 * shade + 28)
    ctx.fillStyle = `rgba(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)}, 0.94)`
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function buildLushAlpineFoliage(buffer: ArrayBuffer, clock: { value: number }) {
  const raw = new Int16Array(buffer)
  const stride = 7
  const count = Math.floor(raw.length / stride)
  const spriteTex = createAlpineFoliageSpriteTexture()

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const pushCard = (angleY: number, tiltX: number, w: number, h: number, yOff: number) => {
    const base = positions.length / 3
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, angleY, 0, 'YXZ'))
    const corners: [number, number, number, number][] = [
      [-w * 0.5, yOff, 0, 0],
      [w * 0.5, yOff, 1, 0],
      [w * 0.5, yOff + h, 1, 1],
      [-w * 0.5, yOff + h, 0, 1],
    ]
    const v = new THREE.Vector3()
    const n = new THREE.Vector3()
    for (const [lx, ly, u, vt] of corners) {
      v.set(lx, ly, 0).applyQuaternion(q)
      positions.push(v.x, v.y, v.z)
      n.set(v.x * 0.45, Math.max(0.6, v.y * 0.65 + 2.4), v.z * 0.45).normalize()
      normals.push(n.x, n.y, n.z)
      uvs.push(u, vt)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  pushCard(0, 0, 10.6, 6.8, -0.9)
  pushCard(Math.PI / 3, 0, 10.6, 6.8, -0.9)
  pushCard((Math.PI * 2) / 3, 0, 10.6, 6.8, -0.9)
  pushCard(0.4, Math.PI * 0.42, 9.8, 9.2, 1.4)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)

  const mat = new THREE.MeshStandardMaterial({
    map: spriteTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.90,
    metalness: 0.0,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = clock
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayH = max(0.0, position.y) * 0.045;
        vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        transformed.x += sin(uWindTime * 1.45 + instOrigin.x * 0.07 + instOrigin.z * 0.05) * swayH;`,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
      vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      normal = normalize(mix(gl_FrontFacing ? normal : -normal, upView, 0.62));`,
    )
  }

  const mesh = new THREE.InstancedMesh(geo, mat, count)
  mesh.name = 'AlpineFoliage_10k_Instanced'
  mesh.castShadow = false
  mesh.receiveShadow = true
  mesh.userData.partPickThrough = true

  const dummy = new THREE.Object3D()
  const col = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const o = i * stride
    const bx = raw[o] * 0.1
    const by = raw[o + 1] * 0.1
    const bz = raw[o + 2] * 0.1
    const sc = raw[o + 3] * 0.01
    const r = raw[o + 4] / 255
    const g = raw[o + 5] / 255
    const b = raw[o + 6] / 255
    const p = blenderToThree(bx, by, bz)
    dummy.position.set(p.x, p.y - 0.65, p.z)
    dummy.rotation.set(0, ((i * 2.39996) % (Math.PI * 2)), 0)
    const sx = sc * (0.92 + ((i % 7) * 0.04))
    const sy = sc * (0.85 + (((i * 3) % 7) * 0.05))
    dummy.scale.set(sx, sy, sx)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    col.setRGB(Math.min(1, r * 0.88 + 0.16), Math.min(1, g * 1.04 + 0.22), Math.min(1, b * 0.84 + 0.12))
    mesh.setColorAt(i, col)
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  return { mesh, spriteTex }
}

/**
 * Shared GLSL core for BOTH local Water_Upstream_Reflector and full-reservoir Basin_Water_HD / Basin_Reservoir_Water:
 * - Non-periodic rotated multi-scale lacy wavelets & normals (10 m -> 60 km, ZERO orthogonal cross-hatch plaid!)
 * - Identical glacial turquoise absorption, Fresnel, GGX + sparkle specular, interactive click ripples,
 *   and shared single-pass planar reflection (tDiffuse) smoothly fading to analytical sky at >14 km basin altitude.
 */
const unifiedReservoirWaterGLSL = `
  const mat2 uWRotA = mat2( 0.8480, -0.5299,  0.5299,  0.8480);
  const mat2 uWRotB = mat2(-0.3746,  0.9272, -0.9272, -0.3746);
  const mat2 uWRotC = mat2( 0.6293,  0.7771, -0.7771,  0.6293);

  vec3 evalUnifiedReservoirWater(
    vec3 wPos,
    vec4 reflProj,
    float waterDepth,
    float shoreDist,
    float canyonSun,
    float shoreFoamMask,
    float planarReflMix
  ) {
    vec3 toCam = cameraPosition - wPos;
    float dist = length(toCam);
    vec3 V = toCam / max(dist, 0.001);

    float t = time * 0.88;
    vec2 wp = wPos.xz;
    float fineFade = 1.0 - smoothstep(220.0, 1100.0, dist);
    float midFade = 1.0 - smoothstep(750.0, 4200.0, dist);
    float macroFade = smoothstep(320.0, 2600.0, dist) * (1.0 - smoothstep(26000.0, 95000.0, dist));

    vec2 windDir = normalize(vec2(0.34, -0.94));
    float cyc = time * 0.15;

    // 1) Near-to-mid breezy lacy capillary wavelets (active inside 4.2 km)
    float lC = 0.5;
    float lFine = 0.5;
    vec2 lacySlope = vec2(0.0);
    if (midFade > 0.01) {
      float eps = 1.15;
      lC = sampleAdvectedLacy(wp, windDir, 0.082, cyc);
      float lX = sampleAdvectedLacy(wp + vec2(eps, 0.0), windDir, 0.082, cyc);
      float lZ = sampleAdvectedLacy(wp + vec2(0.0, eps), windDir, 0.082, cyc);
      lacySlope = vec2(lC - lX, lC - lZ) * (1.22 * midFade + 0.42 * fineFade);
      if (fineFade > 0.02) {
        lFine = sampleAdvectedLacy(wp * vec2(1.25, 0.88), windDir, 0.195, cyc * 1.40);
      }
    }

    // 2) Reservoir-scale non-periodic organic wind swells (active 0.3 km -> 95 km, ZERO grid plaid!)
    float mC = 0.5;
    vec2 macroSlope = vec2(0.0);
    if (macroFade > 0.01) {
      vec2 wpR1 = uWRotA * wp;
      vec2 wpR2 = uWRotB * wp;
      float mEps = mix(6.0, 24.0, smoothstep(1500.0, 18000.0, dist));
      float m1 = sampleAdvectedLacy(wpR1, windDir, 0.015, cyc * 0.48);
      float m1x = sampleAdvectedLacy(uWRotA * (wp + vec2(mEps, 0.0)), windDir, 0.015, cyc * 0.48);
      float m1z = sampleAdvectedLacy(uWRotA * (wp + vec2(0.0, mEps)), windDir, 0.015, cyc * 0.48);
      float m2 = sampleAdvectedLacy(wpR2, vec2(-windDir.y, windDir.x), 0.0042, cyc * 0.24);
      float m2x = sampleAdvectedLacy(uWRotB * (wp + vec2(mEps * 2.5, 0.0)), vec2(-windDir.y, windDir.x), 0.0042, cyc * 0.24);
      float m2z = sampleAdvectedLacy(uWRotB * (wp + vec2(0.0, mEps * 2.5)), vec2(-windDir.y, windDir.x), 0.0042, cyc * 0.24);
      mC = m1 * 0.62 + m2 * 0.38;
      macroSlope = (vec2(m1 - m1x, m1 - m1z) * 0.52 + vec2(m2 - m2x, m2 - m2z) * 0.36) * macroFade;
    }

    // 3) Rotated non-repeating wave normal octaves (irrational angle ratios eliminate all cross-hatch artifacts)
    vec2 pA = uWRotA * wp;
    vec2 pB = uWRotB * wp;
    vec2 pC = uWRotC * wp;
    vec3 n1 = texture2D(uWaveNormal, pA * 0.017 + vec2(t * 0.048, -t * 0.040)).xyz * 2.0 - 1.0;
    vec3 n2 = texture2D(uWaveNormal, pB * 0.046 + vec2(-t * 0.078, t * 0.062)).xyz * 2.0 - 1.0;
    vec3 n3 = fineFade > 0.02 ? (texture2D(uWaveNormal, pC * 0.128 + vec2(t * 0.120, -t * 0.102)).xyz * 2.0 - 1.0) : vec3(0.0, 0.0, 1.0);
    vec2 rotN1 = n1.xy * uWRotA;
    vec2 rotN2 = n2.xy * uWRotB;
    vec2 rotN3 = n3.xy * uWRotC;

    vec2 interSlope;
    float interFoam;
    float interLift;
    evalInteractiveRipples(wp, time, vec2(0.0), 0.0, interSlope, interFoam, interLift);

    vec2 slopeXZ = rotN1 * (0.20 * midFade + 0.045 * macroFade)
      + rotN2 * (0.22 * midFade)
      + rotN3 * (0.15 * fineFade)
      + lacySlope
      + macroSlope
      + interSlope * 0.82;
    vec3 N = normalize(vec3(slopeXZ.x, 1.0, slopeXZ.y));

    // 4) Clear alpine glacial cyan-turquoise water body (identical across dam forebay and 68 km reservoir)
    float optDepth = max(0.35, waterDepth);
    float shallowT = exp(-optDepth * 0.24);
    float deepT = 1.0 - exp(-optDepth * 0.065);
    vec3 deepGlacial = mix(uDeepCol, vec3(0.020, 0.155, 0.222), 0.50);
    vec3 midGlacial = mix(uShallowCol, vec3(0.088, 0.385, 0.455), 0.52);
    vec3 shallowAqua = vec3(0.195, 0.515, 0.560);

    float nearFacet = mix(lC, lC * 0.64 + lFine * 0.36, fineFade);
    float facetVal = mix(mC, nearFacet, midFade);
    float facetShade = clamp(0.30 + (facetVal - 0.42) * mix(1.05, 1.50, midFade) + rotN1.x * 0.14 * midFade + interLift * 0.42, 0.0, 1.0);
    vec3 bodyCol = mix(deepGlacial, midGlacial, clamp(0.30 + (1.0 - deepT) * 0.38 + facetShade * 0.42, 0.0, 1.0));
    bodyCol = mix(bodyCol, shallowAqua, clamp(shallowT * 0.54, 0.0, 0.60));

    float sunVis = smoothstep(0.35, 1.9, uSunIntensity);
    float sss = pow(clamp(dot(V, -uSunDir + N * 0.45), 0.0, 1.0), 3.0) * (0.14 + facetShade * 0.24) * canyonSun * sunVis;
    bodyCol = bodyCol * (0.54 + 0.52 * canyonSun) * (0.64 + 0.22 * uSunIntensity) + vec3(0.10, 0.34, 0.39) * sss;

    // 5) Unified planar reflection (shared 1024x640 Reflector) blended seamlessly into analytical alpine sky
    float NdotV = max(0.001, dot(N, V));
    float fresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.1);
    vec3 skyFallback = mix(uSkyColor * 0.76, uSkyColor * 1.04, 1.0 - NdotV);
    vec3 mirror = skyFallback;
    if (planarReflMix > 0.01 && reflProj.w > 0.001) {
      vec2 reflBase = reflProj.xy / reflProj.w;
      float reflEdge = smoothstep(0.0, 0.075, min(min(reflBase.x, 1.0 - reflBase.x), min(reflBase.y, 1.0 - reflBase.y)));
      float validMix = reflEdge * planarReflMix;
      if (validMix > 0.005) {
        vec2 distort = slopeXZ * mix(0.15, 0.04, smoothstep(90.0, 1600.0, dist));
        vec2 rUv = clamp(reflBase + distort, vec2(0.004), vec2(0.996));
        vec2 tap = vec2(0.0014, 0.0020);
        vec3 sampledRefl = texture2D(tDiffuse, rUv).rgb * 0.44
          + texture2D(tDiffuse, rUv + vec2(tap.x, 0.0)).rgb * 0.14
          + texture2D(tDiffuse, rUv - vec2(tap.x, 0.0)).rgb * 0.14
          + texture2D(tDiffuse, rUv + vec2(0.0, tap.y)).rgb * 0.14
          + texture2D(tDiffuse, rUv - vec2(0.0, tap.y)).rgb * 0.14;
        mirror = mix(skyFallback, sampledRefl, validMix);
      }
    }

    // 6) Dual-lobe specular: soft GGX sheen + crisp sparkling capillary glints
    vec3 H = normalize(uSunDir + V);
    float NdotH = max(0.0, dot(N, H));
    float rough = mix(0.068, 0.145, clamp(1.0 - fineFade, 0.0, 1.0));
    float a2 = rough * rough * rough * rough;
    float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
    float specGgx = min((a2 / max(0.0001, 3.14159 * denom * denom)) * 0.048, 1.45);
    float specSparkle = pow(NdotH, 240.0) * 0.88 * (0.28 + 0.72 * fineFade);
    float spec = (specGgx + specSparkle) * canyonSun * sunVis;

    // 7) Delicate lacy shoreline lapping froth + interactive hand-stir splash froth
    float shoreFoam = 0.0;
    if (shoreFoamMask > 0.01 && midFade > 0.05) {
      float shoreWarp = (wFbm4(wp * 0.055) - 0.5) * 1.6;
      float effEdge = max(0.0, shoreDist + shoreWarp);
      float validWaterEdge = smoothstep(0.12, 1.35, waterDepth);
      float shoreProximity = (1.0 - smoothstep(0.0, 3.2, effEdge)) * validWaterEdge;
      float lap = sin(effEdge * 2.1 - time * 2.1 + lC * 4.5) * 0.5 + 0.5;
      float shoreLace = mix(lC, lFine, 0.45 * fineFade);
      float shoreErode = smoothstep(0.46, 0.84, shoreLace + (lap - 0.5) * 0.24 + shoreProximity * 0.18);
      shoreFoam = shoreErode * shoreProximity * 0.58 * shoreFoamMask * midFade;
    }
    float touchLace = mix(mC, mix(lC, lFine, 0.45 * fineFade), midFade);
    float touchFoam = interFoam * smoothstep(0.24, 0.76, touchLace + interFoam * 0.45) * 0.78;

    vec3 col = mix(bodyCol, mirror, clamp(0.11 + fresnel * 0.70, 0.0, 0.86));
    col += vec3(0.98, 0.99, 1.0) * spec;
    vec3 foamCol = mix(vec3(0.84, 0.92, 0.95), vec3(0.96, 0.99, 1.0), 0.72 + 0.28 * max(dot(N, uSunDir), 0.0));
    col = mix(col, foamCol * (0.76 + 0.24 * sunVis), clamp(shoreFoam + touchFoam, 0.0, 0.84));
    return col;
  }
`

function makeAlpineReservoirWater(
  geometry: THREE.BufferGeometry,
  height: number,
  clock: { value: number },
  waveNormalTex: THREE.DataTexture,
  waterDataTex: THREE.Texture,
  halfExtentM: number,
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  skyColorUniform: { value: THREE.Color },
  ripplesUniform: { value: THREE.Vector4[] },
  rippleDirsUniform: { value: THREE.Vector2[] },
  planarReflMixUniform: { value: number },
  waterCfg?: RealDemWaterConfig,
) {
  const depthScaleM = waterCfg?.depthScaleM ?? 36.0
  const shallowCol = toVec3(waterCfg?.shallowColor ?? [0.085, 0.285, 0.235])
  const deepCol = toVec3(waterCfg?.deepColor ?? [0.026, 0.115, 0.125])

  const plane = new Reflector(geometry, {
    textureWidth: 1024,
    textureHeight: 640,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        tDiffuse: { value: null },
        color: { value: new THREE.Color() },
        textureMatrix: { value: new THREE.Matrix4() },
        time: clock,
        uWaveNormal: { value: waveNormalTex },
        uWaterData: { value: waterDataTex },
        uHalfExtent: { value: halfExtentM },
        uDepthScale: { value: depthScaleM },
        uShallowCol: { value: shallowCol },
        uDeepCol: { value: deepCol },
        uSunDir: { value: sunDir.clone().normalize() },
        uSunIntensity: sunIntensityUniform,
        uSkyColor: skyColorUniform,
        uRipples: ripplesUniform,
        uRippleDirs: rippleDirsUniform,
        uWaterAlpha: { value: 1.0 },
        uEdgeFadeHalfM: { value: 0.0 },
        uPlanarReflMix: planarReflMixUniform,
      },
      vertexShader: `
        #include <fog_pars_vertex>
        uniform mat4 textureMatrix;
        varying vec3 vWorld;
        varying vec4 vReflected;
        void main() {
          vec4 wPos = modelMatrix * vec4(position, 1.0);
          vWorld = wPos.xyz;
          vReflected = textureMatrix * vec4(position, 1.0);
          vec4 mvPosition = viewMatrix * wPos;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform sampler2D tDiffuse;
        uniform sampler2D uWaveNormal;
        uniform sampler2D uWaterData;
        uniform float uHalfExtent;
        uniform float uDepthScale;
        uniform vec3 uShallowCol;
        uniform vec3 uDeepCol;
        uniform float time;
        uniform vec3 uSunDir;
        uniform float uSunIntensity;
        uniform vec3 uSkyColor;
        uniform float uWaterAlpha;
        uniform float uEdgeFadeHalfM;
        uniform float uPlanarReflMix;
        varying vec3 vWorld;
        varying vec4 vReflected;
        ${lacyWaterGLSL}
        ${interactiveRipplesGLSL}
        ${unifiedReservoirWaterGLSL}

        void main() {
          vec2 mapUv = clamp(vec2((vWorld.x + uHalfExtent) / (2.0 * uHalfExtent), (-vWorld.z + uHalfExtent) / (2.0 * uHalfExtent)), 0.002, 0.998);
          vec3 wData = texture2D(uWaterData, mapUv).rgb;
          float waterDepth = wData.r * uDepthScale;
          float shoreDist = wData.g * 55.0;
          float canyonSun = mix(0.36, 1.0, wData.b);
          float shoreMask = 1.0;

          // Smoothly relax local water-data shadow/depth into the unified full-reservoir state BEFORE alpha feathering
          float edgeAlpha = 1.0;
          if (uEdgeFadeHalfM > 100.0) {
            float wN = (wFbm4(vWorld.xz * 0.0038) - 0.5) * 90.0;
            float maxEdge = max(vWorld.z, abs(vWorld.x)) + wN;
            float relaxT = smoothstep(uEdgeFadeHalfM - 560.0, uEdgeFadeHalfM - 300.0, maxEdge);
            canyonSun = mix(canyonSun, 1.0, relaxT);
            waterDepth = mix(waterDepth, max(waterDepth, 32.0), relaxT);
            shoreMask = 1.0 - relaxT;

            float fadeZ = 1.0 - smoothstep(uEdgeFadeHalfM - 380.0, uEdgeFadeHalfM - 28.0, vWorld.z + wN);
            float fadeX = 1.0 - smoothstep(uEdgeFadeHalfM - 360.0, uEdgeFadeHalfM - 28.0, abs(vWorld.x) + wN);
            edgeAlpha = fadeZ * fadeX;
            if (edgeAlpha < 0.005) discard;
          }

          vec3 col = evalUnifiedReservoirWater(
            vWorld,
            vReflected,
            waterDepth,
            shoreDist,
            canyonSun,
            shoreMask,
            uPlanarReflMix
          );
          gl_FragColor = vec4(col, uWaterAlpha * edgeAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
    },
  })
  plane.rotation.x = -Math.PI / 2
  plane.position.y = height
  // Three.js Reflector deep-clones shader.uniforms internally; rebind live uniforms by reference.
  const waterMat = plane.material as THREE.ShaderMaterial
  waterMat.fog = true
  waterMat.uniforms.time = clock
  waterMat.uniforms.uSunIntensity = sunIntensityUniform
  waterMat.uniforms.uSkyColor = skyColorUniform
  waterMat.uniforms.uRipples = ripplesUniform
  waterMat.uniforms.uRippleDirs = rippleDirsUniform
  waterMat.uniforms.uPlanarReflMix = planarReflMixUniform
  return plane
}

/**
 * Full-reservoir 3D water surface shader running the EXACT SAME unified scene water core as Water_Upstream_Reflector
 * (sharing its single 1024x640 planar Reflector pass, rotated non-grid wavelets, and interactive click ripples)
 * for 100% seamless zero-boundary transition from the dam face to the 68 km reservoir tail with zero extra draw passes.
 */
function makeBasinReservoirWaterMaterial(
  clock: { value: number },
  waveNormalTex: THREE.DataTexture,
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  skyColorUniform: { value: THREE.Color },
  waterAlphaUniform: { value: number },
  sharedReflTexUniform: { value: THREE.Texture | null },
  sharedReflMatrixUniform: { value: THREE.Matrix4 },
  planarReflMixUniform: { value: number },
  ripplesUniform: { value: THREE.Vector4[] },
  rippleDirsUniform: { value: THREE.Vector2[] },
  waterCfg?: RealDemWaterConfig,
) {
  const shallowCol = toVec3(waterCfg?.shallowColor ?? [0.09, 0.44, 0.42])
  const deepCol = toVec3(waterCfg?.deepColor ?? [0.035, 0.24, 0.27])

  return new THREE.ShaderMaterial({
    fog: true,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      tDiffuse: sharedReflTexUniform,
      uWorldReflMatrix: sharedReflMatrixUniform,
      uPlanarReflMix: planarReflMixUniform,
      time: clock,
      uWaveNormal: { value: waveNormalTex },
      uShallowCol: { value: shallowCol },
      uDeepCol: { value: deepCol },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunIntensity: sunIntensityUniform,
      uSkyColor: skyColorUniform,
      uWaterAlpha: waterAlphaUniform,
      uRipples: ripplesUniform,
      uRippleDirs: rippleDirsUniform,
    },
    vertexShader: `
      #include <fog_pars_vertex>
      uniform mat4 uWorldReflMatrix;
      varying vec3 vWorld;
      varying vec4 vReflected;
      varying float vDepthNorm;
      void main() {
        vec4 wPos = modelMatrix * vec4(position, 1.0);
        vWorld = wPos.xyz;
        vReflected = uWorldReflMatrix * wPos;
        // glTF 2.0 flips Blender UV.y -> invert back so 0 = shallow shore, 1 = deepest channel
        vDepthNorm = 1.0 - clamp(uv.y, 0.0, 1.0);
        vec4 mvPosition = viewMatrix * wPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D tDiffuse;
      uniform sampler2D uWaveNormal;
      uniform vec3 uShallowCol;
      uniform vec3 uDeepCol;
      uniform float time;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform vec3 uSkyColor;
      uniform float uWaterAlpha;
      uniform float uPlanarReflMix;
      varying vec3 vWorld;
      varying vec4 vReflected;
      varying float vDepthNorm;
      ${lacyWaterGLSL}
      ${interactiveRipplesGLSL}
      ${unifiedReservoirWaterGLSL}

      void main() {
        // Map normalized reservoir depth to physical optical water depth matching local forebay (~1.2 m shore -> 55 m deep)
        float optDepth = mix(1.4, 58.0, smoothstep(0.0, 0.72, vDepthNorm));
        vec3 col = evalUnifiedReservoirWater(
          vWorld,
          vReflected,
          optDepth,
          28.0,
          1.0,
          0.0,
          uPlanarReflMix
        );
        gl_FragColor = vec4(col, uWaterAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

/** Graded hydrological river-network shader (HydroRIVERS order 3..6) with subtle animated flow pulse & polygon offset. */
function makeBasinRiverNetworkMaterial(clock: { value: number }) {
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: clock,
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying float vChainKm;
      varying float vOrderNorm;
      void main() {
        vChainKm = uv.x;
        // 01_prepare_basin_meshes encodes 1 - orderNorm to compensate glTF UV.y flip -> uv.y == orderNorm
        vOrderNorm = clamp(uv.y, 0.0, 1.0);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time;
      varying float vChainKm;
      varying float vOrderNorm;
      void main() {
        // Harmonized alpine turquoise river-network palette matching unified Basin_Water_HD (zero neon sky-blue clash!)
        vec3 tribCol = vec3(0.055, 0.255, 0.305);
        vec3 midCol = vec3(0.085, 0.365, 0.425);
        vec3 mainCol = vec3(0.125, 0.455, 0.515);
        vec3 baseCol = mix(tribCol, midCol, smoothstep(0.20, 0.62, vOrderNorm));
        baseCol = mix(baseCol, mainCol, smoothstep(0.68, 0.96, vOrderNorm));

        // Gentle downstream hydraulic flow highlight traveling along chainage
        float flowWave = 0.5 + 0.5 * sin(vChainKm * 0.55 - time * 2.0);
        float pulse = mix(0.06, 0.18, smoothstep(0.45, 1.0, vOrderNorm)) * flowWave;
        vec3 col = baseCol * (0.94 + pulse) + vec3(0.06, 0.14, 0.16) * pulse;
        float alpha = mix(0.62, 0.92, smoothstep(0.22, 0.95, vOrderNorm));

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

/** Glowing holographic crystal watershed side wall (Basin_Edge_Skirt): dark geological shadow plinth up close, radiant neon wall at full-basin altitude. */
function makeBasinHoloWallMaterial(
  clock: { value: number },
  camAltUniform: { value: number },
  basinSpanM = 585000,
) {
  const scale = THREE.MathUtils.clamp(basinSpanM / 585000, 0.22, 1.35)
  return new THREE.ShaderMaterial({
    fog: false,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      time: clock,
      uCamAlt: camAltUniform,
      uScale: { value: scale },
    },
    vertexShader: `
      varying vec3 vWorld;
      varying float vChain;
      varying float vWallT;
      void main() {
        vec4 wPos = modelMatrix * vec4(position, 1.0);
        vWorld = wPos.xyz;
        vChain = uv.x;
        // Three.js uv.y=1 at top watershed rim, 0 at bottom base
        vWallT = clamp(uv.y, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wPos;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float uCamAlt;
      uniform float uScale;
      varying vec3 vWorld;
      varying float vChain;
      varying float vWallT;
      void main() {
        // Drive holographic transformation strictly by camera altitude scaled to this basin's physical span
        float holoAmp = smoothstep(55000.0 * uScale, 185000.0 * uScale, uCamAlt);
        float basinBoost = smoothstep(145000.0 * uScale, 320000.0 * uScale, uCamAlt);

        vec3 nearTopRock = vec3(0.028, 0.036, 0.046);
        vec3 nearBotNavy = vec3(0.004, 0.014, 0.034);
        vec3 nearCol = mix(nearBotNavy, nearTopRock, pow(vWallT, 2.2));

        vec3 farCrystal = vec3(0.02, 0.22, 0.44);
        vec3 midCyan = vec3(0.02, 0.66, 0.96);
        vec3 neonCore = vec3(0.55, 0.99, 1.00);

        float rimStart = mix(0.94, 0.78, basinBoost);
        float topRim = pow(smoothstep(rimStart, 1.0, vWallT), 2.2);
        float botRim = pow(smoothstep(0.22, 0.0, vWallT), 2.2) * holoAmp;

        float streak1 = 0.5 + 0.5 * sin(vChain * 1.45 + 0.6);
        float streak2 = 0.5 + 0.5 * sin(vChain * 4.30 - time * 0.45);
        float beam = pow(streak1 * 0.65 + streak2 * 0.35, 2.0);
        float scan = pow(0.5 + 0.5 * sin(vWallT * 14.0 - time * 1.4), 3.0) * 0.22;

        vec3 holoCol = mix(farCrystal, midCyan, (0.18 + 0.48 * beam + scan) * (0.85 + 0.42 * basinBoost));
        float rimStrength = topRim * 1.15 + botRim * 0.80;
        holoCol = mix(holoCol, neonCore * (1.15 + 0.55 * basinBoost), clamp(rimStrength, 0.0, 1.0));

        vec3 col = mix(nearCol, holoCol, holoAmp);

        float distToFrag = length(cameraPosition - vWorld);
        float nearRangeFade = 1.0 - smoothstep(14000.0, 38000.0, distToFrag);
        float nearAlpha = smoothstep(0.0, 0.20, vWallT) * nearRangeFade;
        float farAlpha = clamp((0.48 + 0.52 * vWallT) * 0.62 + topRim * 0.95 + botRim * 0.55, 0.0, 0.96);
        float alpha = mix(nearAlpha, farAlpha, holoAmp);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Upward additive volumetric cyan aurora halo rising along the D8 watershed divide (strictly full-basin altitude). */
function makeBasinGlowCurtainMaterial(
  clock: { value: number },
  camAltUniform: { value: number },
  basinSpanM = 585000,
) {
  const scale = THREE.MathUtils.clamp(basinSpanM / 585000, 0.22, 1.35)
  return new THREE.ShaderMaterial({
    fog: false,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      time: clock,
      uCamAlt: camAltUniform,
      uScale: { value: scale },
    },
    vertexShader: `
      varying vec3 vWorld;
      varying float vChain;
      varying float vCurtainT;
      void main() {
        vec4 wPos = modelMatrix * vec4(position, 1.0);
        vWorld = wPos.xyz;
        vChain = uv.x;
        // Three.js uv.y=0 on ridge rim, uv.y=1 at faded top
        vCurtainT = clamp(uv.y, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wPos;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float uCamAlt;
      uniform float uScale;
      varying vec3 vWorld;
      varying float vChain;
      varying float vCurtainT;
      void main() {
        float vis = smoothstep(75000.0 * uScale, 220000.0 * uScale, uCamAlt);
        if (vis < 0.005) discard;

        float baseFalloff = pow(1.0 - vCurtainT, 2.2);
        float coreLine = pow(1.0 - vCurtainT, 9.5);
        float r1 = 0.5 + 0.5 * sin(vChain * 0.85 + time * 0.25);
        float r2 = 0.5 + 0.5 * sin(vChain * 2.65 - time * 0.40);
        float r3 = 0.5 + 0.5 * sin(vChain * 7.20 + time * 0.65);
        float rays = 0.50 + 0.50 * (r1 * 0.45 + r2 * 0.35 + r3 * 0.20);

        vec3 auraCol = mix(vec3(0.02, 0.72, 1.00), vec3(0.68, 0.99, 1.0), coreLine);
        float intensity = (baseFalloff * 0.68 * rays + coreLine * 1.15) * vis;
        gl_FragColor = vec4(auraCol * intensity, intensity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** 2-triangle futuristic HUD blueprint telemetry grid & concentric radar floor underneath the floating watershed. */
function makeBasinHoloGridMesh(
  clock: { value: number },
  camAltUniform: { value: number },
  centerThree: readonly [number, number] = [155000, 195000],
  basinSpanM = 585000,
) {
  const scale = THREE.MathUtils.clamp(basinSpanM / 585000, 0.22, 1.35)
  const planeSize = Math.max(420000, basinSpanM * 2.8)
  const geo = new THREE.PlaneGeometry(planeSize, planeSize, 1, 1)
  geo.rotateX(-Math.PI / 2)
  const mat = new THREE.ShaderMaterial({
    fog: false,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      time: clock,
      uCamAlt: camAltUniform,
      uScale: { value: scale },
      uCenter: { value: new THREE.Vector2(centerThree[0], centerThree[1]) },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wPos = modelMatrix * vec4(position, 1.0);
        vWorld = wPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * wPos;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float uCamAlt;
      uniform float uScale;
      uniform vec2 uCenter;
      varying vec3 vWorld;
      void main() {
        float vis = smoothstep(65000.0 * uScale, 190000.0 * uScale, uCamAlt);
        if (vis < 0.005) discard;

        vec2 p = vWorld.xz - uCenter;
        float dist = length(p);
        float radialFade = 1.0 - smoothstep(180000.0 * uScale, 620000.0 * uScale, dist);

        float majPitch = 50000.0 * uScale;
        float minPitch = 10000.0 * uScale;
        vec2 gMaj = abs(fract(p / majPitch - 0.5) - 0.5) / max(fwidth(p / majPitch), vec2(0.001));
        float majLine = 1.0 - min(min(gMaj.x, gMaj.y), 1.0);
        vec2 gMin = abs(fract(p / minPitch - 0.5) - 0.5) / max(fwidth(p / minPitch), vec2(0.001));
        float minLine = 1.0 - min(min(gMin.x, gMin.y), 1.0);

        float ringPitch = 120000.0 * uScale;
        float ringDist = abs(fract(dist / ringPitch - 0.5) - 0.5) * ringPitch;
        float rings = (1.0 - smoothstep(0.0, 2400.0 * uScale, ringDist)) * smoothstep(60000.0 * uScale, 100000.0 * uScale, dist);

        float underGlow = exp(-dist / (260000.0 * uScale)) * 0.09;
        float pulse = 0.88 + 0.12 * sin(time * 0.9 - dist * (0.000018 / uScale));

        float alpha = (majLine * 0.14 + minLine * 0.045 + rings * 0.16 + underGlow) * radialFade * vis * pulse;
        vec3 col = vec3(0.04, 0.68, 0.96);
        gl_FragColor = vec4(col * alpha, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'Basin_Holo_Grid'
  mesh.position.set(centerThree[0], -Math.max(2200, basinSpanM * 0.0175), centerThree[1])
  mesh.renderOrder = -2
  mesh.frustumCulled = false
  mesh.userData.partPickThrough = true
  return mesh
}

function createFallbackShoreTexture() {
  const tex = new THREE.DataTexture(new Uint8Array([255, 220, 128, 128]), 1, 1, THREE.RGBAFormat)
  tex.colorSpace = THREE.NoColorSpace
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

function ensureFlowMetaAttribute(geometry: THREE.BufferGeometry, defaultDirX = 0, defaultDirZ = -1) {
  if (geometry.getAttribute('aFlowMeta')) return
  const pos = geometry.getAttribute('position')
  if (!pos) return
  const data = new Float32Array(pos.count * 4)
  for (let i = 0; i < pos.count; i++) {
    const o = i * 4
    data[o] = defaultDirX
    data[o + 1] = defaultDirZ
    data[o + 2] = 0
    data[o + 3] = 0
  }
  geometry.setAttribute('aFlowMeta', new THREE.Float32BufferAttribute(data, 4))
}

function makeDownstreamRiverMaterial(
  clock: { value: number },
  flowPhaseUniform: { value: number },
  flowSpeedUniform: { value: number },
  waveNormalTex: THREE.DataTexture,
  shoreMapTex: THREE.Texture,
  halfExtentM: number,
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  skyColorUniform: { value: THREE.Color },
  dischargeEnergyUniform: { value: number },
  gateImpactsUniform: { value: THREE.Vector4[] },
  gateDirsUniform: { value: THREE.Vector2[] },
  gateCountUniform: { value: number },
  riverRocksUniform: { value: THREE.Vector4[] },
  ripplesUniform: { value: THREE.Vector4[] },
  rippleDirsUniform: { value: THREE.Vector2[] },
  waterCfg?: RealDemWaterConfig,
  tailFadeStartZ = 0,
  isPlungePool = false,
) {
  const plunge = waterCfg?.plungeZoneThree ?? { cx: -12.0, cz: -195.0, rx: 36.0, rz: 45.0 }
  const plunge2 = waterCfg?.secondaryPlungeZoneThree
  const tail = waterCfg?.tailraceZoneThree ?? { cx: 48.0, cz: -176.0, rx: 24.0, rz: 24.0 }
  const riverDark = toVec3(waterCfg?.riverBaseDark ?? [0.055, 0.22, 0.21])
  const riverLight = toVec3(waterCfg?.riverBaseLight ?? [0.14, 0.34, 0.29])

  return new THREE.ShaderMaterial({
    fog: true,
    transparent: tailFadeStartZ < -100,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: clock,
      uFlowPhase: flowPhaseUniform,
      uFlowSpeed: flowSpeedUniform,
      uWaveNormal: { value: waveNormalTex },
      uShoreMap: { value: shoreMapTex },
      uHalfExtent: { value: halfExtentM },
      uTailFadeStartZ: { value: tailFadeStartZ },
      uIsPlungePool: { value: isPlungePool ? 1.0 : 0.0 },
      uHasTailrace: { value: isPlungePool ? 0.0 : 1.0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunIntensity: sunIntensityUniform,
      uSkyColor: skyColorUniform,
      uDischarge: dischargeEnergyUniform,
      uGateImpacts: gateImpactsUniform,
      uGateDirs: gateDirsUniform,
      uGateCount: gateCountUniform,
      uRocks: riverRocksUniform,
      uRipples: ripplesUniform,
      uRippleDirs: rippleDirsUniform,
      uPlunge: { value: new THREE.Vector4(plunge.cx, plunge.cz, plunge.rx, plunge.rz) },
      uPlunge2: { value: new THREE.Vector4(plunge2?.cx ?? 0, plunge2?.cz ?? 0, plunge2?.rx ?? 1, plunge2?.rz ?? 1) },
      uHasPlunge2: { value: plunge2 ? 1.0 : 0.0 },
      uTailrace: { value: new THREE.Vector4(tail.cx, tail.cz, tail.rx, tail.rz) },
      uRiverDark: { value: riverDark },
      uRiverLight: { value: riverLight },
    },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec4 aFlowMeta;
      uniform float uFlowPhase;
      uniform float uFlowSpeed;
      uniform float uDischarge;
      uniform float uIsPlungePool;
      uniform vec4 uTailrace;
      uniform float uHalfExtent;
      uniform sampler2D uShoreMap;
      uniform vec4 uGateImpacts[${MAX_GATE_IMPACTS}];
      uniform vec2 uGateDirs[${MAX_GATE_IMPACTS}];
      uniform float uGateCount;
      uniform vec4 uRocks[${MAX_RIVER_ROCKS}];
      uniform vec4 uPlunge;
      uniform vec4 uPlunge2;
      uniform float uHasPlunge2;

      varying vec3 vWorld;
      varying vec2 vFlowDir;
      varying float vRibbonEdge;
      varying float vImpactZone;
      varying float vImpactRing;
      varying float vTrailEnv;
      varying float vWaveCrest;
      varying vec2 vImpactPush;
      varying float vRockCollar;
      varying float vRockWake;
      varying vec2 vRockDeflect;

      ${lacyWaterGLSL}

      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec2 xz = w.xz;
        // Monotonically integrated phase: strictly forward even when closing gates (never reverses!)
        float t = uFlowPhase;

        vec2 baseDir = length(aFlowMeta.xy) > 0.1 ? normalize(aFlowMeta.xy) : vec2(0.0, -1.0);
        vec2 basePerp = vec2(-baseDir.y, baseDir.x);
        vFlowDir = baseDir;
        vRibbonEdge = aFlowMeta.z;

        // Per-gate plunge boil, concentric outward shock ripples, and downstream aerated plume envelope
        float impactZone = 0.0;
        float impactRing = 0.0;
        float trailEnv = 0.0;
        vec2 impactPush = vec2(0.0);

        for (int i = 0; i < ${MAX_GATE_IMPACTS}; i++) {
          vec4 imp = uGateImpacts[i];
          float open = imp.w;
          if (open <= 0.01 || imp.z <= 0.001) continue;
          vec2 rel = xz - imp.xy;
          float rad = max(imp.z, 9.0);
          float dist = length(rel);
          float zone = exp(-(dist * dist) / (rad * rad * 0.90)) * open;
          float ring = max(0.0, sin(dist * 0.36 - t * 5.2)) * exp(-dist / (rad * 2.55)) * open;
          impactZone = max(impactZone, zone);
          impactRing = max(impactRing, ring);
          if (dist > 0.05) {
            impactPush += (rel / dist) * zone * 0.85;
          }

          vec2 jDir = length(uGateDirs[i]) > 0.1 ? normalize(mix(uGateDirs[i], baseDir, 0.48)) : baseDir;
          vec2 jPerp = vec2(-jDir.y, jDir.x);
          float along = dot(rel, jDir);
          float across = abs(dot(rel, jPerp));
          if (along > -rad * 0.6) {
            float downDist = max(0.0, along + rad * 0.2);
            float spreadW = rad * (1.12 + downDist * 0.011);
            float latMask = smoothstep(spreadW, spreadW * 0.14, across);
            float entryFade = smoothstep(-rad * 0.6, rad * 0.35, along);
            float decay = exp(-downDist * 0.0078);
            trailEnv = max(trailEnv, latMask * entryFade * decay * open);
          }
        }

        // Fallback plunge envelope for scenes using toggle nodes or static spill zones
        if (uGateCount < 0.5 && uDischarge > 0.01) {
          vec2 dp = (xz - uPlunge.xy) / max(uPlunge.zw, vec2(1.0));
          float z1 = exp(-dot(dp, dp)) * uDischarge;
          if (uHasPlunge2 > 0.5) {
            vec2 dp2 = (xz - uPlunge2.xy) / max(uPlunge2.zw, vec2(1.0));
            z1 = max(z1, exp(-dot(dp2, dp2)) * uDischarge);
          }
          impactZone = max(impactZone, z1);
          float d1 = length(xz - uPlunge.xy);
          impactRing = max(impactRing, max(0.0, sin(d1 * 0.30 - t * 4.8)) * exp(-d1 * 0.016) * uDischarge);
        }

        // River boulder potential-flow deflection, upstream bow-wave lift & V-shaped downstream wake
        vec2 deflect = vec2(0.0);
        float rockCollar = 0.0;
        float rockWake = 0.0;
        float bowLift = 0.0;
        float wakeLenFactor = 4.8 + 2.4 * uDischarge;
        float speedSurge = 0.72 + 0.36 * uFlowSpeed;

        for (int i = 0; i < ${MAX_RIVER_ROCKS}; i++) {
          vec4 rk = uRocks[i];
          float rRad = rk.z;
          if (rRad <= 0.001 || rk.w <= 0.5) continue;
          vec2 d = xz - rk.xy;
          float dist = length(d) + 0.001;
          // Project into local curved river flow coordinates (along > 0 is downstream)
          float along = dot(d, baseDir);
          float across = dot(d, basePerp);
          float dirAlong = along / dist;
          float dirAcross = across / dist;

          float infl = smoothstep(rRad * 3.4, rRad * 0.85, dist);
          float sideSign = across >= 0.0 ? 1.0 : -1.0;
          deflect += (basePerp * (dirAcross * 1.15 + sideSign * 0.28) - baseDir * (abs(dirAcross) * 0.22)) * infl;

          // Upstream bow-wave contact collar (dirAlong < 0 faces oncoming current)
          float upstream = smoothstep(0.38, -0.82, dirAlong);
          float ring = smoothstep(rRad + 2.8, rRad * 0.74, dist);
          rockCollar = max(rockCollar, ring * (0.52 + 0.58 * upstream));
          bowLift += ring * upstream * 0.48 * speedSurge;

          // V-shaped downstream wake stretching further as open gates speed up current
          if (along > -rRad * 0.25 && along < rRad * wakeLenFactor) {
            float tDown = clamp((along + rRad * 0.25) / (rRad * (wakeLenFactor + 0.25)), 0.0, 1.0);
            float wakeW = rRad * (0.86 + tDown * 1.12);
            float lat = abs(across);
            float wMask = smoothstep(wakeW, wakeW * 0.14, lat);
            float fade = (1.0 - tDown) * (1.0 - tDown * 0.45);
            rockWake = max(rockWake, wMask * fade * 0.92);
          }
        }

        // Hydropower hydraulic zone gating:
        // Plunge pools (no turbine outlet) stay mirror-calm when all gates are closed;
        // River segments downstream of powerhouse tailrace maintain gentle turbine baseflow.
        float downstreamOfTail = uIsPlungePool > 0.5
          ? 0.0
          : smoothstep(uTailrace.y + uTailrace.w * 1.15, uTailrace.y - uTailrace.w * 0.25, xz.y);
        float gentleBaseV = downstreamOfTail * smoothstep(0.06, 0.24, uFlowSpeed);
        float floodEnergyV = clamp(uDischarge, 0.0, 1.0);
        float rockMotionGain = smoothstep(0.10, 0.45, uFlowSpeed) * (0.16 + 0.84 * floodEnergyV);

        // Bank damping so animated wave heave stays locked seamlessly to rocky shorelines
        vec2 shoreUv = clamp((xz + vec2(uHalfExtent)) / (2.0 * uHalfExtent), 0.002, 0.998);
        float bankDistNorm = texture2D(uShoreMap, shoreUv).r;
        float bankDamp = smoothstep(0.04, 0.26, bankDistNorm) * smoothstep(0.99, 0.72, vRibbonEdge);

        float n1 = wVnoise(xz * 0.055 - baseDir * t * 1.45);
        float n2 = wVnoise(xz * 0.135 - baseDir * t * 2.55 + vec2(3.7, 1.9));
        float boilLift = impactZone * (0.55 + 0.62 * n2) + impactRing * 0.38;
        float waveScale = 0.02 + 0.075 * gentleBaseV + 0.26 * floodEnergyV;
        float riverWave = ((n1 - 0.5) * 0.65 + (n2 - 0.5) * 0.35) * waveScale;
        w.y += (riverWave + boilLift * 0.90 + bowLift * rockMotionGain) * bankDamp;

        vImpactZone = clamp(impactZone, 0.0, 1.25);
        vImpactRing = clamp(impactRing, 0.0, 1.0);
        vTrailEnv = clamp(trailEnv, 0.0, 1.0);
        vImpactPush = impactPush;
        vRockDeflect = deflect * rockMotionGain;
        vRockCollar = clamp(rockCollar * rockMotionGain, 0.0, 1.0);
        vRockWake = clamp(rockWake * rockMotionGain, 0.0, 1.0);
        vWaveCrest = clamp(boilLift * 0.9 + (n1 - 0.5) * (0.12 + 0.78 * floodEnergyV) + bowLift * 0.85 * rockMotionGain, 0.0, 1.5);
        vWorld = w.xyz;

        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time;
      uniform float uFlowPhase;
      uniform float uFlowSpeed;
      uniform sampler2D uWaveNormal;
      uniform sampler2D uShoreMap;
      uniform float uHalfExtent;
      uniform float uTailFadeStartZ;
      uniform float uIsPlungePool;
      uniform float uHasTailrace;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform vec3 uSkyColor;
      uniform float uDischarge;
      uniform vec4 uPlunge;
      uniform vec4 uPlunge2;
      uniform float uHasPlunge2;
      uniform vec4 uTailrace;
      uniform vec3 uRiverDark;
      uniform vec3 uRiverLight;

      varying vec3 vWorld;
      varying vec2 vFlowDir;
      varying float vRibbonEdge;
      varying float vImpactZone;
      varying float vImpactRing;
      varying float vTrailEnv;
      varying float vWaveCrest;
      varying vec2 vImpactPush;
      varying float vRockCollar;
      varying float vRockWake;
      varying vec2 vRockDeflect;

      ${lacyWaterGLSL}
      ${interactiveRipplesGLSL}

      void main() {
        vec2 xz = vWorld.xz;
        vec3 toCam = cameraPosition - vWorld;
        float camDist = length(toCam);
        vec3 V = toCam / max(camDist, 0.001);
        vec3 L = normalize(uSunDir);

        // Distance LOD so wavelets are razor-sharp close up and shimmer-free from 1 km canyon overview
        float fineLod = 1.0 - smoothstep(180.0, 820.0, camDist);
        float midLod = 1.0 - smoothstep(520.0, 1550.0, camDist);

        // Real terrain/pier shoreline distance, depth & away-from-bank potential-flow deflection
        vec2 shoreUv = clamp((xz + vec2(uHalfExtent)) / (2.0 * uHalfExtent), 0.002, 0.998);
        vec4 shoreSample = texture2D(uShoreMap, shoreUv);
        float bankDistNorm = shoreSample.r;
        float depthNorm = shoreSample.g;
        vec2 bankAway = shoreSample.ba * 2.0 - 1.0;
        float nearBank = 1.0 - smoothstep(0.0, 0.30, bankDistNorm);

        vec2 flowDir = normalize(vFlowDir + vImpactPush * 0.75 + vRockDeflect * 0.92 + bankAway * nearBank * 0.42);
        // Hydropower hydraulic zone activity:
        // 1) Pure flood plunge pools (uIsPlungePool > 0.5) stay glassy still at 0/N closed, boiling only when spilling;
        // 2) Downstream river stays calm upstream of powerhouse tailrace and keeps serene low-speed baseflow downstream.
        float downstreamOfTail = uIsPlungePool > 0.5
          ? 0.0
          : smoothstep(uTailrace.y + uTailrace.w * 1.15, uTailrace.y - uTailrace.w * 0.25, xz.y);
        float gentleBase = downstreamOfTail * smoothstep(0.06, 0.24, uFlowSpeed);
        float floodEnergy = clamp(uDischarge, 0.0, 1.0);
        float localEnergy = clamp(max(gentleBase * 0.34, floodEnergy), 0.0, 1.0);
        float calmRippleGain = mix(0.24, 1.0, clamp(gentleBase * 0.46 + floodEnergy * 1.12 + vImpactZone * 1.15, 0.0, 1.0));

        // Strictly monotonic flow phase -> accelerates with open gates, NEVER reverses when closing!
        float cyc = uFlowPhase * 0.44;
        // In calm closed pockets (upstream of tailrace on unified river mesh), damp directional advection cleanly
        float localCyc = mix(time * 0.024, cyc, clamp(uIsPlungePool > 0.5 ? 1.0 : max(downstreamOfTail, smoothstep(0.01, 0.14, floodEnergy)), 0.0, 1.0));

        // 1. Dual-Scale Crisp Sparkling Capillary Ripples (macro canyon wavelets + fine close-up ridges + mipmapped micro-normals)
        float epsMacro = 1.15;
        float mC = sampleAdvectedLacy(xz, flowDir, 0.095, localCyc * 0.85);
        float mX = sampleAdvectedLacy(xz + vec2(epsMacro, 0.0), flowDir, 0.095, localCyc * 0.85);
        float mZ = sampleAdvectedLacy(xz + vec2(0.0, epsMacro), flowDir, 0.095, localCyc * 0.85);

        float epsFine = 0.46;
        float rC = midLod > 0.02 ? sampleAdvectedLacy(xz, flowDir, 0.24, localCyc * 1.12) : mC;
        float rX = fineLod > 0.02 ? sampleAdvectedLacy(xz + vec2(epsFine, 0.0), flowDir, 0.24, localCyc * 1.12) : rC;
        float rZ = fineLod > 0.02 ? sampleAdvectedLacy(xz + vec2(0.0, epsFine), flowDir, 0.24, localCyc * 1.12) : rC;
        float rCombo = mix(mC, mC * 0.48 + rC * 0.52, midLod);

        // Interactive click & hand-stirring water ripples drifting gently with local current speed
        vec2 interSlope;
        float interFoam;
        float interLift;
        float rippleDriftSpeed = 4.8 * uFlowSpeed * (uIsPlungePool > 0.5 ? 1.0 : max(downstreamOfTail, floodEnergy));
        evalInteractiveRipples(xz, time, flowDir, rippleDriftSpeed, interSlope, interFoam, interLift);

        // Dual-phase advected hardware-mipmapped fine wave normals (eliminates far aliasing, boosts crisp sparkle)
        float p0 = fract(localCyc * 1.15);
        float p1 = fract(localCyc * 1.15 + 0.5);
        float pBlend = abs(2.0 * p0 - 1.0);
        vec3 wn0 = texture2D(uWaveNormal, xz * 0.058 - flowDir * p0 * 1.35).xyz * 2.0 - 1.0;
        vec3 wn1 = texture2D(uWaveNormal, xz * 0.058 - flowDir * p1 * 1.35 + vec2(0.37, 0.61)).xyz * 2.0 - 1.0;
        vec3 wnFine0 = texture2D(uWaveNormal, xz * 0.145 - flowDir * p0 * 2.15).xyz * 2.0 - 1.0;
        vec3 wnFine1 = texture2D(uWaveNormal, xz * 0.145 - flowDir * p1 * 2.15 + vec2(0.53, 0.29)).xyz * 2.0 - 1.0;
        vec2 wnMid = mix(wn0.xy, wn1.xy, pBlend);
        vec2 wnFine = mix(wnFine0.xy, wnFine1.xy, pBlend);

        float macroAmp = (2.65 * calmRippleGain) + vImpactZone * 1.4 + vRockCollar * 1.1 + nearBank * 0.35 * localEnergy;
        float fineAmp = (2.15 * calmRippleGain * fineLod) + (vImpactZone * 1.2 + vRockCollar * 0.8) * midLod;
        vec2 slopeXZ = vec2(mC - mX, mC - mZ) * macroAmp
          + vec2(rC - rX, rC - rZ) * fineAmp
          + wnMid * (0.30 * calmRippleGain * midLod)
          + wnFine * (0.24 * calmRippleGain * fineLod)
          + interSlope * 1.35;
        vec3 N = normalize(vec3(slopeXZ.x, 1.0, slopeXZ.y));

        // 2. Luminous Glacial Cyan-Turquoise River Body with High-Contrast Ridge Facets
        float edgeRatio = max(1.0 - smoothstep(0.0, 0.22, bankDistNorm), smoothstep(0.80, 0.99, vRibbonEdge) * 0.42);
        float shallowMask = clamp(smoothstep(0.42, 0.96, edgeRatio) * 0.56 + (1.0 - depthNorm) * 0.16, 0.0, 0.68);
        float bedMottle = wFbm4(xz * 0.030 + vec2(1.3, 2.7));

        vec3 deepGlacial = mix(uRiverDark, vec3(0.014, 0.128, 0.195), 0.62);
        vec3 midTurquoise = mix(uRiverLight, vec3(0.092, 0.365, 0.455), 0.64);
        vec3 shallowTint = vec3(0.195, 0.515, 0.562);

        float facetRaw = clamp(0.22 + (rCombo - 0.37) * 2.05 + wnMid.x * 0.20 + vWaveCrest * 0.28 + interLift * 0.45, 0.0, 1.0);
        float facetShade = mix(0.44 + (rCombo - 0.45) * 0.42, facetRaw, calmRippleGain);
        vec3 waterBody = mix(deepGlacial, midTurquoise, clamp(bedMottle * 0.32 + facetShade * 0.72, 0.0, 1.0));
        waterBody = mix(waterBody, shallowTint, clamp(shallowMask * (0.26 + 0.26 * calmRippleGain) + smoothstep(0.66, 0.90, bedMottle) * 0.14, 0.0, 0.64));

        // Aerated milky-turquoise plume spreading downstream from active spillway plunges & boulder wakes
        float aeration = clamp(vImpactZone * 0.68 + vTrailEnv * 0.62 + vRockWake * 0.38, 0.0, 0.80);
        waterBody = mix(waterBody, vec3(0.28, 0.64, 0.72), aeration * 0.48);

        // Crest subsurface scattering glow
        float sunVis = smoothstep(0.35, 1.9, uSunIntensity);
        float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 3.0) * (0.14 + 0.10 * calmRippleGain + vWaveCrest * 0.50) * (0.45 + 0.55 * sunVis);
        waterBody += vec3(0.10, 0.40, 0.45) * sss * 0.54;

        // 3. High-Contrast Fresnel Reflection & Crisp Sparkling Sun Glints
        vec3 R = reflect(-V, N);
        float NdotV = max(0.001, dot(N, V));
        float fresnel = 0.045 + 0.955 * pow(1.0 - NdotV, 3.6);
        vec3 envReflect = mix(uSkyColor * 0.50, uSkyColor * 1.04, smoothstep(-0.06, 0.48, R.y));

        vec3 H = normalize(L + V);
        float NdotH = max(0.0, dot(N, H));
        float specBroad = pow(NdotH, 48.0) * 0.42;
        float specSharp = pow(NdotH, 220.0) * (0.85 + 1.00 * calmRippleGain) * (0.42 + 0.58 * fineLod);

        vec3 col = mix(waterBody, envReflect, clamp(fresnel * 0.58, 0.0, 0.76));
        col += vec3(0.96, 0.99, 1.0) * (specBroad + specSharp) * sunVis;

        // 4. Six-Layer Crisp Lacy Cellular Foam (strictly energy-gated -> ZERO false whitewater when gates closed!)
        float streakCell = sampleAdvectedLacy(xz, flowDir, 0.13, localCyc * 1.45);
        float lacy = rC * 0.46 + mC * 0.34 + streakCell * 0.20;

        // (a) Boiling whitewater cauldron right at waterfall impact
        float cauldron = smoothstep(0.28, 0.82, vImpactZone * 1.12 + (lacy - 0.44) * 0.90) * smoothstep(0.06, 0.44, vImpactZone);

        // (b) Concentric outward plunge shock ripples
        float shockFoam = smoothstep(0.30, 0.80, vImpactRing * 1.18 + (lacy - 0.46) * 0.86) * smoothstep(0.06, 0.34, vImpactRing) * 0.84;

        // (c) Silky streaky whitewater plumes swept downstream
        float trailFoam = smoothstep(0.46, 0.82, streakCell * 0.58 + lacy * 0.42 + vTrailEnv * 0.36) * vTrailEnv * 0.66;

        // (d) Natural lacy boulder bow-wave collar & trailing V-wake (serene at baseflow, roaring during flood discharge!)
        float rockFoamGate = smoothstep(0.14, 0.55, uFlowSpeed) * (0.14 + 0.86 * floodEnergy);
        float flowBoost = 0.88 + 0.48 * floodEnergy;
        float rockWakeFoam = smoothstep(0.32, 0.78, vRockWake * 1.15 * flowBoost + (lacy - 0.42) * 0.88) * smoothstep(0.05, 0.36, vRockWake) * 0.94 * rockFoamGate;
        float rockCollarFoam = smoothstep(0.34, 0.80, vRockCollar * 1.12 * flowBoost + (lacy - 0.44) * 0.86) * smoothstep(0.08, 0.40, vRockCollar) * 0.96 * rockFoamGate;
        float rockFoam = clamp(rockWakeFoam + rockCollarFoam, 0.0, 0.98);

        // (e) Powerhouse tailrace gentle turbulent shimmer (disabled in closed flood-only plunge pools!)
        vec2 dt = (xz - uTailrace.xy) / max(uTailrace.zw, vec2(1.0));
        float tailZone = exp(-dot(dt, dt)) * uHasTailrace;
        float tailFoam = smoothstep(0.50, 0.85, streakCell * 0.55 + lacy * 0.45 + tailZone * 0.16) * tailZone * (0.15 + 0.26 * floodEnergy);

        // (f) Narrow broken lacy shoreline froth: ZERO on still closed plunge walls, subtle at gentle baseflow, strong during discharge!
        float shoreEnergy = clamp(gentleBase * 0.14 + floodEnergy * 0.92 + vImpactZone * 0.88 + vTrailEnv * 0.72, 0.0, 1.0);
        float bankWarp = (wFbm4(xz * 0.075) - 0.5) * 0.24;
        float shoreProx = 1.0 - smoothstep(0.0, 0.125, bankDistNorm);
        float shoreErode = smoothstep(0.44, 0.80, lacy + shoreProx * 0.24 + bankWarp * 0.42);
        float shoreFoam = shoreErode * shoreProx * 0.68 * shoreEnergy;

        // Mid-channel whitecap flecks (ONLY during active flood discharge) & interactive touch splash foam
        float rapidFlecks = smoothstep(0.66, 0.86, lacy + (rCombo - 0.5) * 0.24 + vWaveCrest * 0.12) * (0.40 * floodEnergy);
        float touchFoam = interFoam * smoothstep(0.20, 0.72, lacy + interFoam * 0.52) * 0.94;

        float totalFoam = clamp(cauldron * 0.98 + shockFoam * 0.74 + trailFoam + rockFoam + tailFoam + shoreFoam + rapidFlecks + touchFoam, 0.0, 0.95);
        float foamLight = (0.76 + 0.24 * max(dot(N, L), 0.0)) * mix(0.72, 1.04, sunVis);
        vec3 foamCol = mix(vec3(0.82, 0.91, 0.95), vec3(0.97, 0.995, 1.0), foamLight);
        col = mix(col, foamCol, totalFoam);

        float tailAlpha = 1.0;
        if (uTailFadeStartZ < -100.0) {
          tailAlpha = smoothstep(uTailFadeStartZ - 210.0, uTailFadeStartZ, vWorld.z);
          if (tailAlpha < 0.01) discard;
        }
        gl_FragColor = vec4(col, tailAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

/**
 * Builds local-XY upstream water geometry where local (worldX, -worldZ, 0) maps via
 * Reflector's `rotation.x = -Math.PI / 2` and `position.y = poolY` to exact world (worldX, poolY, worldZ)
 * with upward normal +Y.
 */
function buildProceduralUpstreamWaterGeo(spec: RealDemProceduralUpstreamWater): THREE.BufferGeometry {
  const segX = 104
  const segZ = 88
  const xMin = spec.centerX - spec.width * 0.5
  const zMin = spec.centerZ - spec.length * 0.5
  const zMax = spec.centerZ + spec.length * 0.5

  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ
    const zEase = spec.kind === 'arch-clipped' ? vz * vz * 0.55 + vz * 0.45 : vz
    for (let ix = 0; ix <= segX; ix++) {
      const ux = ix / segX
      const wx = xMin + ux * spec.width
      let zStart = zMin
      if (spec.kind === 'arch-clipped' && spec.archClip) {
        if (spec.archClip.mode === 'parabola') {
          const { halfSpanX, crownOffsetZ, baseZ } = spec.archClip
          const u = Math.max(-1, Math.min(1, wx / halfSpanX))
          zStart = Math.abs(wx) <= halfSpanX ? crownOffsetZ * (1 - u * u) + baseZ : baseZ
        } else {
          const c = spec.archClip
          const p = Math.max(-c.maxX, Math.min(c.maxX, wx))
          let g = c.zOffset - (c.radius - Math.sqrt(Math.max(c.radius * c.radius - p * p, 1)))
          if (c.blendOutStartX !== undefined && c.blendOutSpanX && c.outerZ !== undefined && Math.abs(wx) > c.blendOutStartX) {
            const m = Math.min(1, (Math.abs(wx) - c.blendOutStartX) / c.blendOutSpanX)
            g = g * (1 - m) + c.outerZ * m
          }
          if (c.extraClearanceZ !== undefined) g += c.extraClearanceZ
          if (c.leftExtraClearanceX !== undefined && c.leftExtraClearanceZ !== undefined && wx < c.leftExtraClearanceX) {
            g += c.leftExtraClearanceZ
          }
          zStart = g
        }
      }
      const wz = zStart + (zMax - zStart) * zEase
      // Local XY -> rotated by -PI/2 around X gives (wx, 0, wz)
      positions.push(wx, -wz, 0)
      uvs.push(ux, vz)
    }
  }
  const stride = segX + 1
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * stride + ix
      const b = a + 1
      const c = a + stride
      const d = c + 1
      // As iz increases, wz increases => local y (-wz) decreases, so (a, c, b) faces +Z (world +Y)
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildProceduralDownstreamWaterMeshes(
  spec: RealDemProceduralDownstreamWater,
  material: THREE.ShaderMaterial,
  plungeMaterial?: THREE.ShaderMaterial,
): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []

  if (spec.kind === 'rect') {
    const geo = new THREE.PlaneGeometry(spec.width ?? 1200, spec.length ?? 1400, 64, 72)
    geo.rotateX(-Math.PI / 2)
    ensureFlowMetaAttribute(geo, 0, -1)
    const mesh = new THREE.Mesh(geo, material)
    mesh.name = 'Water_Downstream_Procedural'
    mesh.position.set(spec.centerX ?? 0, spec.elevationY ?? 0.5, spec.centerZ ?? -750)
    mesh.userData.partPickThrough = true
    meshes.push(mesh)
  } else if (spec.kind === 'ribbon' && spec.centerlineXZ && spec.centerlineXZ.length >= 2) {
    // Subdivide centerline densely (~14 m step) for smooth 3D plunge waves & curved flow tangents
    const rawPts = spec.centerlineXZ
    const densePts: [number, number][] = [[rawPts[0][0], rawPts[0][1]]]
    for (let i = 1; i < rawPts.length; i++) {
      const [x0, z0] = rawPts[i - 1]
      const [x1, z1] = rawPts[i]
      const segLen = Math.hypot(x1 - x0, z1 - z0)
      const subs = Math.max(1, Math.min(14, Math.ceil(segLen / 15)))
      for (let s = 1; s <= subs; s++) {
        const f = s / subs
        densePts.push([x0 + (x1 - x0) * f, z0 + (z1 - z0) * f])
      }
    }
    const pts = densePts
    const nRows = pts.length - 1
    const nCols = 22
    const positions: number[] = []
    const uvs: number[] = []
    const flowMeta: number[] = []
    const indices: number[] = []
    const hwStart = spec.halfWidthStartM ?? 52
    const hwEnd = spec.halfWidthEndM ?? hwStart
    const waveAmp = spec.widthWaveAmpM ?? 0
    const yStart = spec.yStartM ?? 2.0
    const yEnd = spec.yEndM ?? yStart
    let accumLen = 0

    for (let i = 0; i <= nRows; i++) {
      const [cxRaw, cz] = pts[i]
      if (i > 0) accumLen += Math.hypot(cxRaw - pts[i - 1][0], cz - pts[i - 1][1])
      const prev = pts[Math.max(0, i - 1)]
      const next = pts[Math.min(nRows, i + 1)]
      const tx = next[0] - prev[0]
      const tz = next[1] - prev[1]
      const tLen = Math.hypot(tx, tz) || 1
      const fdx = tx / tLen
      const fdz = tz / tLen
      const nx = -fdz
      const nz = fdx
      const frac = i / nRows
      let halfW = THREE.MathUtils.lerp(hwStart, hwEnd, frac) + waveAmp * Math.sin(accumLen * 0.004)
      let cx = cxRaw
      if (spec.coveZone && cz > spec.coveZone.minZ && cz < spec.coveZone.maxZ) {
        halfW += spec.coveZone.extraHalfWidthM
        cx += spec.coveZone.centerShiftX
      }
      const wy = THREE.MathUtils.lerp(yStart, yEnd, frac)
      for (let j = 0; j <= nCols; j++) {
        const u = j / nCols
        const side = u * 2 - 1
        positions.push(cx + nx * halfW * side, wy, cz + nz * halfW * side)
        uvs.push(u, frac)
        flowMeta.push(fdx, fdz, Math.abs(side), accumLen)
      }
    }
    const stride = nCols + 1
    for (let i = 0; i < nRows; i++) {
      for (let j = 0; j < nCols; j++) {
        const a = i * stride + j
        indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setAttribute('aFlowMeta', new THREE.Float32BufferAttribute(flowMeta, 4))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, material)
    mesh.name = 'Water_Downstream_Ribbon'
    mesh.userData.partPickThrough = true
    meshes.push(mesh)
  }

  if (spec.plungePool) {
    const pp = spec.plungePool
    const ppMat = plungeMaterial ?? material
    if (pp.kind === 'rect') {
      const geo = new THREE.PlaneGeometry(pp.width ?? 100, pp.length ?? 220, 32, 48)
      geo.rotateX(-Math.PI / 2)
      ensureFlowMetaAttribute(geo, 0, -1)
      const mesh = new THREE.Mesh(geo, ppMat)
      mesh.name = 'Water_PlungePool_Procedural'
      mesh.position.set(pp.centerX ?? 0, pp.elevationY, pp.centerZ ?? -126)
      mesh.userData.partPickThrough = true
      meshes.push(mesh)
    } else if (pp.kind === 'curved-transition') {
      const rows = 44
      const cols = 18
      const z0 = pp.zStart ?? -188
      const z1 = pp.zEnd ?? -452
      const x0 = pp.xStart ?? -232
      const x1 = pp.xEnd ?? 66
      const hwBase = pp.halfWidthBase ?? 58
      const hwBulge = pp.halfWidthBulge ?? 18
      const positions: number[] = []
      const uvs: number[] = []
      const flowMeta: number[] = []
      const indices: number[] = []
      const centerPts: [number, number][] = []
      for (let r = 0; r <= rows; r++) {
        const l = r / rows
        const wz = THREE.MathUtils.lerp(z0, z1, l)
        const s = l < 0.32 ? 0 : l > 0.96 ? 1 : (() => { const g = (l - 0.32) / 0.64; return g * g * (3 - 2 * g) })()
        const cx = THREE.MathUtils.lerp(x0, x1, s)
        centerPts.push([cx, wz])
      }
      let accumLen = 0
      for (let r = 0; r <= rows; r++) {
        const l = r / rows
        const [cx, wz] = centerPts[r]
        if (r > 0) accumLen += Math.hypot(cx - centerPts[r - 1][0], wz - centerPts[r - 1][1])
        const prev = centerPts[Math.max(0, r - 1)]
        const next = centerPts[Math.min(rows, r + 1)]
        const tx = next[0] - prev[0]
        const tz = next[1] - prev[1]
        const tLen = Math.hypot(tx, tz) || 1
        const fdx = tx / tLen
        const fdz = tz / tLen
        const hw = hwBase + hwBulge * Math.sin(l * Math.PI)
        for (let c = 0; c <= cols; c++) {
          const u = c / cols
          const side = u * 2 - 1
          positions.push(cx + side * hw, pp.elevationY, wz)
          uvs.push(u, l)
          flowMeta.push(fdx, fdz, Math.abs(side), accumLen)
        }
      }
      const stride = cols + 1
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const a = r * stride + c
          indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
        }
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
      geo.setAttribute('aFlowMeta', new THREE.Float32BufferAttribute(flowMeta, 4))
      geo.setIndex(indices)
      geo.computeVertexNormals()
      const mesh = new THREE.Mesh(geo, ppMat)
      mesh.name = 'Water_PlungePool_Transition'
      mesh.userData.partPickThrough = true
      meshes.push(mesh)
    }
  }
  return meshes
}

function makeWorldChuteWaterMaterial(
  clock: { value: number },
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
) {
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: clock,
      openness: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunIntensity: sunIntensityUniform,
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time;
      uniform float openness;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      ${lacyWaterGLSL}
      void main() {
        vec2 flowDir = vec2(0.566, -0.824);
        vec2 perpDir = vec2(0.824, 0.566);
        float along = dot(vWorldPos.xz, flowDir);
        float across = dot(vWorldPos.xz, perpDir);
        float tm = time * 1.25;
        float n1 = wFbm4(vec2(across * 0.48, along * 0.075 - tm * 4.2));
        float n2 = wFbm4(vec2(across * 1.05, along * 0.16 - tm * 6.4));
        float strands = lacyNoise(vec2(across * 0.85, along * 0.12 - tm * 5.1));
        float totalFoam = clamp(smoothstep(0.26, 0.72, n1 * 0.52 + n2 * 0.30 + strands * 0.28), 0.0, 1.0);

        vec3 waterCore = mix(vec3(0.068, 0.285, 0.365), vec3(0.185, 0.525, 0.615), 0.45 + n1 * 0.55);
        vec3 foamWhite = vec3(0.95, 0.99, 1.0);
        vec3 N = normalize(gl_FrontFacing ? vNormal : -vNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float lightScale = mix(0.68, 1.06, smoothstep(0.35, 2.0, uSunIntensity));
        float diff = (0.74 + 0.26 * max(dot(N, L), 0.0)) * lightScale;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4) * 0.26 * lightScale;

        vec3 col = mix(waterCore, foamWhite, totalFoam) * diff + vec3(0.88, 0.97, 1.0) * rim;
        float alpha = mix(0.76, 0.96, totalFoam) * smoothstep(0.02, 0.22, openness);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

function makeDischargeMaterial(
  clock: { value: number },
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  chuteFraction = 0.0,
) {
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: clock,
      openness: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunIntensity: sunIntensityUniform,
      uChuteFrac: { value: chuteFraction },
    },
    vertexShader: `
      #include <fog_pars_vertex>
      uniform float time;
      uniform float openness;
      uniform float uChuteFrac;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float tFall = uv.y;
        float tm = time * 1.30;

        // Rippling falling water ribs & billowing waterfall turbulence swelling toward plunge base
        float rib1 = sin(uv.x * 36.0 + sin(uv.y * 10.0 - tm * 5.2) * 1.40) * 0.44;
        float rib2 = cos(uv.x * 70.0 + tm * 2.4 - uv.y * 18.0) * 0.22;
        float dropWave = sin(tFall * 18.0 - tm * 10.5 + uv.x * 12.0) * 0.56;

        float sideDamp = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
        float inAir = uChuteFrac > 0.05 ? smoothstep(uChuteFrac - 0.04, uChuteFrac + 0.08, tFall) : 1.0;
        float amp = mix(0.26, 1.45, inAir) * (0.28 + 0.90 * tFall) * sideDamp * openness;
        vec3 nLocal = length(normal) > 0.001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
        vec3 displaced = position + nLocal * (rib1 + rib2 + dropWave) * amp;

        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * nLocal);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time;
      uniform float openness;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform float uChuteFrac;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;
      ${lacyWaterGLSL}

      void main() {
        float tFall = vUv.y;
        float tm = time * 1.30;

        // Three-speed vertical silky waterfall ribbons & aerated streaks (luminous cyan-blue core + frothy white silk)
        float fallScroll1 = tm * 3.15;
        float fallScroll2 = tm * 4.85;
        vec2 uvFast = vec2(vUv.x * 13.5, vUv.y * 9.5 - fallScroll1);
        vec2 uvFine = vec2(vUv.x * 26.0, vUv.y * 16.5 - fallScroll2);
        vec2 uvStrand = vec2(vUv.x * 8.0, vUv.y * 4.5 - tm * 2.25);

        float n1 = wFbm4(uvFast);
        float n2 = wFbm4(uvFine);
        float strands = wFbm4(uvStrand);
        float lacyCrest = lacyNoise(vec2(vUv.x * 15.0, vUv.y * 10.5 - fallScroll1 * 1.15));

        // Silky luminous glacial cyan-blue water core + crisp aerated white streaks
        vec3 waterCore = mix(vec3(0.042, 0.235, 0.325), vec3(0.175, 0.525, 0.625), 0.42 + n1 * 0.58);
        vec3 foamWhite = vec3(0.95, 0.99, 1.0);

        float foamRibbon = smoothstep(0.43, 0.78, n1 * 0.50 + n2 * 0.30 + lacyCrest * 0.20 + tFall * 0.16);
        // Extra white aeration at gate crest roll, flip-bucket lip takeoff & dense foamy waterfall plunge base
        float crestWhite = smoothstep(0.12, 0.0, tFall) * 0.36;
        float lipWhite = uChuteFrac > 0.08 ? exp(-pow((tFall - uChuteFrac) * 12.5, 2.0)) * 0.42 : 0.0;
        float baseWhite = smoothstep(0.68, 0.93, tFall) * 0.88;
        float totalFoam = clamp(foamRibbon * 0.72 + crestWhite + lipWhite + baseWhite, 0.0, 0.97);

        vec3 N = normalize(gl_FrontFacing ? vNormal : -vNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float lightScale = mix(0.68, 1.06, smoothstep(0.35, 2.0, uSunIntensity));
        float diff = (0.74 + 0.26 * max(dot(N, L), 0.0)) * lightScale;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4) * 0.30 * lightScale;

        vec3 col = mix(waterCore, foamWhite, totalFoam) * diff + vec3(0.88, 0.97, 1.0) * rim;

        // Organic feathered side edges & runout blend into the boiling plunge pool
        float edgeFade = smoothstep(0.0, 0.11, vUv.x) * smoothstep(1.0, 0.89, vUv.x);
        float strandAlpha = smoothstep(0.16, 0.50, strands + 0.34 * (1.0 - tFall) + totalFoam * 0.52);
        float tailFade = 1.0 - smoothstep(0.82, 1.0, tFall);
        float alpha = clamp(edgeFade * mix(0.76, 0.97, totalFoam) * strandAlpha * tailFade, 0.0, 0.98) * smoothstep(0.02, 0.22, openness);
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

function makeTunnelDischargeJet(
  gate: RealDemGateSpec,
  clock: { value: number },
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  defaultTailY = 0,
) {
  const origin = blenderToThree(gate.portalBlender[0], gate.portalBlender[1], gate.portalBlender[2])
  const launchDir = new THREE.Vector3(gate.jetDirBlender[0], gate.jetDirBlender[2], -gate.jetDirBlender[1]).normalize()
  const v0 = launchDir.clone().multiplyScalar(gate.jetSpeedMps)
  const g = 9.81
  const tailY = gate.landingY ?? defaultTailY
  const disc = v0.y * v0.y + 2 * g * Math.max(0.5, origin.y - (tailY + 0.25))
  const tImpact = (v0.y + Math.sqrt(disc)) / g
  const impactPoint = origin.clone()
    .addScaledVector(v0, tImpact)
    .add(new THREE.Vector3(0, -0.5 * g * tImpact * tImpact, 0))
  impactPoint.y = tailY + 0.35

  const horizFwd = new THREE.Vector3(v0.x, 0, v0.z).normalize()
  const rightVec = new THREE.Vector3(-horizFwd.z, 0, horizFwd.x).normalize()

  const rows = 36
  const cols = 16
  const halfW0 = gate.openingWidthM * 0.42
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    const p = new THREE.Vector3()
    if (v <= 0.78) {
      const t = (v / 0.78) * tImpact
      p.copy(origin).addScaledVector(v0, t)
      p.y -= 0.5 * g * t * t
    } else {
      const uRun = (v - 0.78) / 0.22
      p.copy(impactPoint).addScaledVector(horizFwd, uRun * 26.0)
      p.y = tailY + Math.max(0.18, 0.65 * (1 - uRun))
    }
    const spread = 1.0 + 1.35 * v * v
    const archThick = THREE.MathUtils.lerp(2.2, 0.9, v)
    for (let c = 0; c <= cols; c++) {
      const u = c / cols
      const lat = (u * 2 - 1) * halfW0 * spread
      const dome = Math.sin(u * Math.PI) * archThick
      positions.push(p.x + rightVec.x * lat, p.y + dome, p.z + rightVec.z * lat)
      uvs.push(u, v)
    }
    if (r < rows) {
      const base = r * (cols + 1)
      const next = (r + 1) * (cols + 1)
      for (let c = 0; c < cols; c++) {
        indices.push(base + c, next + c, base + c + 1)
        indices.push(base + c + 1, next + c, next + c + 1)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  const mesh = new THREE.Mesh(geometry, makeDischargeMaterial(clock, sunDir, sunIntensityUniform, 0.0))
  mesh.visible = false
  mesh.renderOrder = 8
  mesh.userData.partPickThrough = true
  return { mesh, impactPoint, horizFwd }
}

/** Aerated cascade flow hugging a concrete spillway/sluice chute down into the stilling basin. */
function makeSpillwayChuteFlow(
  gate: RealDemGateSpec,
  clock: { value: number },
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  defaultTailY = 0,
) {
  const start = blenderToThree(gate.portalBlender[0], gate.portalBlender[1], gate.portalBlender[2])
  const endB = gate.chuteEndBlender ?? [gate.portalBlender[0], gate.portalBlender[1] + 48, 0.2]
  const end = blenderToThree(endB[0], endB[1], endB[2])
  const tailY = gate.landingY ?? defaultTailY

  const horizFwd = new THREE.Vector3(end.x - start.x, 0, end.z - start.z).normalize()
  const rightVec = new THREE.Vector3(-horizFwd.z, 0, horizFwd.x).normalize()

  const rows = 34
  const cols = 16
  const halfW0 = gate.openingWidthM * 0.46
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    const p = new THREE.Vector3()
    if (v <= 0.74) {
      const t = v / 0.74
      p.x = THREE.MathUtils.lerp(start.x, end.x, t)
      p.z = THREE.MathUtils.lerp(start.z, end.z, t)
      // Smooth ogee drop hugging the concrete spillway slope above the concrete floor
      const drop = Math.pow(t, 1.38)
      p.y = THREE.MathUtils.lerp(start.y, end.y + 0.55, drop) + Math.sin(t * Math.PI) * 1.15
    } else {
      const uRun = (v - 0.74) / 0.26
      p.copy(end).addScaledVector(horizFwd, uRun * 26.0)
      p.y = tailY + Math.max(0.32, 0.95 * (1 - uRun * 0.65))
    }
    const spread = 1.0 + 0.26 * Math.max(0, v - 0.62)
    const crestArch = THREE.MathUtils.lerp(1.05, 0.55, v)
    for (let c = 0; c <= cols; c++) {
      const u = c / cols
      const lat = (u * 2 - 1) * halfW0 * spread
      const dome = Math.sin(u * Math.PI) * crestArch
      positions.push(p.x + rightVec.x * lat, p.y + dome, p.z + rightVec.z * lat)
      uvs.push(u, v)
    }
    if (r < rows) {
      const base = r * (cols + 1)
      const next = (r + 1) * (cols + 1)
      for (let c = 0; c < cols; c++) {
        indices.push(base + c, next + c, base + c + 1)
        indices.push(base + c + 1, next + c, next + c + 1)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  const mesh = new THREE.Mesh(geometry, makeDischargeMaterial(clock, sunDir, sunIntensityUniform, 0.74))
  mesh.visible = false
  mesh.renderOrder = 8
  mesh.userData.partPickThrough = true
  return { mesh, impactPoint: end.clone(), horizFwd }
}

/** Two-stage spillway chute + parabolic ski-jump flip-bucket jet (for high-head canyon spillways). */
function makeChuteAndSkiJumpFlow(
  gate: RealDemGateSpec,
  clock: { value: number },
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  defaultTailY = 0,
) {
  const start = blenderToThree(gate.portalBlender[0], gate.portalBlender[1], gate.portalBlender[2])
  const knee = gate.chuteKneeBlender
    ? blenderToThree(gate.chuteKneeBlender[0], gate.chuteKneeBlender[1], gate.chuteKneeBlender[2])
    : null
  const lipB = gate.chuteEndBlender ?? [gate.portalBlender[0], gate.portalBlender[1] + 120, Math.max(15, gate.portalBlender[2] * 0.25)]
  const lip = blenderToThree(lipB[0], lipB[1], lipB[2])
  const launchDir = new THREE.Vector3(gate.jetDirBlender[0], gate.jetDirBlender[2], -gate.jetDirBlender[1]).normalize()
  const v0 = launchDir.clone().multiplyScalar(gate.jetSpeedMps)
  const g = 9.81
  const tailY = gate.landingY ?? defaultTailY
  const disc = v0.y * v0.y + 2 * g * Math.max(0.8, lip.y - (tailY + 0.35))
  const tImpact = (v0.y + Math.sqrt(disc)) / g
  const impactPoint = lip.clone()
    .addScaledVector(v0, tImpact)
    .add(new THREE.Vector3(0, -0.5 * g * tImpact * tImpact, 0))
  impactPoint.y = tailY + 0.4

  const chuteFwd = new THREE.Vector3(lip.x - start.x, 0, lip.z - start.z)
  if (chuteFwd.lengthSq() < 1e-4) chuteFwd.set(0, 0, -1)
  chuteFwd.normalize()
  const chuteRight = new THREE.Vector3(-chuteFwd.z, 0, chuteFwd.x).normalize()
  const jetFwd = new THREE.Vector3(v0.x, 0, v0.z)
  if (jetFwd.lengthSq() < 1e-4) jetFwd.copy(chuteFwd)
  jetFwd.normalize()
  const jetRight = new THREE.Vector3(-jetFwd.z, 0, jetFwd.x).normalize()

  const rows = 64
  const cols = 28
  const halfW0 = gate.openingWidthM * 0.44
  const lipSpread = gate.chuteLipSpread ?? 1.08
  const pEnter = knee ? new THREE.Vector3().lerpVectors(start, knee, 0.86) : null
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const curRight = new THREE.Vector3()

  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    const p = new THREE.Vector3()
    let spread = 1.0
    let arch = 1.15
    let airFrac = 0.0
    if (v <= 0.56) {
      const t = v / 0.56
      if (knee && pEnter) {
        const tFillet = 0.78
        if (t <= tFillet) {
          p.lerpVectors(start, knee, (t / tFillet) * 0.86)
        } else {
          const u = (t - tFillet) / (1 - tFillet)
          const om = 1 - u
          p.set(
            om * om * pEnter.x + 2 * om * u * knee.x + u * u * lip.x,
            om * om * pEnter.y + 2 * om * u * knee.y + u * u * lip.y,
            om * om * pEnter.z + 2 * om * u * knee.z + u * u * lip.z,
          )
        }
        p.y += 1.35
        const sb = THREE.MathUtils.smoothstep(t, 0.54, 0.96)
        spread = THREE.MathUtils.lerp(1.0, lipSpread, sb)
      } else {
        p.lerpVectors(start, lip, t)
        p.y += 1.35 + Math.sin(t * Math.PI) * 0.8
        spread = 1.0 + 0.08 * t
      }
      curRight.copy(chuteRight)
      arch = 1.05
    } else if (v <= 0.90) {
      const fj = (v - 0.56) / 0.34
      airFrac = fj
      const t = fj * tImpact
      p.copy(lip).addScaledVector(v0, t)
      p.y += 1.35 * (1 - fj) - 0.5 * g * t * t
      p.y = Math.max(tailY + 0.25, p.y)
      curRight.copy(chuteRight).lerp(jetRight, Math.min(1, fj * 1.8)).normalize()
      // Volumetric waterfall fan flaring wider & thicker as aerated plume cascades into plunge pool
      spread = lipSpread + 1.42 * Math.pow(fj, 1.30)
      arch = 1.35 + 1.85 * Math.sin(fj * Math.PI * 0.86)
    } else {
      const uRun = (v - 0.90) / 0.10
      airFrac = 1.0 - uRun * 0.7
      p.copy(impactPoint).addScaledVector(jetFwd, uRun * 22.0)
      p.y = tailY + Math.max(0.2, 0.85 * (1 - uRun))
      curRight.copy(jetRight)
      spread = lipSpread + 1.42 + 0.42 * uRun
      arch = 1.25 * (1 - uRun * 0.55)
    }
    for (let c = 0; c <= cols; c++) {
      const u = c / cols
      const side = u * 2 - 1
      const lat = side * halfW0 * spread
      const dome = Math.sin(u * Math.PI) * arch
      // Natural waterfall lip undulation & volumetric curled side skirts during airborne cascade
      const lipWave = (Math.sin(u * Math.PI * 3.0) * 0.58 + Math.cos(u * Math.PI * 7.0) * 0.22) * airFrac
      const sideCurl = -Math.pow(Math.abs(side), 3.0) * 1.75 * airFrac
      const wy = Math.max(tailY + 0.12, p.y + dome + sideCurl)
      positions.push(
        p.x + curRight.x * lat + jetFwd.x * lipWave,
        wy,
        p.z + curRight.z * lat + jetFwd.z * lipWave,
      )
      uvs.push(u, v)
    }
    if (r < rows) {
      const base = r * (cols + 1)
      const next = (r + 1) * (cols + 1)
      for (let c = 0; c < cols; c++) {
        indices.push(base + c, next + c, base + c + 1)
        indices.push(base + c + 1, next + c, next + c + 1)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  const mesh = new THREE.Mesh(geometry, makeDischargeMaterial(clock, sunDir, sunIntensityUniform, 0.56))
  mesh.visible = false
  mesh.renderOrder = 8
  mesh.userData.partPickThrough = true
  return { mesh, impactPoint, horizFwd: jetFwd }
}

/** Dual-kind single-DrawCall plunge spray droplets (aKind=0) + rising mist plumes (aKind=1). */
function makePlungeSpray(
  impactPoint: THREE.Vector3,
  horizFwd: THREE.Vector3,
  openingWidthM: number,
  sunIntensityUniform: { value: number },
  skyColorUniform: { value: THREE.Color },
  pixelRatio: number,
  seedOffset = 0,
) {
  const dropCount = 240
  const mistCount = 95
  const totalP = dropCount + mistCount

  const pPos = new Float32Array(totalP * 3)
  const pVel = new Float32Array(totalP * 3)
  const pLife = new Float32Array(totalP)
  const pMax = new Float32Array(totalP)
  const pSize = new Float32Array(totalP)
  const pAlpha = new Float32Array(totalP)
  const pKind = new Float32Array(totalP)
  const pSeed = new Float32Array(totalP)

  const rightVec = new THREE.Vector3(-horizFwd.z, 0, horizFwd.x).normalize()
  const spreadSpan = Math.max(10, openingWidthM * 1.45)

  let seed = (4819 + seedOffset * 7919) >>> 0
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  function respawnParticle(i: number) {
    const isMist = i >= dropCount
    pKind[i] = isMist ? 1.0 : 0.0
    pSeed[i] = rand() * Math.PI * 2

    const latOff = (rand() - 0.5) * spreadSpan
    const fwdOff = (rand() - 0.35) * (isMist ? 16.0 : 11.0)
    const yOff = isMist ? (1.2 + rand() * 5.5) : (0.4 + rand() * 2.8)

    pPos[i * 3] = impactPoint.x + rightVec.x * latOff + horizFwd.x * fwdOff
    pPos[i * 3 + 1] = impactPoint.y + yOff
    pPos[i * 3 + 2] = impactPoint.z + rightVec.z * latOff + horizFwd.z * fwdOff

    if (isMist) {
      const sideV = (rand() - 0.5) * 9.5
      const fwdV = 6.5 + rand() * 13.5
      pVel[i * 3] = rightVec.x * sideV + horizFwd.x * fwdV
      pVel[i * 3 + 1] = 4.2 + rand() * 7.2
      pVel[i * 3 + 2] = rightVec.z * sideV + horizFwd.z * fwdV
      pMax[i] = 1.85 + rand() * 1.85
      pSize[i] = 15.0 + rand() * 14.0
    } else {
      const burst = 0.72 + rand() * 1.28
      const sideV = (rand() - 0.5) * 16.5 * burst
      const fwdV = (7.5 + rand() * 17.5) * burst
      pVel[i * 3] = rightVec.x * sideV + horizFwd.x * fwdV
      pVel[i * 3 + 1] = (9.5 + rand() * 16.5) * burst
      pVel[i * 3 + 2] = rightVec.z * sideV + horizFwd.z * fwdV
      pMax[i] = 0.72 + rand() * 0.88
      pSize[i] = 1.45 + rand() * 2.15
    }
    pLife[i] = 0
    pAlpha[i] = 0
  }

  // Pre-seed particles along their life arcs so opening a gate bursts immediately with natural volume
  const g = 18.0
  for (let i = 0; i < totalP; i++) {
    respawnParticle(i)
    const preT = rand() * pMax[i]
    pLife[i] = preT
    const isMist = i >= dropCount
    const tn = preT / pMax[i]
    pPos[i * 3] += pVel[i * 3] * preT
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * preT
    if (isMist) {
      pPos[i * 3 + 1] += pVel[i * 3 + 1] * preT * 0.78
      pSize[i] += preT * 6.5
      pAlpha[i] = Math.sin(tn * Math.PI)
    } else {
      pPos[i * 3 + 1] = Math.max(impactPoint.y + 0.2, pPos[i * 3 + 1] + pVel[i * 3 + 1] * preT - 0.5 * g * preT * preT)
      pVel[i * 3 + 1] -= g * preT
      pAlpha[i] = Math.min(1.0, tn * 5.0) * (1.0 - Math.pow(tn, 1.5))
    }
  }

  const geo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage)
  const sizeAttr = new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage)
  const alphaAttr = new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', posAttr)
  geo.setAttribute('aSize', sizeAttr)
  geo.setAttribute('aAlpha', alphaAttr)
  geo.setAttribute('aKind', new THREE.BufferAttribute(pKind, 1))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1))

  const energyUniform = { value: 0 }
  const material = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uEnergy: energyUniform,
      uPixelRatio: { value: pixelRatio },
      uSunIntensity: sunIntensityUniform,
      uSkyColor: skyColorUniform,
    },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute float aSize;
      attribute float aAlpha;
      attribute float aKind;
      attribute float aSeed;
      uniform float uEnergy;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;
      void main() {
        vAlpha = aAlpha * uEnergy;
        vKind = aKind;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(8.0, -mvPosition.z);
        gl_PointSize = clamp((aSize * 600.0 * uPixelRatio) / dist, 1.8 * uPixelRatio, 132.0 * uPixelRatio);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uSunIntensity;
      uniform vec3 uSkyColor;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        if (r > 0.5) discard;
        float c = cos(vSeed), s = sin(vSeed);
        vec2 rp = mat2(c, -s, s, c) * p;
        float lightScale = mix(0.70, 1.05, smoothstep(0.35, 2.0, uSunIntensity));

        if (vKind > 0.5) {
          float wisp = 0.80 + 0.20 * sin(rp.x * 12.0 + vSeed) * cos(rp.y * 12.0 - vSeed);
          float soft = pow(clamp(1.0 - r * 2.0, 0.0, 1.0), 2.15) * wisp;
          vec3 mistCol = mix(uSkyColor * 0.86, vec3(0.93, 0.98, 1.0), 0.72) * lightScale;
          float a = soft * vAlpha * 0.34;
          if (a < 0.004) discard;
          gl_FragColor = vec4(mistCol, a);
        } else {
          float d1 = length(vec2(rp.x * 1.4, rp.y * 0.85));
          float d2 = length(rp - vec2(0.14, 0.10)) * 2.0;
          float bead = clamp(smoothstep(0.36, 0.09, d1) + smoothstep(0.30, 0.08, d2) * 0.60, 0.0, 1.0);
          if (bead < 0.06) discard;
          vec3 dropCol = vec3(0.96, 0.99, 1.0) * lightScale;
          gl_FragColor = vec4(dropCol, bead * vAlpha * 0.86);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })

  const points = new THREE.Points(geo, material)
  points.frustumCulled = false
  points.renderOrder = 9
  points.visible = false

  return {
    points,
    update(dt: number, amount: number) {
      points.visible = amount > 0.05
      if (!points.visible) return
      const energy = THREE.MathUtils.smoothstep(amount, 0.05, 0.82)
      energyUniform.value = energy
      const stepDt = Math.min(Math.max(dt, 0), 0.05)
      if (stepDt <= 0) return

      const speedMul = 0.75 + 0.45 * energy
      for (let i = 0; i < totalP; i++) {
        const isMist = i >= dropCount
        pLife[i] += stepDt * speedMul
        const tn = pLife[i] / pMax[i]
        if (tn >= 1.0 || pPos[i * 3 + 1] < impactPoint.y - 1.2) {
          respawnParticle(i)
          pAlpha[i] = 0.0
        } else {
          pPos[i * 3] += pVel[i * 3] * stepDt
          pPos[i * 3 + 1] += pVel[i * 3 + 1] * stepDt
          pPos[i * 3 + 2] += pVel[i * 3 + 2] * stepDt
          if (isMist) {
            pVel[i * 3 + 1] *= Math.max(0.2, 1.0 - 0.58 * stepDt)
            pSize[i] += stepDt * 6.5
            pAlpha[i] = Math.sin(tn * Math.PI)
          } else {
            pVel[i * 3 + 1] -= g * stepDt
            pAlpha[i] = Math.min(1.0, tn * 5.5) * (1.0 - Math.pow(tn, 1.55))
          }
        }
      }
      posAttr.needsUpdate = true
      sizeAttr.needsUpdate = true
      alphaAttr.needsUpdate = true
    },
  }
}

function liftAbove(height: number, floor: number, transition: number) {
  const deficit = floor - height
  if (deficit > transition) return floor
  const blend = Math.max(0, deficit + transition)
  return height + (blend * blend) / (4 * transition)
}

interface DownstreamShoreResult {
  texture: THREE.DataTexture
  sampleBankDistM(x: number, z: number): number
  sampleWaterY(z: number): number
}

interface TerrainHeightSampler {
  cameraCeiling(x: number, z: number): number
  targetFloor(x: number, z: number): number
  buildDownstreamShoreTexture(
    tailY: number,
    waterlineMeshes?: readonly THREE.Mesh[],
    yEnd?: number,
    zStart?: number,
  ): DownstreamShoreResult
}

function distSqPointToSegment2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const abx = bx - ax
  const abz = bz - az
  const lenSq = abx * abx + abz * abz
  if (lenSq <= 1e-8) {
    const dx = px - ax
    const dz = pz - az
    return dx * dx + dz * dz
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq))
  const dx = px - (ax + abx * t)
  const dz = pz - (az + abz * t)
  return dx * dx + dz * dz
}

function distSqPointToTri2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
) {
  const c1 = (bx - ax) * (pz - az) - (bz - az) * (px - ax)
  const c2 = (cx - bx) * (pz - bz) - (cz - bz) * (px - bx)
  const c3 = (ax - cx) * (pz - cz) - (az - cz) * (px - cx)
  const hasNeg = c1 < 0 || c2 < 0 || c3 < 0
  const hasPos = c1 > 0 || c2 > 0 || c3 > 0
  if (!(hasNeg && hasPos)) return 0
  return Math.min(
    distSqPointToSegment2D(px, pz, ax, az, bx, bz),
    distSqPointToSegment2D(px, pz, bx, bz, cx, cz),
    distSqPointToSegment2D(px, pz, cx, cz, ax, az),
  )
}

function buildTerrainHeightSampler(
  meshes: readonly THREE.Mesh[],
  halfExtent: number,
  gridRes = 400,
): TerrainHeightSampler {
  const maxGrid = new Float32Array(gridRes * gridRes)
  const minGrid = new Float32Array(gridRes * gridRes)
  maxGrid.fill(-Infinity)
  minGrid.fill(Infinity)
  const span = Math.max(1, halfExtent * 2)
  const scale = (gridRes - 1) / span
  const toCell = (v: number) => Math.max(0, Math.min(gridRes - 1, Math.floor((v + halfExtent) * scale)))

  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()

  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false)
    const pos = mesh.geometry.attributes.position
    if (!pos) continue
    const index = mesh.geometry.index
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3)
    const mat = mesh.matrixWorld

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2
      a.fromBufferAttribute(pos, i0).applyMatrix4(mat)
      b.fromBufferAttribute(pos, i1).applyMatrix4(mat)
      c.fromBufferAttribute(pos, i2).applyMatrix4(mat)

      const triMaxY = Math.max(a.y, b.y, c.y)
      const triMinY = Math.min(a.y, b.y, c.y)
      const minX = toCell(Math.min(a.x, b.x, c.x))
      const maxX = toCell(Math.max(a.x, b.x, c.x))
      const minZ = toCell(Math.min(a.z, b.z, c.z))
      const maxZ = toCell(Math.max(a.z, b.z, c.z))

      for (let iz = minZ; iz <= maxZ; iz++) {
        const rowOffset = iz * gridRes
        for (let ix = minX; ix <= maxX; ix++) {
          const idx = rowOffset + ix
          if (triMaxY > maxGrid[idx]) maxGrid[idx] = triMaxY
          if (triMinY < minGrid[idx]) minGrid[idx] = triMinY
        }
      }
    }
  }

  const maxScratch = new Float32Array(maxGrid)
  const minScratch = new Float32Array(minGrid)
  for (let pass = 0; pass < 2; pass++) {
    for (let iz = 0; iz < gridRes; iz++) {
      for (let ix = 0; ix < gridRes; ix++) {
        const idx = iz * gridRes + ix
        if (!Number.isFinite(maxGrid[idx])) {
          let bestMax = -Infinity
          for (let dz = -1; dz <= 1; dz++) {
            const nz = iz + dz
            if (nz < 0 || nz >= gridRes) continue
            for (let dx = -1; dx <= 1; dx++) {
              const nx = ix + dx
              if (nx < 0 || nx >= gridRes) continue
              const val = maxGrid[nz * gridRes + nx]
              if (val > bestMax) bestMax = val
            }
          }
          maxScratch[idx] = bestMax
        }
        if (!Number.isFinite(minGrid[idx])) {
          let bestMin = Infinity
          for (let dz = -1; dz <= 1; dz++) {
            const nz = iz + dz
            if (nz < 0 || nz >= gridRes) continue
            for (let dx = -1; dx <= 1; dx++) {
              const nx = ix + dx
              if (nx < 0 || nx >= gridRes) continue
              const val = minGrid[nz * gridRes + nx]
              if (val < bestMin) bestMin = val
            }
          }
          minScratch[idx] = bestMin
        }
      }
    }
    maxGrid.set(maxScratch)
    minGrid.set(minScratch)
  }

  const sampleMax = (x: number, z: number) => {
    const fx = THREE.MathUtils.clamp((x + halfExtent) * scale, 0, gridRes - 1.0001)
    const fz = THREE.MathUtils.clamp((z + halfExtent) * scale, 0, gridRes - 1.0001)
    const ix = Math.floor(fx)
    const iz = Math.floor(fz)
    const row0 = iz * gridRes
    const row1 = (iz + 1) * gridRes
    const h00 = Number.isFinite(maxGrid[row0 + ix]) ? maxGrid[row0 + ix] : 0
    const h10 = Number.isFinite(maxGrid[row0 + ix + 1]) ? maxGrid[row0 + ix + 1] : h00
    const h01 = Number.isFinite(maxGrid[row1 + ix]) ? maxGrid[row1 + ix] : h00
    const h11 = Number.isFinite(maxGrid[row1 + ix + 1]) ? maxGrid[row1 + ix + 1] : h10
    return Math.max(h00, h10, h01, h11)
  }

  const sampleMin = (x: number, z: number) => {
    const fx = THREE.MathUtils.clamp((x + halfExtent) * scale, 0, gridRes - 1.0001)
    const fz = THREE.MathUtils.clamp((z + halfExtent) * scale, 0, gridRes - 1.0001)
    const ix = Math.floor(fx)
    const iz = Math.floor(fz)
    const u = fx - ix
    const v = fz - iz
    const row0 = iz * gridRes
    const row1 = (iz + 1) * gridRes
    const h00 = Number.isFinite(minGrid[row0 + ix]) ? minGrid[row0 + ix] : 0
    const h10 = Number.isFinite(minGrid[row0 + ix + 1]) ? minGrid[row0 + ix + 1] : h00
    const h01 = Number.isFinite(minGrid[row1 + ix]) ? minGrid[row1 + ix] : h00
    const h11 = Number.isFinite(minGrid[row1 + ix + 1]) ? minGrid[row1 + ix + 1] : h10
    return (h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v
  }

  const ringOffsets: readonly [number, number][] = [
    [0, 0],
    [12, 0], [-12, 0], [0, 12], [0, -12],
    [9, 9], [-9, 9], [9, -9], [-9, -9],
    [20, 0], [-20, 0], [0, 20], [0, -20],
  ]

  return {
    cameraCeiling(x: number, z: number) {
      let peak = -Infinity
      for (const [dx, dz] of ringOffsets) {
        const h = sampleMax(x + dx, z + dz)
        if (h > peak) peak = h
      }
      return peak
    },
    targetFloor: sampleMin,
    buildDownstreamShoreTexture(
      tailY: number,
      waterlineMeshes: readonly THREE.Mesh[] = [],
      yEnd?: number,
      zStart = -40,
    ): DownstreamShoreResult {
      const cellM = span / (gridRes - 1)
      const invScale = 1 / scale
      const hasSlope = yEnd !== undefined && Math.abs(yEnd - tailY) > 0.01
      const zSpan = Math.max(1, zStart - -halfExtent)
      const waterYAtZ = (wz: number) => {
        if (!hasSlope || wz >= zStart) return tailY
        const f = THREE.MathUtils.clamp((zStart - wz) / zSpan, 0, 1)
        return tailY + (yEnd! - tailY) * f
      }

      // Exact 2D triangle-footprint rasterization (eliminates AABB diagonal white-triangle artifacts!)
      const bankMask = new Uint8Array(gridRes * gridRes)
      const hitRadSq = (cellM * 0.68) * (cellM * 0.68)
      const va = new THREE.Vector3()
      const vb = new THREE.Vector3()
      const vc = new THREE.Vector3()

      // 1) Mark waterline piers, walls & quays strictly along their real 2D triangle footprints
      for (const mesh of waterlineMeshes) {
        mesh.updateWorldMatrix(true, false)
        const pos = mesh.geometry.attributes.position
        if (!pos) continue
        const index = mesh.geometry.index
        const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3)
        const mat = mesh.matrixWorld
        for (let t = 0; t < triCount; t++) {
          const i0 = index ? index.getX(t * 3) : t * 3
          const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1
          const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2
          va.fromBufferAttribute(pos, i0).applyMatrix4(mat)
          vb.fromBufferAttribute(pos, i1).applyMatrix4(mat)
          vc.fromBufferAttribute(pos, i2).applyMatrix4(mat)
          const avgZ = (va.z + vb.z + vc.z) / 3
          if (avgZ > 45) continue
          const localY = waterYAtZ(avgZ)
          const triMinY = Math.min(va.y, vb.y, vc.y)
          const triMaxY = Math.max(va.y, vb.y, vc.y)
          // Only mark piers, walls & quays piercing the tailwater surface (ignore high overhead bridges)
          if (triMinY > localY + 3.2 || triMaxY < localY + 0.95) continue
          const minX = toCell(Math.min(va.x, vb.x, vc.x) - cellM * 0.6)
          const maxX = toCell(Math.max(va.x, vb.x, vc.x) + cellM * 0.6)
          const minZ = toCell(Math.min(va.z, vb.z, vc.z) - cellM * 0.6)
          const maxZ = toCell(Math.max(va.z, vb.z, vc.z) + cellM * 0.6)
          for (let iz = minZ; iz <= maxZ; iz++) {
            const cz = -halfExtent + (iz + 0.5) * invScale
            const row = iz * gridRes
            for (let ix = minX; ix <= maxX; ix++) {
              if (bankMask[row + ix]) continue
              const cx = -halfExtent + (ix + 0.5) * invScale
              if (distSqPointToTri2D(cx, cz, va.x, va.z, vb.x, vb.z, vc.x, vc.z) <= hitRadSq) {
                bankMask[row + ix] = 1
              }
            }
          }
        }
      }

      // 2) Mark canyon terrain banks using exact barycentric elevation (no coarse diagonal AABB bleed!)
      for (const mesh of meshes) {
        mesh.updateWorldMatrix(true, false)
        const pos = mesh.geometry.attributes.position
        if (!pos) continue
        const index = mesh.geometry.index
        const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3)
        const mat = mesh.matrixWorld
        for (let t = 0; t < triCount; t++) {
          const i0 = index ? index.getX(t * 3) : t * 3
          const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1
          const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2
          va.fromBufferAttribute(pos, i0).applyMatrix4(mat)
          vb.fromBufferAttribute(pos, i1).applyMatrix4(mat)
          vc.fromBufferAttribute(pos, i2).applyMatrix4(mat)
          const avgZ = (va.z + vb.z + vc.z) / 3
          if (avgZ > 55) continue
          const localY = waterYAtZ(avgZ)
          if (Math.max(va.y, vb.y, vc.y) <= localY + 1.05) continue
          const minX = toCell(Math.min(va.x, vb.x, vc.x))
          const maxX = toCell(Math.max(va.x, vb.x, vc.x))
          const minZ = toCell(Math.min(va.z, vb.z, vc.z))
          const maxZ = toCell(Math.max(va.z, vb.z, vc.z))
          const denom = (vb.z - vc.z) * (va.x - vc.x) + (vc.x - vb.x) * (va.z - vc.z)
          const invDenom = Math.abs(denom) > 1e-6 ? 1 / denom : 0
          for (let iz = minZ; iz <= maxZ; iz++) {
            const cz = -halfExtent + (iz + 0.5) * invScale
            const row = iz * gridRes
            for (let ix = minX; ix <= maxX; ix++) {
              if (bankMask[row + ix]) continue
              const cx = -halfExtent + (ix + 0.5) * invScale
              if (invDenom !== 0) {
                const w0 = ((vb.z - vc.z) * (cx - vc.x) + (vc.x - vb.x) * (cz - vc.z)) * invDenom
                const w1 = ((vc.z - va.z) * (cx - vc.x) + (va.x - vc.x) * (cz - vc.z)) * invDenom
                const w2 = 1 - w0 - w1
                if (w0 >= -0.04 && w1 >= -0.04 && w2 >= -0.04) {
                  const yHere = w0 * va.y + w1 * vb.y + w2 * vc.y
                  if (yHere > localY + 1.05) bankMask[row + ix] = 1
                }
              } else if (distSqPointToTri2D(cx, cz, va.x, va.z, vb.x, vb.z, vc.x, vc.z) <= hitRadSq) {
                bankMask[row + ix] = 1
              }
            }
          }
        }
      }

      const INF = 1e4
      const distCells = new Float32Array(gridRes * gridRes)
      for (let idx = 0; idx < distCells.length; idx++) {
        distCells[idx] = bankMask[idx] === 1 ? 0 : INF
      }

      // Fast 2-pass Chamfer Euclidean distance transform (forward + backward)
      const diag = 1.41421356
      for (let iz = 0; iz < gridRes; iz++) {
        const row = iz * gridRes
        const prevRow = (iz - 1) * gridRes
        for (let ix = 0; ix < gridRes; ix++) {
          let d = distCells[row + ix]
          if (d === 0) continue
          if (ix > 0) d = Math.min(d, distCells[row + ix - 1] + 1)
          if (iz > 0) {
            d = Math.min(d, distCells[prevRow + ix] + 1)
            if (ix > 0) d = Math.min(d, distCells[prevRow + ix - 1] + diag)
            if (ix + 1 < gridRes) d = Math.min(d, distCells[prevRow + ix + 1] + diag)
          }
          distCells[row + ix] = d
        }
      }
      for (let iz = gridRes - 1; iz >= 0; iz--) {
        const row = iz * gridRes
        const nextRow = (iz + 1) * gridRes
        for (let ix = gridRes - 1; ix >= 0; ix--) {
          let d = distCells[row + ix]
          if (d === 0) continue
          if (ix + 1 < gridRes) d = Math.min(d, distCells[row + ix + 1] + 1)
          if (iz + 1 < gridRes) {
            d = Math.min(d, distCells[nextRow + ix] + 1)
            if (ix > 0) d = Math.min(d, distCells[nextRow + ix - 1] + diag)
            if (ix + 1 < gridRes) d = Math.min(d, distCells[nextRow + ix + 1] + diag)
          }
          distCells[row + ix] = d
        }
      }

      const rgba = new Uint8Array(gridRes * gridRes * 4)
      for (let iz = 0; iz < gridRes; iz++) {
        const wz = -halfExtent + (iz + 0.5) * invScale
        const localY = waterYAtZ(wz)
        const row = iz * gridRes
        const rowPrev = Math.max(0, iz - 1) * gridRes
        const rowNext = Math.min(gridRes - 1, iz + 1) * gridRes
        for (let ix = 0; ix < gridRes; ix++) {
          const idx = row + ix
          const bankDistM = distCells[idx] * cellM
          const hMin = Number.isFinite(minGrid[idx]) ? minGrid[idx] : localY - 6
          const depthNorm = THREE.MathUtils.clamp((localY - hMin) / 10.0, 0, 1)

          const xPrev = Math.max(0, ix - 1)
          const xNext = Math.min(gridRes - 1, ix + 1)
          let gx = distCells[row + xNext] - distCells[row + xPrev]
          let gz = distCells[rowNext + ix] - distCells[rowPrev + ix]
          const gLen = Math.hypot(gx, gz)
          if (gLen > 1e-3) {
            gx /= gLen
            gz /= gLen
          } else {
            gx = 0
            gz = 0
          }

          const o = idx * 4
          rgba[o] = Math.round(THREE.MathUtils.clamp(bankDistM / 34.0, 0, 1) * 255)
          rgba[o + 1] = Math.round(depthNorm * 255)
          rgba[o + 2] = Math.round(THREE.MathUtils.clamp(0.5 + gx * 0.5, 0, 1) * 255)
          rgba[o + 3] = Math.round(THREE.MathUtils.clamp(0.5 + gz * 0.5, 0, 1) * 255)
        }
      }
      const tex = new THREE.DataTexture(rgba, gridRes, gridRes, THREE.RGBAFormat)
      tex.colorSpace = THREE.NoColorSpace
      tex.minFilter = THREE.LinearFilter
      tex.magFilter = THREE.LinearFilter
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
      tex.needsUpdate = true

      return {
        texture: tex,
        sampleWaterY: waterYAtZ,
        sampleBankDistM(x: number, z: number) {
          const ix = toCell(x)
          const iz = toCell(z)
          return distCells[iz * gridRes + ix] * cellM
        },
      }
    },
  }
}

interface PlacedRiverBoulder {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly r: number
  readonly flowDirX: number
  readonly flowDirZ: number
}

/** Shared wet-rock river boulder material (dark glossy lower band near water + matte granite cap). */
function createWetRiverRockMaterial(waterY: number) {
  const mat = new THREE.MeshStandardMaterial({
    color: '#887f74',
    roughness: 0.88,
    metalness: 0.04,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterY = { value: waterY }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRkPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRkPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWaterY;\nvarying vec3 vRkPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grain = fract(sin(dot(floor(vRkPos * 2.8), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float strata = sin(vRkPos.y * 1.45 + vRkPos.x * 0.18 + vRkPos.z * 0.14) * 0.5 + 0.5;
        float wet = 1.0 - smoothstep(uWaterY + 0.15, uWaterY + 2.35, vRkPos.y);
        diffuseColor.rgb *= mix(0.84, 1.14, strata * 0.65 + grain * 0.35);
        diffuseColor.rgb *= mix(1.0, 0.42, wet);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wetR = 1.0 - smoothstep(uWaterY + 0.15, uWaterY + 2.45, vRkPos.y);
        roughnessFactor = mix(roughnessFactor, 0.18, wetR);`,
      )
  }
  return mat
}

/** Places 4 sculpted natural canyon boulders evenly distributed across the full downstream river channel (away from dam outlet). */
function buildRiverBoulders(
  shore: DownstreamShoreResult,
  dnSpec: RealDemProceduralDownstreamWater | undefined,
  tailY: number,
  gateImpacts: readonly THREE.Vector3[],
  plungeFallback?: { readonly cx: number; readonly cz: number },
  siteSeed = 1,
  halfExtentM = 1460,
) {
  const group = new THREE.Group()
  group.name = 'River_Boulders_Procedural'
  const placed: PlacedRiverBoulder[] = []
  const targetCount = 4

  let seed = (9187 + siteSeed * 3571) >>> 0
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const isValidSpot = (x: number, z: number) => {
    if (shore.sampleBankDistM(x, z) < 14.0) return false
    for (const imp of gateImpacts) {
      if (Math.hypot(x - imp.x, z - imp.z) < 48) return false
    }
    if (plungeFallback && Math.hypot(x - plungeFallback.cx, z - plungeFallback.cz) < 42) return false
    for (const r of placed) {
      if (Math.hypot(x - r.x, z - r.z) < 120) return false
    }
    return true
  }

  if (dnSpec?.kind === 'ribbon' && dnSpec.centerlineXZ && dnSpec.centerlineXZ.length >= 2) {
    const pts = dnSpec.centerlineXZ
    let totalLen = 0
    const segLens: number[] = []
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
      segLens.push(l)
      totalLen += l
    }
    const sampleAtDist = (targetD: number) => {
      let acc = 0
      for (let i = 0; i < segLens.length; i++) {
        if (acc + segLens[i] >= targetD || i === segLens.length - 1) {
          const f = segLens[i] > 1e-4 ? THREE.MathUtils.clamp((targetD - acc) / segLens[i], 0, 1) : 0
          const x = THREE.MathUtils.lerp(pts[i][0], pts[i + 1][0], f)
          const z = THREE.MathUtils.lerp(pts[i][1], pts[i + 1][1], f)
          const tx = pts[i + 1][0] - pts[i][0]
          const tz = pts[i + 1][1] - pts[i][1]
          const tl = Math.hypot(tx, tz) || 1
          return { x, z, fdx: tx / tl, fdz: tz / tl }
        }
        acc += segLens[i]
      }
      return { x: pts[0][0], z: pts[0][1], fdx: 0, fdz: -1 }
    }

    // Divide entire downstream river (starting well past dam exit) into 4 equal longitudinal zones: at most 1 boulder per zone
    const startD = Math.max(360, totalLen * 0.26)
    const endD = Math.max(startD + 220, totalLen * 0.86)
    const zoneSpan = (endD - startD) / targetCount
    for (let zIdx = 0; zIdx < targetCount; zIdx++) {
      const zoneCenter = startD + (zIdx + 0.5) * zoneSpan
      const sideSign = zIdx % 2 === 0 ? 1 : -1
      let chosen: { x: number; z: number; fdx: number; fdz: number } | null = null
      for (const dOff of [0, -0.22, 0.22, -0.38, 0.38]) {
        const s = sampleAtDist(THREE.MathUtils.clamp(zoneCenter + dOff * zoneSpan, startD, endD))
        const nx = -s.fdz
        const nz = s.fdx
        for (const latOff of [sideSign * 14, -sideSign * 10, 0]) {
          const cx = s.x + nx * latOff
          const cz = s.z + nz * latOff
          if (isValidSpot(cx, cz)) {
            chosen = { x: cx, z: cz, fdx: s.fdx, fdz: s.fdz }
            break
          }
        }
        if (chosen) break
      }
      if (chosen) {
        const radius = 5.8 + rand() * 2.4
        const wy = shore.sampleWaterY(chosen.z)
        placed.push({ x: chosen.x, y: wy, z: chosen.z, r: radius, flowDirX: chosen.fdx, flowDirZ: chosen.fdz })
      }
    }
  } else {
    const cx0 = plungeFallback?.cx ?? 0
    const zStart = Math.min(plungeFallback?.cz ?? -200, -180) - 110
    const zEnd = Math.min(zStart - 360, -halfExtentM * 0.72)
    const zoneSpan = (zEnd - zStart) / targetCount
    for (let zIdx = 0; zIdx < targetCount; zIdx++) {
      const zoneCenter = zStart + (zIdx + 0.5) * zoneSpan
      const sideSign = zIdx % 2 === 0 ? 1 : -1
      let chosen: { x: number; z: number } | null = null
      for (const zOff of [0, -0.25, 0.25, -0.4, 0.4]) {
        const cz = zoneCenter + zOff * zoneSpan
        for (const xOff of [sideSign * 14, 0, -sideSign * 14, sideSign * 28, -sideSign * 28]) {
          const cx = cx0 + xOff
          if (isValidSpot(cx, cz)) {
            chosen = { x: cx, z: cz }
            break
          }
        }
        if (chosen) break
      }
      if (chosen) {
        const radius = 5.6 + rand() * 2.4
        const wy = shore.sampleWaterY(chosen.z)
        placed.push({ x: chosen.x, y: wy, z: chosen.z, r: radius, flowDirX: 0, flowDirZ: -1 })
      }
    }
  }

  if (!placed.length) return { group, rocks: placed }

  const mat = createWetRiverRockMaterial(tailY)
  for (let idx = 0; idx < placed.length; idx++) {
    const rk = placed[idx]
    const geo = new THREE.IcosahedronGeometry(1.0, 2)
    const pos = geo.attributes.position
    const phase = idx * 1.93 + 0.7
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i)
      const vy = pos.getY(i)
      const vz = pos.getZ(i)
      const n =
        0.84 +
        0.16 * Math.sin(vx * 3.1 + phase) * Math.cos(vz * 2.7 - phase) +
        0.10 * Math.sin(vy * 4.5 + vx * 2.2)
      const flatTop = vy > 0.35 ? 0.35 + (vy - 0.35) * 0.58 : vy
      pos.setXYZ(i, vx * n, flatTop * n, vz * n)
    }
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, mat)
    mesh.name = `River_Boulder_${idx + 1}`
    const sx = rk.r * (0.98 + rand() * 0.30)
    const sz = rk.r * (0.92 + rand() * 0.34)
    const sy = rk.r * (0.60 + rand() * 0.24)
    mesh.scale.set(sx, sy, sz)
    mesh.position.set(rk.x, rk.y - sy * 0.14, rk.z)
    mesh.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.partPickThrough = true
    group.add(mesh)
  }

  return { group, rocks: placed }
}

/** Crisp water-splash droplets kicking up off the upstream impact faces of river boulders. */
function makeBoulderSpray(
  rocks: readonly PlacedRiverBoulder[],
  sunIntensityUniform: { value: number },
  pixelRatio: number,
) {
  const count = Math.min(180, rocks.length * 30)
  const pPos = new Float32Array(Math.max(1, count) * 3)
  const pVel = new Float32Array(Math.max(1, count) * 3)
  const pLife = new Float32Array(Math.max(1, count))
  const pMax = new Float32Array(Math.max(1, count))
  const pSize = new Float32Array(Math.max(1, count))
  const pAlpha = new Float32Array(Math.max(1, count))
  const pSeed = new Float32Array(Math.max(1, count))
  const pFloorY = new Float32Array(Math.max(1, count))

  let seed = 13337
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  function respawn(i: number, speedScale: number) {
    if (!rocks.length) return
    const rk = rocks[i % rocks.length]
    const upX = -rk.flowDirX
    const upZ = -rk.flowDirZ
    const perpX = -rk.flowDirZ
    const perpZ = rk.flowDirX
    const spreadAng = (rand() - 0.5) * 1.85
    const cosA = Math.cos(spreadAng)
    const sinA = Math.sin(spreadAng)
    const dirX = upX * cosA + perpX * sinA
    const dirZ = upZ * cosA + perpZ * sinA
    const rad = rk.r * (0.85 + rand() * 0.24)
    pPos[i * 3] = rk.x + dirX * rad
    pPos[i * 3 + 1] = rk.y + 0.35 + rand() * 0.7
    pPos[i * 3 + 2] = rk.z + dirZ * rad
    const boost = 0.65 + 0.42 * speedScale
    pVel[i * 3] = (dirX * (2.5 + rand() * 4.2) + rk.flowDirX * (3.5 + rand() * 4.5)) * boost
    pVel[i * 3 + 1] = (4.8 + rand() * 6.8) * boost
    pVel[i * 3 + 2] = (dirZ * (2.5 + rand() * 4.2) + rk.flowDirZ * (3.5 + rand() * 4.5)) * boost
    pMax[i] = 0.45 + rand() * 0.52
    pSize[i] = 1.05 + rand() * 1.45
    pLife[i] = 0
    pAlpha[i] = 0
    pSeed[i] = rand() * Math.PI * 2
    pFloorY[i] = rk.y
  }

  for (let i = 0; i < count; i++) {
    respawn(i, 1.0)
    pLife[i] = rand() * pMax[i]
  }

  const geo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage)
  const alphaAttr = new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', posAttr)
  geo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1))
  geo.setAttribute('aAlpha', alphaAttr)
  geo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1))

  const material = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uPixelRatio: { value: pixelRatio },
      uSunIntensity: sunIntensityUniform,
    },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSeed;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vAlpha = aAlpha;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(8.0, -mvPosition.z);
        gl_PointSize = clamp((aSize * 560.0 * uPixelRatio) / dist, 1.6 * uPixelRatio, 36.0 * uPixelRatio);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uSunIntensity;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        if (length(p) > 0.5) discard;
        float c = cos(vSeed), s = sin(vSeed);
        vec2 rp = mat2(c, -s, s, c) * p;
        float d1 = length(vec2(rp.x * 1.4, rp.y * 0.85));
        float d2 = length(rp - vec2(0.14, 0.10)) * 2.0;
        float bead = clamp(smoothstep(0.36, 0.09, d1) + smoothstep(0.30, 0.08, d2) * 0.6, 0.0, 1.0);
        if (bead < 0.06 || vAlpha < 0.01) discard;
        float lightScale = mix(0.70, 1.05, smoothstep(0.35, 2.0, uSunIntensity));
        gl_FragColor = vec4(vec3(0.95, 0.99, 1.0) * lightScale, bead * vAlpha * 0.82);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })

  const points = new THREE.Points(geo, material)
  points.frustumCulled = false
  points.renderOrder = 9
  points.visible = false

  return {
    points,
    update(dt: number, flowSpeed: number, dischargeEnergy: number) {
      if (!count || dt <= 0) return
      const sprayGate = THREE.MathUtils.smoothstep(dischargeEnergy, 0.04, 0.35)
      if (sprayGate <= 0.005) {
        points.visible = false
        return
      }
      points.visible = true
      const stepDt = Math.min(dt, 0.05)
      const g = 18.5
      const intensity = THREE.MathUtils.clamp((0.45 + flowSpeed * 0.34) * sprayGate, 0.0, 1.2)
      for (let i = 0; i < count; i++) {
        pLife[i] += stepDt * (0.75 + 0.35 * flowSpeed)
        const tn = pLife[i] / pMax[i]
        if (tn >= 1.0 || pPos[i * 3 + 1] < pFloorY[i] - 0.4) {
          respawn(i, flowSpeed)
        } else {
          pPos[i * 3] += pVel[i * 3] * stepDt
          pPos[i * 3 + 1] += pVel[i * 3 + 1] * stepDt
          pPos[i * 3 + 2] += pVel[i * 3 + 2] * stepDt
          pVel[i * 3 + 1] -= g * stepDt
          pAlpha[i] = Math.min(1.0, tn * 5.0) * (1.0 - Math.pow(tn, 1.5)) * intensity
        }
      }
      posAttr.needsUpdate = true
      alphaAttr.needsUpdate = true
    },
  }
}

/** Reusable radial splash droplet burst spawned right where the user clicks/taps on water. */
function makeCursorSplashBurst(
  sunIntensityUniform: { value: number },
  pixelRatio: number,
) {
  const count = 96
  const pPos = new Float32Array(count * 3)
  const pVel = new Float32Array(count * 3)
  const pLife = new Float32Array(count)
  const pMax = new Float32Array(count)
  const pSize = new Float32Array(count)
  const pAlpha = new Float32Array(count)
  const pSeed = new Float32Array(count)
  pLife.fill(99)
  pMax.fill(1)

  let cursor = 0
  let seed = 20261223
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  const geo = new THREE.BufferGeometry()
  const posAttr = new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage)
  const alphaAttr = new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage)
  const sizeAttr = new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', posAttr)
  geo.setAttribute('aSize', sizeAttr)
  geo.setAttribute('aAlpha', alphaAttr)
  geo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1))

  const material = new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uPixelRatio: { value: pixelRatio },
      uSunIntensity: sunIntensityUniform,
    },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSeed;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vAlpha = aAlpha;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(8.0, -mvPosition.z);
        gl_PointSize = clamp((aSize * 620.0 * uPixelRatio) / dist, 1.8 * uPixelRatio, 44.0 * uPixelRatio);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uSunIntensity;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        if (length(p) > 0.5 || vAlpha < 0.01) discard;
        float c = cos(vSeed), s = sin(vSeed);
        vec2 rp = mat2(c, -s, s, c) * p;
        float d1 = length(vec2(rp.x * 1.35, rp.y * 0.85));
        float bead = smoothstep(0.38, 0.08, d1);
        if (bead < 0.06) discard;
        float lightScale = mix(0.72, 1.05, smoothstep(0.35, 2.0, uSunIntensity));
        gl_FragColor = vec4(vec3(0.95, 0.99, 1.0) * lightScale, bead * vAlpha * 0.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })

  const points = new THREE.Points(geo, material)
  points.frustumCulled = false
  points.renderOrder = 10
  points.visible = false

  return {
    points,
    emit(origin: THREE.Vector3, strength = 1.0) {
      const burstN = Math.round(24 * strength)
      for (let k = 0; k < burstN; k++) {
        const i = cursor
        cursor = (cursor + 1) % count
        const ang = rand() * Math.PI * 2
        const spd = (3.5 + rand() * 8.5) * (0.65 + 0.55 * strength)
        pPos[i * 3] = origin.x + Math.cos(ang) * (0.6 + rand() * 1.8)
        pPos[i * 3 + 1] = origin.y + 0.35
        pPos[i * 3 + 2] = origin.z + Math.sin(ang) * (0.6 + rand() * 1.8)
        pVel[i * 3] = Math.cos(ang) * spd
        pVel[i * 3 + 1] = (6.5 + rand() * 9.5) * (0.65 + 0.55 * strength)
        pVel[i * 3 + 2] = Math.sin(ang) * spd
        pLife[i] = 0
        pMax[i] = 0.55 + rand() * 0.45
        pSize[i] = 1.35 + rand() * 1.85
        pAlpha[i] = 1.0
        pSeed[i] = rand() * Math.PI * 2
      }
      points.visible = true
      posAttr.needsUpdate = true
      sizeAttr.needsUpdate = true
      alphaAttr.needsUpdate = true
      geo.attributes.aSeed.needsUpdate = true
    },
    update(dt: number) {
      if (!points.visible || dt <= 0) return
      const stepDt = Math.min(dt, 0.05)
      const g = 21.0
      let anyAlive = false
      for (let i = 0; i < count; i++) {
        if (pLife[i] >= pMax[i]) {
          pAlpha[i] = 0
          continue
        }
        pLife[i] += stepDt
        const tn = pLife[i] / pMax[i]
        if (tn >= 1.0) {
          pAlpha[i] = 0
        } else {
          anyAlive = true
          pPos[i * 3] += pVel[i * 3] * stepDt
          pPos[i * 3 + 1] += pVel[i * 3 + 1] * stepDt
          pPos[i * 3 + 2] += pVel[i * 3 + 2] * stepDt
          pVel[i * 3 + 1] -= g * stepDt
          pAlpha[i] = (1.0 - Math.pow(tn, 1.4)) * 0.92
        }
      }
      points.visible = anyAlive
      posAttr.needsUpdate = true
      alphaAttr.needsUpdate = true
    },
  }
}

const DEFAULT_JIUDIANXIA_CAMERA_PRESETS: Record<'dam' | 'reservoir' | 'river', { position: THREE.Vector3; focus: THREE.Vector3 }> = {
  dam: { position: new THREE.Vector3(24, 178, -412), focus: new THREE.Vector3(-4, 52, -62) },
  reservoir: { position: new THREE.Vector3(-195, 208, 355), focus: new THREE.Vector3(24, 86, 52) },
  river: { position: new THREE.Vector3(28, 92, -278), focus: new THREE.Vector3(-18, 22, -162) },
}

const DEFAULT_JIUDIANXIA_PART_VIEWS: Record<string, { position: THREE.Vector3; focus: THREE.Vector3 }> = {
  powerhouse: { position: new THREE.Vector3(-82, 72, -248), focus: new THREE.Vector3(62, 22, -170) },
  'spillway-tunnels': { position: new THREE.Vector3(46, 78, -242), focus: new THREE.Vector3(-56, 20, -162) },
  'intake-yintao': { position: new THREE.Vector3(-68, 146, 215), focus: new THREE.Vector3(68, 98, 138) },
  'intake-tower': { position: new THREE.Vector3(-52, 142, 172), focus: new THREE.Vector3(82, 98, 66) },
}

export function mountRealDemScene(
  siteId: string,
  host: HTMLElement,
  onLost: () => void,
  onPartSelect?: (part: DamPart | null) => void,
  onPartAnchor?: (anchor: DamPartAnchor | null) => void,
  onFieldReady?: (asset: ReservoirFieldGridAsset) => void,
  onFieldProbe?: (reading: FieldProbeReading | null) => void,
): RealDemSceneInstance {
  const descriptor = getRealSceneDescriptor(siteId)
  if (!descriptor) {
    throw new Error(`No 1:1 real-DEM scene registered for siteId="${siteId}"`)
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.98
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(44, 1, 1.0, 9800)
  const orbitCamera = camera.clone()
  const controls = new OrbitControls(orbitCamera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.1
  controls.cursor.set(0, 52, -45)
  controls.maxTargetRadius = 420
  controls.minDistance = 62
  controls.maxDistance = 820
  controls.minPolarAngle = 0.22
  controls.maxPolarAngle = Math.PI / 2 - 0.14
  controls.screenSpacePanning = false
  controls.rotateSpeed = 0.85

  const skyLight = new THREE.HemisphereLight('#d4e8ff', '#6c7966', 2.25)
  const sun = new THREE.DirectionalLight('#fff4de', 2.45)
  sun.position.set(280, 460, -340)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = sun.shadow.camera.bottom = -310
  sun.shadow.camera.right = sun.shadow.camera.top = 310
  sun.shadow.camera.near = 60
  sun.shadow.camera.far = 1750
  sun.shadow.normalBias = 0.35
  scene.add(skyLight, sun)

  const clock = { value: 0 }
  const riverFlowPhaseUniform = { value: 0 }
  const riverSpeedUniform = { value: 0.22 }
  const plungeFlowPhaseUniform = { value: 0 }
  const plungeSpeedUniform = { value: 0.03 }
  const sunIntensityUniform = { value: sun.intensity }
  const skyColorUniform = { value: new THREE.Color('#9ec4dc') }
  const dischargeEnergyUniform = { value: 0 }
  const gateImpactsUniform = {
    value: Array.from({ length: MAX_GATE_IMPACTS }, () => new THREE.Vector4(0, 0, 1, 0)),
  }
  const gateDirsUniform = {
    value: Array.from({ length: MAX_GATE_IMPACTS }, () => new THREE.Vector2(0, -1)),
  }
  const gateCountUniform = { value: 0 }
  const riverRocksUniform = {
    value: Array.from({ length: MAX_RIVER_ROCKS }, () => new THREE.Vector4(0, 0, 0, 0)),
  }
  const ripplesUniform = {
    value: Array.from({ length: MAX_INTERACT_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)),
  }
  const rippleDirsUniform = {
    value: Array.from({ length: MAX_INTERACT_RIPPLES }, () => new THREE.Vector2(0, 0)),
  }
  let rippleWriteIdx = 0
  let waterClickDown: { x: number; y: number } | null = null
  const waterHitTargets: THREE.Object3D[] = []
  const solidOccludeTargets: THREE.Object3D[] = []
  const waterRaycaster = new THREE.Raycaster()
  const waterNdc = new THREE.Vector2()
  const cursorSplash = makeCursorSplashBurst(sunIntensityUniform, renderer.getPixelRatio())
  scene.add(cursorSplash.points)
  let boulderSpray: ReturnType<typeof makeBoulderSpray> | undefined

  const spawnWaterRipple = (pt: THREE.Vector3, strength: number, dirX = 0, dirZ = 0, withSplash = false) => {
    const slot = rippleWriteIdx
    rippleWriteIdx = (rippleWriteIdx + 1) % MAX_INTERACT_RIPPLES
    ripplesUniform.value[slot].set(pt.x, pt.z, clock.value, strength)
    rippleDirsUniform.value[slot].set(dirX, dirZ)
    if (withSplash) cursorSplash.emit(pt, strength)
  }

  const pickVisibleWaterHit = (e: PointerEvent): THREE.Vector3 | null => {
    if (!waterHitTargets.length) return null
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    waterNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    waterRaycaster.setFromCamera(waterNdc, camera)
    const waterHits = waterRaycaster.intersectObjects(waterHitTargets, false)
    if (!waterHits.length) return null
    const wHit = waterHits[0]
    if (solidOccludeTargets.length) {
      const solidHits = waterRaycaster.intersectObjects(solidOccludeTargets, false)
      if (solidHits.length && solidHits[0].distance < wHit.distance - 0.5) return null
    }
    return wHit.point
  }

  const onWaterPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    waterClickDown = { x: e.clientX, y: e.clientY }
  }

  let fieldConfig: ReservoirFieldConfig = { ...DEFAULT_FIELD_CONFIG }
  let fieldController: ReservoirField3DController | undefined

  const onWaterPointerUp = (e: PointerEvent) => {
    if (e.button !== 0 || !waterClickDown) return
    const dragDist = Math.hypot(e.clientX - waterClickDown.x, e.clientY - waterClickDown.y)
    waterClickDown = null
    // Trigger ripple + splash ONLY on intentional click/tap (zero hover trigger, zero OrbitControls drag trigger)
    if (dragDist > 8) return
    if (fieldController && fieldConfig.mode !== 'off') {
      const rect = canvas.getBoundingClientRect()
      if (rect.width && rect.height) {
        waterNdc.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1,
        )
        waterRaycaster.setFromCamera(waterNdc, camera)
        const hits = waterRaycaster.intersectObjects(fieldController.hitTargets, false)
        if (hits.length) {
          const reading = fieldController.pickAtPoint(hits[0].point)
          if (reading) onFieldProbe?.(reading)
          return
        }
      }
    }
    const pt = pickVisibleWaterHit(e)
    if (!pt) return
    spawnWaterRipple(pt, 1.0, 0, 0, true)
  }

  const waveNormalTex = createSeamlessWaveNormalTexture(256)
  const fallbackShoreTex = createFallbackShoreTexture()
  const extraDisposableTextures: THREE.Texture[] = [waveNormalTex, fallbackShoreTex]

  const reflectors: Reflector[] = []
  const refreshReflections = () => {
    for (const r of reflectors) r.forceUpdate = true
  }
  const weather = mountDamWeather(scene, camera, skyLight, sun, clock, refreshReflections, 0.24)
  const skyDome = makeAlpineSkyDome(clock, sun.position)
  scene.add(skyDome.mesh)

  let currentWeather: DamWeather = 'sunny'
  let baseFogDensity = scene.fog instanceof THREE.FogExp2 ? scene.fog.density : 0.00024
  const applyWeather = (w: DamWeather) => {
    currentWeather = w
    if (fieldConfig.mode !== 'off') return
    weather.setWeather(w)
    skyDome.setSkyWeather(w)
    if (w === 'sunny' && scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.set('#a8cde4')
      if (scene.background instanceof THREE.Color) scene.background.set('#a8cde4')
      skyLight.color.set('#d6ebff')
      skyLight.groundColor.set('#6e7b68')
      skyLight.intensity = 2.25
      sun.intensity = 2.45
    }
    if (scene.fog instanceof THREE.FogExp2) {
      baseFogDensity = scene.fog.density
    }
    refreshReflections()
  }
  applyWeather('sunny')

  const terrainPbr = loadTerrainPbrPack(refreshReflections)

  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', `${descriptor.displayName} 1:1 真实 DEM 枢纽三维场景`)
  canvas.tabIndex = 0
  controls.listenToKeyEvents(canvas)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('pointerdown', onWaterPointerDown)
  canvas.addEventListener('pointerup', onWaterPointerUp)
  host.append(canvas)

  let disposed = false
  let frame = 0
  let last: number | undefined
  let sized = false
  let visible = true
  let activeCamera: DamCamera = 'dam'
  let loadedRoot: THREE.Group | undefined
  let basinExtensionRoot: THREE.Group | undefined
  let hdBathymetryRoot: THREE.Group | undefined
  let basinMidMesh: THREE.Mesh | undefined
  let basinRiverMesh: THREE.Mesh | undefined
  let basinRiverTrimmedForHd = false
  let watershedController: WatershedChain3DController | undefined
  let pendingWatershedState: WatershedChainLiveValues = { visible: false }
  const basinDrapeTargets: THREE.Object3D[] = []
  let localPrimaryTerrainMesh: THREE.Mesh | undefined
  let basinMidCarvedForHd = false
  let localForebaySculptedForHd = false
  let basinWaterMesh: THREE.Mesh | undefined
  let hdWaterMesh: THREE.Mesh | undefined
  let basinWaterBaseY = 0
  let hdWaterBaseY = 0
  let localUpstreamBaseY = 0
  let hasBasinExtension = false
  let basinSafeEdgeM = 1480
  let waterDisplayMode: ReservoirWaterMode = 'normal'
  let waterLevelOffsetM = 0
  const dimmableTerrainMaterials = new Set<THREE.MeshStandardMaterial>()
  const downstreamWaterMeshes: THREE.Object3D[] = []
  const fieldDarkModeUniform = { value: 0.0 }
  const bathUniforms: UnifiedBathymetryUniforms = {
    waterY: { value: 136.0 },
    damMinZ: { value: siteId === 'longyangxia' ? 48.0 : siteId === 'maerdang' ? 25.0 : 30.0 },
    overlayMix: { value: 0.0 },
    maxDepth: { value: siteId === 'maerdang' ? 175.0 : 135.0 },
  }
  const fieldHiddenBasinOverlays: THREE.Object3D[] = []
  const basinWaterAlphaUniform = { value: 0.98 }
  const camAltUniform = { value: 225.0 }
  const sharedReflTexUniform: { value: THREE.Texture | null } = { value: null }
  const sharedReflMatrixUniform = { value: new THREE.Matrix4() }
  const sharedReflInvWorld = new THREE.Matrix4()
  const sharedPlanarReflMixUniform = { value: 0.0 }
  let sharedReflReady = false
  let picker: ReturnType<typeof mountDamPartPicking> | undefined
  const gateStates: {
    obj?: THREE.Object3D
    baseY: number
    maxLift: number
    chuteMesh?: THREE.Mesh
    jet: THREE.Mesh
    spray: ReturnType<typeof makePlungeSpray>
    value: number
    target: number
  }[] = []
  let toggleNodesHideWhenOpen: THREE.Object3D[] = []
  let toggleNodesShowWhenOpen: THREE.Object3D[] = []
  const pendingGates = new Array<boolean>(Math.max(descriptor.gateCount, 6)).fill(false)
  let pendingSelectedPart: string | null = null
  const controller = new AbortController()
  let terrainSampler: TerrainHeightSampler | undefined
  let domainHalfExtentM = 1480
  let elevations = {
    wave_wall_top: 120,
    dam_crest: 116.5,
    display_pool_level: 90,
    downstream_tailwater: 0,
  }
  let customEnvelopes: readonly RealDemCollisionEnvelope[] | undefined
  let activeCameraPresets: Record<DamCamera, { position: THREE.Vector3; focus: THREE.Vector3 }> = {
    dam: { position: DEFAULT_JIUDIANXIA_CAMERA_PRESETS.dam.position.clone(), focus: DEFAULT_JIUDIANXIA_CAMERA_PRESETS.dam.focus.clone() },
    reservoir: { position: DEFAULT_JIUDIANXIA_CAMERA_PRESETS.reservoir.position.clone(), focus: DEFAULT_JIUDIANXIA_CAMERA_PRESETS.reservoir.focus.clone() },
    river: { position: DEFAULT_JIUDIANXIA_CAMERA_PRESETS.river.position.clone(), focus: DEFAULT_JIUDIANXIA_CAMERA_PRESETS.river.focus.clone() },
    basin: { position: new THREE.Vector3(75000, 560000, -110000), focus: new THREE.Vector3(155000, 1500, 195000) },
    fullReservoir: { position: new THREE.Vector3(-26000, 32000, -24000), focus: new THREE.Vector3(-1500, 136, 25500) },
    underwater: { position: new THREE.Vector3(-14500, 11500, -8500), focus: new THREE.Vector3(-1800, 40, 14500) },
  }
  let activePartViews: Record<string, { position: THREE.Vector3; focus: THREE.Vector3 }> = {
    ...DEFAULT_JIUDIANXIA_PART_VIEWS,
  }
  const lookAt = new THREE.Vector3()

  function waterLevelAt(z: number) {
    if (customEnvelopes) {
      return z >= 24 ? elevations.display_pool_level : elevations.downstream_tailwater
    }
    return z >= -10 ? elevations.display_pool_level : elevations.downstream_tailwater
  }

  function structureFloor(x: number, z: number) {
    let floor = waterLevelAt(z)
    if (customEnvelopes) {
      for (const env of customEnvelopes) {
        if (x >= env.minX && x <= env.maxX && z >= env.minZ && z <= env.maxZ) {
          floor = Math.max(floor, env.floorY)
        }
      }
      return floor
    }
    const acrossDam = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 118, 152)
    if (acrossDam > 0 && z > -176 && z < 34) {
      const slopeT = z >= -14 ? 1 : THREE.MathUtils.clamp(1 - (-z - 14) / 162, 0, 1)
      const damY = THREE.MathUtils.lerp(elevations.downstream_tailwater, elevations.wave_wall_top + 4, slopeT)
      floor = Math.max(floor, THREE.MathUtils.lerp(floor, damY, acrossDam))
    }
    if (x > 34 && x < 126 && z > -206 && z < -130) {
      floor = Math.max(floor, elevations.downstream_tailwater + 38)
    }
    if (x > -96 && x < -30 && z > -196 && z < -134) {
      floor = Math.max(floor, elevations.downstream_tailwater + 46)
    }
    return floor
  }

  function observationFloor(x: number, z: number) {
    const terrainY = terrainSampler ? terrainSampler.cameraCeiling(x, z) : waterLevelAt(z)
    return Math.max(terrainY, structureFloor(x, z)) + 14
  }

  function applyWaterDisplayState() {
    const fieldActive = fieldConfig.mode !== 'off'
    const isHidden = waterDisplayMode === 'hidden' || fieldActive
    const isTranslucent = waterDisplayMode === 'translucent'
    // 实时同步全地形统一 GPU 水深着色器：正常水面显示写实暗湿岩床，半透明/隐藏水体展示矿物水深与抗锯齿矢量等深线
    bathUniforms.waterY.value = elevations.display_pool_level + waterLevelOffsetM
    bathUniforms.overlayMix.value = fieldActive ? 0.0 : isHidden ? 1.0 : isTranslucent ? 0.56 : 0.0
    for (const r of reflectors) {
      r.visible = !isHidden
      // Tiny +4 cm lift in basin-extension overlap eliminates coplanar z-fighting while remaining sub-pixel invisible
      r.position.y = localUpstreamBaseY + waterLevelOffsetM + (hasBasinExtension ? 0.04 : 0.0)
      const mat = r.material as THREE.ShaderMaterial
      if (mat.uniforms?.uWaterAlpha) {
        mat.uniforms.uWaterAlpha.value = isTranslucent ? 0.42 : 1.0
      }
      if (mat.uniforms?.uEdgeFadeHalfM) {
        mat.uniforms.uEdgeFadeHalfM.value = hasBasinExtension ? domainHalfExtentM : 0.0
      }
      // Enable smooth alpha feathering over Basin_Water_HD / Basin_Reservoir_Water whenever basin extension is active
      mat.transparent = isTranslucent || hasBasinExtension
      mat.depthWrite = !isTranslucent && !hasBasinExtension
      mat.polygonOffset = hasBasinExtension
      mat.polygonOffsetFactor = hasBasinExtension ? -1 : 0
      mat.polygonOffsetUnits = hasBasinExtension ? -1 : 0
      mat.needsUpdate = true
      if (hasBasinExtension) {
        r.renderOrder = 3
        r.frustumCulled = false
      }
    }
    const activeFarWater = hdWaterMesh ?? basinWaterMesh
    if (basinWaterMesh && hdWaterMesh) {
      basinWaterMesh.visible = false
    }
    if (activeFarWater) {
      activeFarWater.visible = !isHidden
      const baseY = activeFarWater === hdWaterMesh ? hdWaterBaseY : basinWaterBaseY
      activeFarWater.position.y = baseY + waterLevelOffsetM
      basinWaterAlphaUniform.value = isTranslucent ? 0.40 : 1.0
      const mat = activeFarWater.material as THREE.ShaderMaterial
      mat.transparent = isTranslucent
      mat.depthWrite = !isTranslucent
      mat.needsUpdate = true
    }
    for (const dn of downstreamWaterMeshes) {
      dn.visible = !isHidden
    }
    refreshReflections()
  }

  function carveBasinMidUnderHdField() {
    if (!fieldController) return
    const asset = fieldController.asset
    const { nx, ny, xMin, xMax, zMin, zMax, bedElevM } = asset.grid
    const dx = (xMax - xMin) / Math.max(1, nx - 1)
    const dz = (zMax - zMin) / Math.max(1, ny - 1)
    const datumZ = asset.datumZEgm2008M
    const poolLocalY = elevations.display_pool_level
    const isNarrowCanyonGrid = dx < 150

    const sampleBedWeighted = (wx: number, wz: number): number | null => {
      if (wx < xMin || wx > xMax || wz < zMin || wz > zMax) return null
      const fj = (wx - xMin) / dx
      const fi = (wz - zMin) / dz
      const j0 = Math.floor(fj)
      const i0 = Math.floor(fi)
      if (i0 < 0 || i0 >= ny - 1 || j0 < 0 || j0 >= nx - 1) return null
      const u = fj - j0
      const w = fi - i0
      const corners: [number | null, number][] = [
        [bedElevM[i0 * nx + j0], (1 - u) * (1 - w)],
        [bedElevM[i0 * nx + j0 + 1], u * (1 - w)],
        [bedElevM[(i0 + 1) * nx + j0], (1 - u) * w],
        [bedElevM[(i0 + 1) * nx + j0 + 1], u * w],
      ]
      let sumB = 0
      let sumW = 0
      for (const [b, cw] of corners) {
        if (b !== null) {
          sumB += b * cw
          sumW += cw
        }
      }
      if (sumW > 0.05) return sumB / sumW
      // 坝前狭长喉口回退：在 ±2 格内寻找最近有效深槽河底，确保拱坝上游踵部零残留平底
      let bestDist2 = Infinity
      let bestBed: number | null = null
      for (let di = -2; di <= 2; di++) {
        for (let dj = -2; dj <= 2; dj++) {
          const ii = i0 + di
          const jj = j0 + dj
          if (ii < 0 || ii >= ny || jj < 0 || jj >= nx) continue
          const nb = bedElevM[ii * nx + jj]
          if (nb === null) continue
          const d2 = di * di + dj * dj
          if (d2 < bestDist2) {
            bestDist2 = d2
            bestBed = nb
          }
        }
      }
      return bestBed
    }

    // 1) 打通蓄水后 DEM 局部场景坝前“平水面假底”及窄峡谷外缘 30 m DEM 悬崖叠掩假坎：
    if (!localForebaySculptedForHd && localPrimaryTerrainMesh) {
      const lPos = localPrimaryTerrainMesh.geometry.getAttribute('position')
      if (lPos instanceof THREE.BufferAttribute) {
        localPrimaryTerrainMesh.updateWorldMatrix(true, false)
        const lMatW = localPrimaryTerrainMesh.matrixWorld
        const lMatInv = lMatW.clone().invert()
        const lp = new THREE.Vector3()
        let localMod = false
        for (let v = 0; v < lPos.count; v++) {
          lp.fromBufferAttribute(lPos, v).applyMatrix4(lMatW)
          if (!isNarrowCanyonGrid) {
            if (lp.z < 76.0 || lp.y >= poolLocalY - 1.5) continue
            const bedElev = sampleBedWeighted(lp.x, lp.z)
            if (bedElev === null) continue
            const targetY = bedElev - datumZ
            if (targetY >= lp.y - 0.5) continue
            const shoreT = THREE.MathUtils.smoothstep(poolLocalY - lp.y, 1.5, 11.0)
            const damT = THREE.MathUtils.smoothstep(lp.z, 76.0, 145.0)
            const blend = shoreT * damT
            if (blend > 0.01) {
              lp.y = THREE.MathUtils.lerp(lp.y, targetY, blend)
              lp.applyMatrix4(lMatInv)
              lPos.setXYZ(v, lp.x, lp.y, lp.z)
              localMod = true
            }
          } else {
            // 窄峡谷站点仅在距坝 > domainHalfExtentM - 180 m 的最外圈峡喉处（绝不触碰大坝与电站厂房）
            // 切平 30 m DEM 雷达叠掩形成的 2–8 m 低矮假坎，让局部库区与外延水体零缝隙贯通
            const edgeDist = Math.max(Math.abs(lp.x), Math.abs(lp.z))
            if (edgeDist < domainHalfExtentM - 180.0 || lp.y > poolLocalY + 12.0) continue
            const bedElev = sampleBedWeighted(lp.x, lp.z)
            if (bedElev === null) continue
            const targetY = Math.min(bedElev - datumZ, poolLocalY - 2.5)
            if (targetY >= lp.y - 0.4) continue
            const rimT = THREE.MathUtils.smoothstep(edgeDist, domainHalfExtentM - 180.0, domainHalfExtentM - 95.0)
            const heightT = 1.0 - THREE.MathUtils.smoothstep(lp.y, poolLocalY + 5.5, poolLocalY + 12.0)
            const blend = rimT * heightT
            if (blend > 0.01) {
              lp.y = THREE.MathUtils.lerp(lp.y, targetY, blend)
              lp.applyMatrix4(lMatInv)
              lPos.setXYZ(v, lp.x, lp.y, lp.z)
              localMod = true
            }
          }
        }
        if (localMod) {
          lPos.needsUpdate = true
          localPrimaryTerrainMesh.geometry.computeVertexNormals()
          localPrimaryTerrainMesh.geometry.computeBoundingSphere()
        }
      }
      localForebaySculptedForHd = true
    }

    if (!basinMidCarvedForHd && basinMidMesh && hdBathymetryRoot) {
      const posAttr = basinMidMesh.geometry.getAttribute('position')
      if (posAttr instanceof THREE.BufferAttribute) {
        basinMidMesh.updateWorldMatrix(true, false)
        const matW = basinMidMesh.matrixWorld
        const matInv = matW.clone().invert()
        const pt = new THREE.Vector3()
        let modified = false

        const sinkVertex = (vIdx: number, targetWorldY: number) => {
          pt.fromBufferAttribute(posAttr, vIdx).applyMatrix4(matW)
          if (pt.y > targetWorldY) {
            pt.y = targetWorldY
            pt.applyMatrix4(matInv)
            posAttr.setXYZ(vIdx, pt.x, pt.y, pt.z)
            modified = true
          }
        }

        for (let v = 0; v < posAttr.count; v++) {
          pt.fromBufferAttribute(posAttr, v).applyMatrix4(matW)
          if (!isNarrowCanyonGrid && pt.y > poolLocalY - 1.8) continue
          if (pt.x < xMin || pt.x > xMax || pt.z < zMin || pt.z > zMax) continue
          const fj = (pt.x - xMin) / dx
          const fi = (pt.z - zMin) / dz
          if (isNarrowCanyonGrid) {
            const j0 = Math.round(fj)
            const i0 = Math.round(fi)
            if (i0 < 0 || i0 >= ny || j0 < 0 || j0 >= nx) continue
            const bedElev = bedElevM[i0 * nx + j0]
            if (bedElev === null || asset.normalPoolLevelM - bedElev < 0.35) continue
            sinkVertex(v, bedElev - datumZ - 14.0)
          } else {
            const j0 = Math.floor(fj)
            const i0 = Math.floor(fi)
            if (i0 < 0 || i0 >= ny - 1 || j0 < 0 || j0 >= nx - 1) continue
            // Strictly interior wet vertices only on wide basins so dry Sentinel-2 shoreline slopes stay 100% intact
            const b00 = bedElevM[i0 * nx + j0]
            const b01 = bedElevM[i0 * nx + j0 + 1]
            const b10 = bedElevM[(i0 + 1) * nx + j0]
            const b11 = bedElevM[(i0 + 1) * nx + j0 + 1]
            if (b00 === null || b01 === null || b10 === null || b11 === null) continue
            const u = fj - j0
            const w = fi - i0
            const interpBed = (b00 * (1 - u) + b01 * u) * (1 - w) + (b10 * (1 - u) + b11 * u) * w
            sinkVertex(v, interpBed - datumZ - 14.0)
          }
        }

        // 2) 窄峡谷站点：消除 145 m 粗中环三角形横跨 120 m 窄河湾形成的桥接穿模
        if (isNarrowCanyonGrid && basinMidMesh.geometry.index) {
          const idxArr = basinMidMesh.geometry.index.array
          const pa = new THREE.Vector3()
          const pb = new THREE.Vector3()
          const pc = new THREE.Vector3()
          for (let t = 0; t < idxArr.length; t += 3) {
            const ia = idxArr[t]
            const ib = idxArr[t + 1]
            const ic = idxArr[t + 2]
            pa.fromBufferAttribute(posAttr, ia).applyMatrix4(matW)
            pb.fromBufferAttribute(posAttr, ib).applyMatrix4(matW)
            pc.fromBufferAttribute(posAttr, ic).applyMatrix4(matW)
            if (Math.min(pa.y, pb.y, pc.y) > poolLocalY + 42.0) continue
            const cx = (pa.x + pb.x + pc.x) / 3
            const cz = (pa.z + pb.z + pc.z) / 3
            const samples: [number, number][] = [
              [cx, cz],
              [(pa.x + pb.x) * 0.5, (pa.z + pb.z) * 0.5],
              [(pb.x + pc.x) * 0.5, (pb.z + pc.z) * 0.5],
              [(pc.x + pa.x) * 0.5, (pc.z + pa.z) * 0.5],
              [pa.x * 0.67 + pb.x * 0.33, pa.z * 0.67 + pb.z * 0.33],
              [pa.x * 0.33 + pb.x * 0.67, pa.z * 0.33 + pb.z * 0.67],
              [pb.x * 0.67 + pc.x * 0.33, pb.z * 0.67 + pc.z * 0.33],
              [pb.x * 0.33 + pc.x * 0.67, pb.z * 0.33 + pc.z * 0.67],
              [pc.x * 0.67 + pa.x * 0.33, pc.z * 0.67 + pa.z * 0.33],
              [pc.x * 0.33 + pa.x * 0.67, pc.z * 0.33 + pa.z * 0.67],
            ]
            let hitBed: number | null = null
            for (const [sx, sz] of samples) {
              if (sx < xMin || sx > xMax || sz < zMin || sz > zMax) continue
              const sj = Math.round((sx - xMin) / dx)
              const si = Math.round((sz - zMin) / dz)
              if (si < 0 || si >= ny || sj < 0 || sj >= nx) continue
              const sb = bedElevM[si * nx + sj]
              if (sb !== null && asset.normalPoolLevelM - sb >= 0.35) {
                hitBed = hitBed === null ? sb : Math.min(hitBed, sb)
              }
            }
            if (hitBed !== null) {
              const targetY = hitBed - datumZ - 14.0
              if (pa.y < poolLocalY + 28.0) sinkVertex(ia, targetY)
              if (pb.y < poolLocalY + 28.0) sinkVertex(ib, targetY)
              if (pc.y < poolLocalY + 28.0) sinkVertex(ic, targetY)
            }
          }
        }

        if (modified) {
          posAttr.needsUpdate = true
          basinMidMesh.geometry.computeBoundingSphere()
        }
      }
      basinMidCarvedForHd = true
    }

    // 3) 精准剔除穿入高密水库库区内部的粗尺度 HydroRIVERS 河网带（彻底消除拉西瓦等窄峡谷库内的浅青色矩形斑块）
    if (!basinRiverTrimmedForHd && basinRiverMesh) {
      const rPos = basinRiverMesh.geometry.getAttribute('position')
      if (rPos instanceof THREE.BufferAttribute) {
        basinRiverMesh.updateWorldMatrix(true, false)
        const rMatW = basinRiverMesh.matrixWorld
        const wetMask = new Uint8Array(nx * ny)
        for (let k = 0; k < nx * ny; k++) {
          if (bedElevM[k] !== null) wetMask[k] = 1
        }
        const haloCells = isNarrowCanyonGrid
          ? Math.max(3, Math.ceil(320 / Math.max(10, Math.min(dx, dz))))
          : 1
        const wetHalo = new Uint8Array(wetMask)
        for (let pass = 0; pass < haloCells; pass++) {
          const prev = new Uint8Array(wetHalo)
          for (let i = 0; i < ny; i++) {
            for (let j = 0; j < nx; j++) {
              if (prev[i * nx + j]) continue
              if (
                (i > 0 && prev[(i - 1) * nx + j]) ||
                (i < ny - 1 && prev[(i + 1) * nx + j]) ||
                (j > 0 && prev[i * nx + j - 1]) ||
                (j < nx - 1 && prev[i * nx + j + 1])
              ) {
                wetHalo[i * nx + j] = 1
              }
            }
          }
        }
        const isInHdPool = (wx: number, wz: number, useHalo: boolean): boolean => {
          if (wx < xMin - dx * haloCells || wx > xMax + dx * haloCells || wz < zMin - dz * haloCells || wz > zMax + dz * haloCells) {
            return false
          }
          const jj = Math.max(0, Math.min(nx - 1, Math.round((wx - xMin) / dx)))
          const ii = Math.max(0, Math.min(ny - 1, Math.round((wz - zMin) / dz)))
          return (useHalo ? wetHalo : wetMask)[ii * nx + jj] === 1
        }
        const edgeHitsPool = (ax: number, az: number, bx: number, bz: number): boolean => {
          for (let s = 1; s <= 4; s++) {
            const f = s / 5
            if (isInHdPool(ax + (bx - ax) * f, az + (bz - az) * f, true)) return true
          }
          return false
        }

        const rIdx = basinRiverMesh.geometry.index
        if (rIdx) {
          const src = rIdx.array
          const kept: number[] = []
          const va = new THREE.Vector3()
          const vb = new THREE.Vector3()
          const vc = new THREE.Vector3()
          for (let t = 0; t < src.length; t += 3) {
            const ia = src[t]
            const ib = src[t + 1]
            const ic = src[t + 2]
            va.fromBufferAttribute(rPos, ia).applyMatrix4(rMatW)
            vb.fromBufferAttribute(rPos, ib).applyMatrix4(rMatW)
            vc.fromBufferAttribute(rPos, ic).applyMatrix4(rMatW)
            const cx = (va.x + vb.x + vc.x) / 3
            const cz = (va.z + vb.z + vc.z) / 3
            // 只要三角形任意顶点、质心或任一条边 5 等分采样点落入库区及窄峡缓冲，即彻底裁除，绝不残留浮空蓝斑
            const hit =
              isInHdPool(va.x, va.z, true) ||
              isInHdPool(vb.x, vb.z, true) ||
              isInHdPool(vc.x, vc.z, true) ||
              isInHdPool(cx, cz, true) ||
              edgeHitsPool(va.x, va.z, vb.x, vb.z) ||
              edgeHitsPool(vb.x, vb.z, vc.x, vc.z) ||
              edgeHitsPool(vc.x, vc.z, va.x, va.z)
            if (!hit) kept.push(ia, ib, ic)
          }
          if (kept.length !== src.length) {
            basinRiverMesh.geometry.setIndex(kept)
            basinRiverMesh.geometry.computeBoundingSphere()
          }
        }
      }
      basinRiverTrimmedForHd = true
    }
  }

  const origSunColor = sun.color.clone()
  function applyFieldBackdropState(active: boolean) {
    fieldDarkModeUniform.value = active ? 1.0 : 0.0
    for (const mat of dimmableTerrainMaterials) {
      mat.color.set('#ffffff')
    }
    for (const ov of fieldHiddenBasinOverlays) {
      ov.visible = !active
    }
    if (active) {
      weather.setWeather('sunny')
      if (scene.background instanceof THREE.Color) scene.background.set('#050c16')
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set('#050c16')
        baseFogDensity = 0.000008
      }
      skyDome.uniforms.uZenith.value.set('#040a13')
      skyDome.uniforms.uHorizon.value.set('#081524')
      skyDome.uniforms.uCloudCover.value = 0.0
      skyDome.uniforms.uSunStrength.value = 0.0
      skyLight.color.set('#6284a4')
      skyLight.groundColor.set('#0a1522')
      skyLight.intensity = 0.92
      sun.color.set('#9ec0dc')
      sun.intensity = 0.95
    } else {
      sun.color.copy(origSunColor)
      applyWeather(currentWeather)
    }
    applyWaterDisplayState()
  }

  function applyFieldConfig(next: ReservoirFieldConfig) {
    const prevMode = fieldConfig.mode
    fieldConfig = { ...next }
    if (!fieldController) return
    const reading = fieldController.updateConfig(fieldConfig)
    onFieldProbe?.(fieldConfig.mode === 'off' ? null : reading)
    if (prevMode !== fieldConfig.mode) {
      applyFieldBackdropState(fieldConfig.mode !== 'off')
      if (fieldConfig.mode !== 'off') {
        const camPreset = fieldController.asset.presets[fieldConfig.mode]
        if (camPreset) {
          placeCamera(toVec3(camPreset.position), toVec3(camPreset.focus))
        }
      } else {
        preset(activeCamera)
      }
    }
  }

  function updateCamera() {
    controls.update()
    lookAt.copy(controls.target)

    const inLocalTarget =
      !hasBasinExtension ||
      (Math.abs(lookAt.x) <= domainHalfExtentM && Math.abs(lookAt.z) <= domainHalfExtentM)
    if (inLocalTarget) {
      const targetGround = terrainSampler ? terrainSampler.targetFloor(lookAt.x, lookAt.z) : waterLevelAt(lookAt.z)
      const minTargetFloor =
        waterDisplayMode === 'hidden' ? targetGround + 3 : Math.max(targetGround, waterLevelAt(lookAt.z)) + 3
      lookAt.y = liftAbove(lookAt.y, minTargetFloor, 7)
    } else {
      lookAt.y = Math.max(lookAt.y, -20)
    }

    camera.position.copy(orbitCamera.position)
    camera.position.y += lookAt.y - controls.target.y

    if (hasBasinExtension) {
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -basinSafeEdgeM, basinSafeEdgeM)
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -basinSafeEdgeM, basinSafeEdgeM)
      const inLocalCam =
        Math.abs(camera.position.x) <= domainHalfExtentM - 40 && Math.abs(camera.position.z) <= domainHalfExtentM - 40
      if (inLocalCam) {
        const localFloor =
          waterDisplayMode === 'hidden'
            ? (terrainSampler ? terrainSampler.cameraCeiling(camera.position.x, camera.position.z) + 14 : 14)
            : observationFloor(camera.position.x, camera.position.z)
        camera.position.y = liftAbove(camera.position.y, localFloor, 18)
      } else {
        camera.position.y = Math.max(camera.position.y, 18)
      }

      // Dynamic near/far planes, atmospheric fog thinning, and sky dome scaling for seamless 60 m -> 650 km zoom
      const camDist = camera.position.distanceTo(lookAt)
      const targetNear = camDist < 3200
        ? THREE.MathUtils.clamp(camDist * 0.0028, 1.2, 8.5)
        : THREE.MathUtils.clamp(camDist * 0.003, 8.5, 900.0)
      const targetFar = camDist < 3200
        ? 135000
        : Math.max(220000, camDist * 4.2 + 650000)
      if (
        Math.abs(camera.near - targetNear) / Math.max(0.1, camera.near) > 0.08 ||
        Math.abs(camera.far - targetFar) / Math.max(1.0, camera.far) > 0.08
      ) {
        camera.near = targetNear
        camera.far = targetFar
        camera.updateProjectionMatrix()
        orbitCamera.near = targetNear
        orbitCamera.far = targetFar
        orbitCamera.updateProjectionMatrix()
      }

      if (scene.fog instanceof THREE.FogExp2) {
        // Keep optical thickness (dist * density) crisp across all altitudes (1.8 km -> 650 km)
        const distAtten = camDist <= 1800
          ? 1.0
          : Math.min(1.0, (1800 / camDist) * THREE.MathUtils.lerp(1.0, 0.16, THREE.MathUtils.smoothstep(camDist, 1800, 16000)))
        scene.fog.density = baseFogDensity * distAtten
      }
      skyDome.mesh.position.set(camera.position.x, 0, camera.position.z)
      skyDome.mesh.scale.setScalar(Math.max(1.0, (camera.far * 0.62) / 6800))
    } else {
      const safeEdge = Math.max(200, domainHalfExtentM - 160)
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -safeEdge, safeEdge)
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -safeEdge, safeEdge)
      camera.position.y = liftAbove(camera.position.y, observationFloor(camera.position.x, camera.position.z), 18)
    }

    camera.lookAt(lookAt)
    camAltUniform.value = Math.max(0, camera.position.y)
    sharedPlanarReflMixUniform.value = !sharedReflReady
      ? 0.0
      : hasBasinExtension
        ? 1.0 - THREE.MathUtils.smoothstep(camAltUniform.value, 14000, 22000)
        : 1.0
  }

  function placeCamera(position: THREE.Vector3, focus: THREE.Vector3) {
    controls.enableDamping = false
    controls.update()
    orbitCamera.position.copy(position)
    controls.target.copy(focus)
    updateCamera()
    controls.enableDamping = true
    refreshReflections()
  }

  function preset(id: DamCamera) {
    activeCamera = id
    const { position, focus } = activeCameraPresets[id]
    placeCamera(position, focus)
  }

  const partFocus = new THREE.Vector3()
  const partEye = new THREE.Vector3()
  function focusPart(partId: string, id: DamCamera) {
    pendingSelectedPart = partId
    if (!picker) return
    picker.selectPart(partId)
    const custom = activePartViews[partId]
    if (custom) {
      activeCamera = id
      placeCamera(custom.position, custom.focus)
      return
    }
    if (!picker.getAnchorPoint(partFocus)) return
    activeCamera = id
    const { position, focus } = activeCameraPresets[id]
    const dist = id === 'river' ? 165 : 230
    partEye.copy(position).sub(focus).setLength(dist).add(partFocus)
    partEye.y = Math.max(partEye.y, partFocus.y + 34)
    placeCamera(partEye, partFocus)
  }

  function resize() {
    const { clientWidth, clientHeight } = host
    if (!clientWidth || !clientHeight) return
    camera.aspect = clientWidth / clientHeight
    camera.updateProjectionMatrix()
    orbitCamera.aspect = camera.aspect
    orbitCamera.updateProjectionMatrix()
    renderer.setSize(clientWidth, clientHeight)
    if (!sized) {
      preset(activeCamera)
      sized = true
    }
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host)
  const visObserver = new IntersectionObserver((entries) => {
    const latest = entries[entries.length - 1]
    if (latest) visible = latest.isIntersecting || latest.intersectionRatio > 0
  })
  visObserver.observe(canvas)
  resize()

  const loadDataTex = (url: string, fallbackBytes: [number, number, number, number]) =>
    new Promise<THREE.Texture>((resolve) => {
      const loader = new THREE.TextureLoader()
      loader.setCrossOrigin('anonymous')
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.NoColorSpace
          t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
          t.minFilter = THREE.LinearFilter
          t.magFilter = THREE.LinearFilter
          t.needsUpdate = true
          resolve(t)
        },
        undefined,
        () => {
          const fb = new THREE.DataTexture(new Uint8Array(fallbackBytes), 1, 1, THREE.RGBAFormat)
          fb.colorSpace = THREE.NoColorSpace
          fb.needsUpdate = true
          resolve(fb)
        },
      )
    })

  const dracoGltf = createDracoGltfLoader()

  const ready = (async () => {
    const metaHref = resolveAssetHref(descriptor.metaUrl)
    const metaRes = await fetch(metaHref, { signal: controller.signal })
    if (!metaRes.ok) throw new Error(`Real-DEM metadata unavailable for ${siteId}`)
    const meta = (await metaRes.json()) as RealDemMeta

    // Hydrate site-specific camera presets, orbit bounds, and collision envelopes from metadata
    if (meta.cameraConfig) {
      if (meta.cameraConfig.maxTargetRadius) controls.maxTargetRadius = meta.cameraConfig.maxTargetRadius
      if (meta.cameraConfig.minDistance) controls.minDistance = meta.cameraConfig.minDistance
      if (meta.cameraConfig.maxDistance) controls.maxDistance = meta.cameraConfig.maxDistance
      if (meta.cameraConfig.presets) {
        const nextPresets = { ...activeCameraPresets }
        for (const key of ['dam', 'reservoir', 'river'] as const) {
          const p = meta.cameraConfig.presets[key]
          if (p) nextPresets[key] = { position: toVec3(p.position), focus: toVec3(p.focus) }
        }
        activeCameraPresets = nextPresets
      }
      if (meta.cameraConfig.partViews) {
        const mapped: Record<string, { position: THREE.Vector3; focus: THREE.Vector3 }> = {}
        for (const [k, v] of Object.entries(meta.cameraConfig.partViews)) {
          mapped[k] = { position: toVec3(v.position), focus: toVec3(v.focus) }
        }
        activePartViews = mapped
      }
    }
    if (meta.basinExtension) {
      hasBasinExtension = true
      skyDome.uniforms.uBasinBackdrop.value = 1.0
      if (meta.basinExtension.bathymetryProvenance?.maxDepthM) {
        bathUniforms.maxDepth.value = Math.max(12.0, meta.basinExtension.bathymetryProvenance.maxDepthM)
      }
      basinSafeEdgeM = meta.basinExtension.safeEdgeM ?? 680000
      controls.maxDistance = meta.basinExtension.maxDistance ?? 760000
      controls.maxTargetRadius = meta.basinExtension.maxTargetRadius ?? 480000
      controls.zoomSpeed = 1.25
      controls.minPolarAngle = 0.08
      if (meta.basinExtension.presets) {
        const nextPresets = { ...activeCameraPresets }
        for (const key of ['basin', 'fullReservoir', 'underwater'] as const) {
          const p = meta.basinExtension.presets[key]
          if (p) nextPresets[key] = { position: toVec3(p.position), focus: toVec3(p.focus) }
        }
        activeCameraPresets = nextPresets
      }
    }
    if (meta.collisionEnvelopes) {
      customEnvelopes = meta.collisionEnvelopes
    }

    const av = meta.assetVersions
    const glbHref = resolveAssetHref(meta.modelUrl, av?.model)
    const waterDataHref = resolveAssetHref(meta.waterDataUrl, av?.waterData)
    const geoSplatPromise = meta.geoSplatUrl
      ? loadDataTex(resolveAssetHref(meta.geoSplatUrl, av?.geoSplat), [128, 110, 220, 0])
      : Promise.resolve(null)
    const folPromise = meta.foliageBinUrl
      ? fetch(resolveAssetHref(meta.foliageBinUrl, av?.foliage), { signal: controller.signal })
      : Promise.resolve(null)

    const [glbRes, folRes, waterDataTex, geoSplatTex] = await Promise.all([
      fetch(glbHref, { signal: controller.signal }),
      folPromise,
      loadDataTex(waterDataHref, [140, 200, 220, 255]),
      geoSplatPromise,
    ])
    extraDisposableTextures.push(waterDataTex)
    if (geoSplatTex) extraDisposableTextures.push(geoSplatTex)
    if (!glbRes.ok) throw new Error(`Real-DEM GLB unavailable for ${siteId}`)
    const { scene: gltfScene } = await dracoGltf.loader.parseAsync(await glbRes.arrayBuffer(), new URL('.', glbHref).href)
    if (disposed) return meta

    const partByNode = new Map<string, (typeof meta.damParts)[number]>()
    for (const p of meta.damParts) {
      partByNode.set(p.nodeName, p)
      if (p.nodeNames) {
        for (const extraNode of p.nodeNames) {
          partByNode.set(extraNode, p)
        }
      }
    }
    const interactiveGroup = new THREE.Group()
    interactiveGroup.name = `RealDemInteractive_${siteId}`
    const occluders: THREE.Object3D[] = []
    const terrainCollisionMeshes: THREE.Mesh[] = []
    const waterlineObstacleMeshes: THREE.Mesh[] = []
    const skipObstacleNames = new Set<string>([
      ...(meta.gateToggleNodes?.alwaysHide ?? []),
      ...(meta.gateToggleNodes?.showWhenOpen ?? []),
      ...meta.gates.map((g) => g.chuteMeshNodeName).filter((n): n is string => Boolean(n)),
      ...meta.gates.map((g) => g.nodeName).filter((n): n is string => Boolean(n)),
    ])
    let upstreamWaterNode: THREE.Mesh | undefined
    let downstreamWaterNode: THREE.Mesh | undefined
    domainHalfExtentM = meta.domainHalfExtentM
    elevations = meta.elevationsLocalM
    const poolY = meta.elevationsLocalM.display_pool_level
    const tailY = meta.elevationsLocalM.downstream_tailwater
    bathUniforms.waterY.value = poolY
    bathUniforms.maxDepth.value = Math.max(85, poolY - tailY + 5)

    // Scale frustum, sky dome, and directional shadow bounds for larger 3.2-4.4 km canyon domains
    const farNeeded = Math.max(11500, domainHalfExtentM * 6.5)
    camera.far = farNeeded
    camera.updateProjectionMatrix()
    orbitCamera.far = farNeeded
    orbitCamera.updateProjectionMatrix()
    if (domainHalfExtentM > 1500) {
      const skyScale = Math.max(1.0, (domainHalfExtentM * 4.5) / 6800)
      skyDome.mesh.scale.setScalar(skyScale)
      sun.position.set(420, 680, -520)
      skyDome.uniforms.uSunDir.value.copy(sun.position).normalize()
      const shadowHalf = Math.min(580, Math.round(domainHalfExtentM * 0.26))
      sun.shadow.camera.left = sun.shadow.camera.bottom = -shadowHalf
      sun.shadow.camera.right = sun.shadow.camera.top = shadowHalf
      sun.shadow.camera.far = 2800
      sun.shadow.camera.updateProjectionMatrix()
    }

    const terrainCfg = meta.terrainConfig
    const terrainNodeNames = new Set(terrainCfg?.nodeNames ?? ['Terrain_FABDEM', 'Terrain_HeroCliffs'])
    const terrainShaderMode = terrainCfg?.shaderMode ?? 'v3-splat'
    const weatheredConcMats = new Set(terrainCfg?.weatheredConcreteMaterials ?? [])
    const rockfillMats = new Set(terrainCfg?.rockfillMaterials ?? [])
    const alphaCutoutNodes = new Set(terrainCfg?.alphaCutoutNodes ?? [])
    const nodeNormalScales = terrainCfg?.nodeNormalScale ?? {}
    const upWaterName = meta.waterConfig?.upstreamNodeName ?? 'Water_Upstream'
    const dnWaterName = meta.waterConfig?.downstreamNodeName ?? 'Water_Downstream'

    // Pre-pass for Gongboxia embedded rock/gravel detail textures
    let gbxRockTex: THREE.Texture | undefined
    let gbxGravelTex: THREE.Texture | undefined
    if (terrainShaderMode === 'triplanar-gongboxia') {
      gltfScene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !(obj.material instanceof THREE.MeshStandardMaterial)) return
        if (obj.name === 'Polyhedral_Boulders' && obj.material.map) {
          gbxRockTex = obj.material.map
          gbxRockTex.wrapS = gbxRockTex.wrapT = THREE.RepeatWrapping
          gbxRockTex.needsUpdate = true
        }
        if (obj.name === 'Dam_Core' && obj.material.map) {
          gbxGravelTex = obj.material.map
          gbxGravelTex.wrapS = gbxGravelTex.wrapT = THREE.RepeatWrapping
          gbxGravelTex.needsUpdate = true
        }
      })
    }

    const resolvePart = (obj: THREE.Object3D) => {
      let cur: THREE.Object3D | null = obj
      while (cur) {
        const hit = partByNode.get(cur.name)
        if (hit) return hit
        cur = cur.parent
      }
      return undefined
    }

    gltfScene.updateMatrixWorld(true)
    gltfScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return
      if (obj.geometry && !obj.geometry.attributes.normal) {
        obj.geometry.computeVertexNormals()
      }
      if (terrainNodeNames.has(obj.name)) {
        const isBoulder = obj.name === 'Terrain_HeroCliffs' || obj.name === 'Part__canyon-boulders'
        if (!isBoulder && !localPrimaryTerrainMesh) {
          localPrimaryTerrainMesh = obj
        }
        obj.receiveShadow = true
        obj.castShadow = isBoulder
        occluders.push(obj)
        terrainCollisionMeshes.push(obj)
        if (obj.material instanceof THREE.MeshStandardMaterial) {
          dimmableTerrainMaterials.add(obj.material)
          const blendHalf = hasBasinExtension ? meta.domainHalfExtentM : 0
          const basinRim = meta.basinExtension?.rimConfig
          if (terrainShaderMode === 'v3-splat' && geoSplatTex) {
            enhanceTerrainMaterialV3(
              obj.material,
              terrainPbr,
              geoSplatTex,
              poolY,
              meta.domainHalfExtentM,
              isBoulder,
              meta.terrainVisual,
              Boolean(meta.waterConfig?.wetRimAlwaysOnShore),
              blendHalf,
              basinRim,
            )
          } else if (terrainShaderMode === 'embedded-pbr' && terrainCfg) {
            enhanceTerrainEmbeddedPbr(obj.material, terrainCfg)
          } else if (terrainShaderMode === 'triplanar-liujiaxia' && terrainCfg) {
            enhanceTerrainLiujiaxia(obj.material, terrainPbr, terrainCfg, blendHalf, basinRim)
          } else if (terrainShaderMode === 'triplanar-gongboxia' && terrainCfg) {
            enhanceTerrainGongboxia(
              obj.material,
              gbxRockTex ?? terrainPbr.cliffDiff,
              gbxGravelTex ?? gbxRockTex ?? terrainPbr.screeDiff,
              terrainCfg,
              blendHalf,
              basinRim,
            )
          } else if (terrainShaderMode === 'triplanar-granite' && terrainCfg) {
            enhanceTerrainGranite(
              obj.material,
              terrainPbr,
              terrainCfg,
              blendHalf,
              basinRim,
            )
          } else if (terrainShaderMode === 'triplanar-kanbula' && terrainCfg) {
            enhanceTerrainKanbula(obj.material, terrainPbr, terrainCfg, blendHalf, basinRim)
          }
          attachUnifiedBathymetryShader(obj.material, bathUniforms, false, `local_${obj.name}`)
          attachFieldDarkTerrainShader(obj.material, fieldDarkModeUniform, `local_${obj.name}`)
        }
        return
      }
      if (obj.name === upWaterName) {
        upstreamWaterNode = obj
        return
      }
      if (obj.name === dnWaterName) {
        downstreamWaterNode = obj
        return
      }
      if (alphaCutoutNodes.has(obj.name) && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.alphaTest = 0.42
        obj.material.transparent = false
        obj.material.side = THREE.DoubleSide
        obj.material.roughness = 0.92
        obj.material.needsUpdate = true
      }
      const nScale = nodeNormalScales[obj.name]
      if (nScale !== undefined && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.normalScale.set(nScale, nScale)
      }
      if (obj.material instanceof THREE.MeshStandardMaterial) {
        const matName = obj.material.name ?? ''
        if (weatheredConcMats.has(matName)) {
          enhanceWeatheredConcrete(obj.material, poolY, tailY)
        } else if (rockfillMats.has(matName)) {
          enhanceRockfillMaterial(obj.material, terrainPbr)
        }
      }
      obj.castShadow = true
      obj.receiveShadow = true
      if (!alphaCutoutNodes.has(obj.name) && !skipObstacleNames.has(obj.name)) {
        waterlineObstacleMeshes.push(obj)
      }
      const matched = resolvePart(obj)
      if (matched) obj.userData.damPartId = matched.id
    })

    if (folRes && folRes.ok) {
      const { mesh: foliageMesh, spriteTex } = buildLushAlpineFoliage(await folRes.arrayBuffer(), clock)
      extraDisposableTextures.push(spriteTex)
      gltfScene.add(foliageMesh)
    }

    const bindSharedReflector = (reflector: Reflector) => {
      sharedReflTexUniform.value = reflector.getRenderTarget().texture
      configureReflections(reflectors, {
        extraHidden: [() => basinWaterMesh, () => hdWaterMesh],
        shouldSkip: () => hasBasinExtension && camAltUniform.value >= 22000,
        onUpdated: (plane) => {
          const mat = plane.material as THREE.ShaderMaterial
          const tMat = mat.uniforms?.textureMatrix?.value as THREE.Matrix4 | undefined
          if (!tMat) return
          sharedReflInvWorld.copy(plane.matrixWorld).invert()
          sharedReflMatrixUniform.value.copy(tMat).multiply(sharedReflInvWorld)
          sharedReflReady = true
        },
      })
    }

    if (upstreamWaterNode) {
      const geo = upstreamWaterNode.geometry.clone()
      geo.translate(0, -poolY, 0)
      geo.rotateX(Math.PI / 2)
      const reflector = makeAlpineReservoirWater(
        geo,
        poolY,
        clock,
        waveNormalTex,
        waterDataTex,
        meta.domainHalfExtentM,
        sun.position,
        sunIntensityUniform,
        skyColorUniform,
        ripplesUniform,
        rippleDirsUniform,
        sharedPlanarReflMixUniform,
        meta.waterConfig,
      )
      reflector.name = 'Water_Upstream_Reflector'
      reflector.userData.partPickThrough = true
      localUpstreamBaseY = poolY
      upstreamWaterNode.visible = false
      scene.add(reflector)
      reflectors.push(reflector)
      waterHitTargets.push(reflector)
      bindSharedReflector(reflector)
    } else if (meta.waterConfig?.proceduralUpstream) {
      const geo = buildProceduralUpstreamWaterGeo(meta.waterConfig.proceduralUpstream)
      const reflector = makeAlpineReservoirWater(
        geo,
        poolY,
        clock,
        waveNormalTex,
        waterDataTex,
        meta.domainHalfExtentM,
        sun.position,
        sunIntensityUniform,
        skyColorUniform,
        ripplesUniform,
        rippleDirsUniform,
        sharedPlanarReflMixUniform,
        meta.waterConfig,
      )
      reflector.name = 'Water_Upstream_Reflector'
      reflector.userData.partPickThrough = true
      localUpstreamBaseY = poolY
      scene.add(reflector)
      reflectors.push(reflector)
      waterHitTargets.push(reflector)
      bindSharedReflector(reflector)
    }

    const riverMat = makeDownstreamRiverMaterial(
      clock,
      riverFlowPhaseUniform,
      riverSpeedUniform,
      waveNormalTex,
      fallbackShoreTex,
      meta.domainHalfExtentM,
      sun.position,
      sunIntensityUniform,
      skyColorUniform,
      dischargeEnergyUniform,
      gateImpactsUniform,
      gateDirsUniform,
      gateCountUniform,
      riverRocksUniform,
      ripplesUniform,
      rippleDirsUniform,
      meta.waterConfig,
      hasBasinExtension ? -(meta.domainHalfExtentM - 450) : 0,
      false,
    )
    const plungeMat = meta.waterConfig?.proceduralDownstream?.plungePool
      ? makeDownstreamRiverMaterial(
          clock,
          plungeFlowPhaseUniform,
          plungeSpeedUniform,
          waveNormalTex,
          fallbackShoreTex,
          meta.domainHalfExtentM,
          sun.position,
          sunIntensityUniform,
          skyColorUniform,
          dischargeEnergyUniform,
          gateImpactsUniform,
          gateDirsUniform,
          gateCountUniform,
          riverRocksUniform,
          ripplesUniform,
          rippleDirsUniform,
          meta.waterConfig,
          0,
          true,
        )
      : undefined
    let hasDownstreamRiver = false
    if (downstreamWaterNode) {
      ensureFlowMetaAttribute(downstreamWaterNode.geometry, 0, -1)
      const oldMat = downstreamWaterNode.material
      downstreamWaterNode.material = riverMat
      downstreamWaterNode.castShadow = false
      downstreamWaterNode.receiveShadow = false
      downstreamWaterNode.userData.partPickThrough = true
      if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
      else oldMat.dispose()
      waterHitTargets.push(downstreamWaterNode)
      downstreamWaterMeshes.push(downstreamWaterNode)
      hasDownstreamRiver = true
    } else if (meta.waterConfig?.proceduralDownstream) {
      const dnMeshes = buildProceduralDownstreamWaterMeshes(meta.waterConfig.proceduralDownstream, riverMat, plungeMat)
      for (const m of dnMeshes) {
        m.castShadow = false
        m.receiveShadow = false
        gltfScene.add(m)
        waterHitTargets.push(m)
        downstreamWaterMeshes.push(m)
      }
      hasDownstreamRiver = dnMeshes.length > 0
    } else {
      riverMat.dispose()
      plungeMat?.dispose()
    }

    // Handle static gate/plume toggle nodes (e.g. Maerdang)
    if (meta.gateToggleNodes) {
      for (const name of meta.gateToggleNodes.alwaysHide ?? []) {
        const n = gltfScene.getObjectByName(name)
        if (n) n.visible = false
      }
      toggleNodesHideWhenOpen = (meta.gateToggleNodes.hideWhenOpen ?? [])
        .map((n) => gltfScene.getObjectByName(n))
        .filter((n): n is THREE.Object3D => Boolean(n))
      toggleNodesShowWhenOpen = (meta.gateToggleNodes.showWhenOpen ?? [])
        .map((n) => gltfScene.getObjectByName(n))
        .filter((n): n is THREE.Object3D => Boolean(n))
      for (const n of toggleNodesShowWhenOpen) n.visible = false
    }

    const pixelRatio = renderer.getPixelRatio()
    const gateImpactPoints: THREE.Vector3[] = []
    for (const g of meta.gates) {
      const node = g.nodeName ? gltfScene.getObjectByName(g.nodeName) : undefined
      if (g.nodeName && !node) continue

      let chuteMesh: THREE.Mesh | undefined
      if (g.chuteMeshNodeName) {
        const cm = gltfScene.getObjectByName(g.chuteMeshNodeName)
        if (cm instanceof THREE.Mesh) {
          const oldMat = cm.material
          cm.material = makeWorldChuteWaterMaterial(clock, sun.position, sunIntensityUniform)
          cm.visible = false
          cm.castShadow = false
          cm.receiveShadow = false
          cm.renderOrder = 7
          cm.userData.partPickThrough = true
          if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
          else oldMat.dispose()
          chuteMesh = cm
        }
      }

      const { mesh: jet, impactPoint, horizFwd } =
        g.kind === 'chute-and-jet'
          ? makeChuteAndSkiJumpFlow(g, clock, sun.position, sunIntensityUniform, tailY)
          : g.kind === 'spillway-chute'
            ? makeSpillwayChuteFlow(g, clock, sun.position, sunIntensityUniform, tailY)
            : makeTunnelDischargeJet(g, clock, sun.position, sunIntensityUniform, tailY)
      gateImpactPoints.push(impactPoint.clone())
      const spray = makePlungeSpray(
        impactPoint,
        horizFwd,
        g.openingWidthM,
        sunIntensityUniform,
        skyColorUniform,
        pixelRatio,
        g.index,
      )
      gltfScene.add(jet, spray.points)
      const initialOpen = Boolean(pendingGates[g.index])
      const slotIdx = gateStates.length
      if (slotIdx < MAX_GATE_IMPACTS) {
        const impactRad = Math.max(12, g.openingWidthM * 1.35)
        gateImpactsUniform.value[slotIdx].set(impactPoint.x, impactPoint.z, impactRad, initialOpen ? 1 : 0)
        gateDirsUniform.value[slotIdx].set(horizFwd.x, horizFwd.z)
      }
      gateStates.push({
        obj: node,
        baseY: node ? node.position.y : 0,
        maxLift: g.maxLiftM,
        chuteMesh,
        jet,
        spray,
        value: initialOpen ? 1 : 0,
        target: initialOpen ? 1 : 0,
      })
    }
    gateCountUniform.value = Math.min(gateStates.length, MAX_GATE_IMPACTS)

    solidOccludeTargets.push(...terrainCollisionMeshes, ...waterlineObstacleMeshes)
    interactiveGroup.add(gltfScene)
    loadedRoot = interactiveGroup
    scene.add(interactiveGroup)
    if (terrainCollisionMeshes.length) {
      terrainSampler = buildTerrainHeightSampler(terrainCollisionMeshes, meta.domainHalfExtentM)
      if (hasDownstreamRiver) {
        const dnSpec = meta.waterConfig?.proceduralDownstream
        const shore = terrainSampler.buildDownstreamShoreTexture(
          dnSpec?.yStartM ?? tailY,
          waterlineObstacleMeshes,
          dnSpec?.yEndM,
          dnSpec?.centerlineXZ?.[0]?.[1] ?? -40,
        )
        extraDisposableTextures.push(shore.texture)
        riverMat.uniforms.uShoreMap.value = shore.texture
        if (plungeMat) plungeMat.uniforms.uShoreMap.value = shore.texture

        // Add natural wet-base canyon boulders in mid-river channel to show current splitting & V-wakes
        let siteHash = 17
        for (let k = 0; k < siteId.length; k++) siteHash = (siteHash * 31 + siteId.charCodeAt(k)) % 997
        const { group: boulderGroup, rocks } = buildRiverBoulders(
          shore,
          dnSpec,
          dnSpec?.yStartM ?? tailY,
          gateImpactPoints,
          meta.waterConfig?.plungeZoneThree,
          siteHash,
          meta.domainHalfExtentM,
        )
        if (rocks.length) {
          gltfScene.add(boulderGroup)
          for (let rIdx = 0; rIdx < Math.min(rocks.length, MAX_RIVER_ROCKS); rIdx++) {
            const rk = rocks[rIdx]
            riverRocksUniform.value[rIdx].set(rk.x, rk.z, rk.r, 1.0)
          }
          boulderSpray = makeBoulderSpray(rocks, sunIntensityUniform, pixelRatio)
          gltfScene.add(boulderSpray.points)
          downstreamWaterMeshes.push(boulderSpray.points)
        }
      }
    }
    renderer.shadowMap.needsUpdate = true
    refreshReflections()

    picker = mountDamPartPicking(
      canvas, camera, interactiveGroup, occluders, onPartSelect, onPartAnchor, meta.damParts,
    )
    if (pendingSelectedPart) picker.selectPart(pendingSelectedPart)
    preset(activeCamera)

    // Non-blocking async load of multi-resolution full-basin & reservoir extension GLB
    if (meta.basinExtension?.modelUrl) {
      const extHref = resolveAssetHref(meta.basinExtension.modelUrl, av?.basinExtension)
      void fetch(extHref, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error(`Basin extension HTTP ${res.status}`)
          return res.arrayBuffer()
        })
        .then((buf) => dracoGltf.loader.parseAsync(buf, new URL('.', extHref).href))
        .then(({ scene: extScene }) => {
          if (disposed) return
          const extGroup = new THREE.Group()
          extGroup.name = `RealDemBasinExtension_${siteId}`
          extScene.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return
            obj.userData.partPickThrough = true
            obj.castShadow = false
            obj.receiveShadow = false
            if (obj.name === 'Basin_Reservoir_Water') {
              const oldMat = obj.material
              obj.material = makeBasinReservoirWaterMaterial(
                clock,
                waveNormalTex,
                sun.position,
                sunIntensityUniform,
                skyColorUniform,
                basinWaterAlphaUniform,
                sharedReflTexUniform,
                sharedReflMatrixUniform,
                sharedPlanarReflMixUniform,
                ripplesUniform,
                rippleDirsUniform,
                meta.waterConfig,
              )
              if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
              else oldMat.dispose()
              obj.renderOrder = 2
              basinWaterMesh = obj
              basinWaterBaseY = obj.position.y
              waterHitTargets.push(obj)
            } else if (obj.name === 'Basin_River_Network') {
              const oldMat = obj.material
              obj.material = makeBasinRiverNetworkMaterial(clock)
              if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
              else oldMat.dispose()
              obj.renderOrder = 4
              basinRiverMesh = obj
              fieldHiddenBasinOverlays.push(obj)
              downstreamWaterMeshes.push(obj)
            } else if (obj.name === 'Basin_Edge_Skirt') {
              const oldMat = obj.material
              obj.material = makeBasinHoloWallMaterial(clock, camAltUniform, meta.basinExtension?.basinSpanM)
              if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
              else oldMat.dispose()
              obj.renderOrder = 1
              fieldHiddenBasinOverlays.push(obj)
            } else if (obj.name === 'Basin_Glow_Curtain') {
              const oldMat = obj.material
              obj.material = makeBasinGlowCurtainMaterial(clock, camAltUniform, meta.basinExtension?.basinSpanM)
              if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
              else oldMat.dispose()
              obj.renderOrder = 5
              fieldHiddenBasinOverlays.push(obj)
            } else if (obj.material instanceof THREE.MeshStandardMaterial) {
              dimmableTerrainMaterials.add(obj.material)
              if (obj.name === 'Basin_Terrain_Mid') {
                basinMidMesh = obj
                basinDrapeTargets.push(obj)
                enhanceBasinMidTerrain(obj.material, terrainPbr, meta.terrainConfig, poolY)
                attachUnifiedBathymetryShader(obj.material, bathUniforms, false, 'basin_mid')
                attachFieldDarkTerrainShader(obj.material, fieldDarkModeUniform, 'basin_mid')
              } else if (obj.name === 'Basin_Terrain_Outer') {
                basinDrapeTargets.push(obj)
                obj.material.metalness = 0.0
                obj.material.roughness = Math.max(obj.material.roughness, 0.90)
                attachFieldDarkTerrainShader(obj.material, fieldDarkModeUniform, 'basin_outer')
              } else {
                obj.material.metalness = 0.0
                obj.material.roughness = Math.max(obj.material.roughness, 0.88)
                attachFieldDarkTerrainShader(obj.material, fieldDarkModeUniform, `basin_other_${obj.name}`)
              }
            }
          })
          extGroup.add(extScene)
          const holoGrid = makeBasinHoloGridMesh(
            clock,
            camAltUniform,
            meta.basinExtension?.basinCenterThree,
            meta.basinExtension?.basinSpanM,
          )
          fieldHiddenBasinOverlays.push(holoGrid)
          extGroup.add(holoGrid)
          basinExtensionRoot = extGroup
          scene.add(extGroup)
          carveBasinMidUnderHdField()
          if (watershedController && basinDrapeTargets.length) {
            watershedController.drapeOntoTerrain(basinDrapeTargets, elevations.display_pool_level + 160)
          }
          if (fieldConfig.mode !== 'off') applyFieldBackdropState(true)
          else applyWaterDisplayState()
        })
        .catch(() => {
          // Basin extension is additive; keep local 1:1 dam scene fully operational if unavailable
        })
    }

    // Optional high-resolution 35 m pre-impoundment canyon underwater bathymetry GLB
    if (meta.basinExtension?.hdBathymetryUrl) {
      const hdHref = resolveAssetHref(meta.basinExtension.hdBathymetryUrl, av?.hdBathymetry)
      void fetch(hdHref, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error(`HD bathymetry HTTP ${res.status}`)
          return res.arrayBuffer()
        })
        .then((buf) => dracoGltf.loader.parseAsync(buf, new URL('.', hdHref).href))
        .then(({ scene: hdScene }) => {
          if (disposed) return
          const hdGroup = new THREE.Group()
          hdGroup.name = `RealDemHdBathymetry_${siteId}`
          hdScene.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return
            obj.userData.partPickThrough = true
            obj.castShadow = false
            obj.receiveShadow = false
            if (obj.name === 'Basin_Water_HD') {
              const oldMat = obj.material
              obj.material = makeBasinReservoirWaterMaterial(
                clock,
                waveNormalTex,
                sun.position,
                sunIntensityUniform,
                skyColorUniform,
                basinWaterAlphaUniform,
                sharedReflTexUniform,
                sharedReflMatrixUniform,
                sharedPlanarReflMixUniform,
                ripplesUniform,
                rippleDirsUniform,
                meta.waterConfig,
              )
              if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
              else oldMat.dispose()
              obj.renderOrder = 2
              hdWaterMesh = obj
              hdWaterBaseY = obj.position.y
              waterHitTargets.push(obj)
            } else if (obj.material instanceof THREE.MeshStandardMaterial) {
              dimmableTerrainMaterials.add(obj.material)
              enhanceHdBathymetryPbr(obj.material, terrainPbr)
              attachUnifiedBathymetryShader(obj.material, bathUniforms, true, 'hd_bathymetry')
              attachFieldDarkTerrainShader(obj.material, fieldDarkModeUniform, 'hd_bathymetry')
            }
          })
          hdGroup.add(hdScene)
          hdBathymetryRoot = hdGroup
          scene.add(hdGroup)
          carveBasinMidUnderHdField()
          applyWaterDisplayState()
        })
        .catch(() => {
          // Additive HD bathymetry enhancement
        })
    }

    // Optional 3D reservoir thermal/velocity field grid visualization
    if (meta.basinExtension?.fieldGridUrl) {
      const fieldHref = resolveAssetHref(meta.basinExtension.fieldGridUrl, av?.fieldGrid)
      void fetch(fieldHref, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error(`Field grid HTTP ${res.status}`)
          return res.json() as Promise<ReservoirFieldGridAsset>
        })
        .then((fieldAsset) => {
          if (disposed) return
          fieldController = createReservoirField3D(fieldAsset)
          scene.add(fieldController.group)
          carveBasinMidUnderHdField()
          onFieldReady?.(fieldAsset)
          if (fieldConfig.mode !== 'off') {
            const reading = fieldController.updateConfig(fieldConfig)
            onFieldProbe?.(reading)
            applyFieldBackdropState(true)
            const camPreset = fieldAsset.presets[fieldConfig.mode]
            if (camPreset) {
              placeCamera(toVec3(camPreset.position), toVec3(camPreset.focus))
            }
          }
        })
        .catch(() => {
          // Additive 3D field module
        })
    }

    // Optional full-chain watershed subbasin vector & hydrological control stations overlay
    if (meta.basinExtension?.watershedChainUrl) {
      const wsHref = resolveAssetHref(meta.basinExtension.watershedChainUrl, av?.watershedChain)
      void fetch(wsHref, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error(`Watershed chain GeoJSON HTTP ${res.status}`)
          return res.json() as Promise<WatershedChainGeoJson>
        })
        .then((wsAsset) => {
          if (disposed) return
          watershedController = createWatershedChain3D(wsAsset)
          scene.add(watershedController.group)
          if (basinDrapeTargets.length) {
            watershedController.drapeOntoTerrain(basinDrapeTargets, elevations.display_pool_level + 160)
          }
          watershedController.updateState(pendingWatershedState)
        })
        .catch(() => {
          // Additive watershed chain vector overlay
        })
    }

    return meta
  })()

  function tick(timestamp: number) {
    const dt = last === undefined ? 0 : Math.min((timestamp - last) / 1000, 0.05)
    last = timestamp
    if (!disposed && !document.hidden && visible && sized && !renderer.getContext().isContextLost()) {
      clock.value += dt
      updateCamera()
      sunIntensityUniform.value = sun.intensity
      if (scene.background instanceof THREE.Color) skyColorUniform.value.copy(scene.background)

      let totalOpen = 0
      for (let i = 0; i < gateStates.length; i++) {
        const gs = gateStates[i]
        const next = Math.abs(gs.value - gs.target) < 0.002
          ? gs.target
          : THREE.MathUtils.damp(gs.value, gs.target, 5, dt)
        if (next !== gs.value) {
          renderer.shadowMap.needsUpdate = true
          if (next === gs.target) refreshReflections()
        }
        gs.value = next
        totalOpen += next
        if (i < MAX_GATE_IMPACTS) gateImpactsUniform.value[i].w = next
        if (gs.obj) gs.obj.position.y = gs.baseY + gs.maxLift * next
        if (gs.chuteMesh) {
          gs.chuteMesh.visible = next > 0.02
          ;(gs.chuteMesh.material as THREE.ShaderMaterial).uniforms.openness.value = next
        }
        gs.jet.visible = next > 0.02
        ;(gs.jet.material as THREE.ShaderMaterial).uniforms.openness.value = next
        gs.spray.update(dt, next)
      }
      if (toggleNodesHideWhenOpen.length || toggleNodesShowWhenOpen.length) {
        const anyOpen = totalOpen > 0.08
        for (const n of toggleNodesHideWhenOpen) n.visible = !anyOpen
        for (const n of toggleNodesShowWhenOpen) n.visible = anyOpen
      }
      const openFrac = gateStates.length > 0 ? totalOpen / gateStates.length : 0
      const targetRiverSpeed = 0.22 + openFrac * 2.48
      const targetPlungeSpeed = 0.03 + openFrac * 2.55
      riverSpeedUniform.value = THREE.MathUtils.damp(riverSpeedUniform.value, targetRiverSpeed, 2.2, dt)
      riverFlowPhaseUniform.value += dt * riverSpeedUniform.value
      plungeSpeedUniform.value = THREE.MathUtils.damp(plungeSpeedUniform.value, targetPlungeSpeed, 2.4, dt)
      plungeFlowPhaseUniform.value += dt * plungeSpeedUniform.value
      dischargeEnergyUniform.value = THREE.MathUtils.damp(dischargeEnergyUniform.value, openFrac, 2.6, dt)
      boulderSpray?.update(dt, riverSpeedUniform.value, dischargeEnergyUniform.value)
      cursorSplash.update(dt)
      fieldController?.tick(clock.value)
      renderer.render(scene, camera)
      picker?.updateAnchor()
    }
    if (!disposed) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return {
    ready,
    preset,
    focusPart,
    selectPart(id: string | null) {
      pendingSelectedPart = id
      picker?.selectPart(id)
    },
    setWeather: applyWeather,
    setGate(index: number, open: boolean) {
      if (index >= 0 && index < pendingGates.length) pendingGates[index] = open
      if (gateStates[index]) gateStates[index].target = open ? 1 : 0
    },
    setWaterMode(mode: ReservoirWaterMode) {
      waterDisplayMode = mode
      applyWaterDisplayState()
    },
    setWaterLevelOffset(offsetM: number) {
      if (Math.abs(waterLevelOffsetM - offsetM) < 0.01) return
      waterLevelOffsetM = offsetM
      applyWaterDisplayState()
    },
    setFieldConfig(config: ReservoirFieldConfig) {
      applyFieldConfig(config)
    },
    selectFieldProbe(probeId: string) {
      if (!fieldController) return
      const reading = fieldController.selectProbe(probeId)
      onFieldProbe?.(reading)
    },
    setWatershedChain(state: WatershedChainLiveValues) {
      const wasVisible = pendingWatershedState.visible
      pendingWatershedState = state
      watershedController?.updateState(state)
      // 首次开启全链条产汇流覆盖层时，自动将镜头对焦到“玛曲→34子流域→玛尔挡→军功”165 km 控制区
      if (state.visible && !wasVisible && siteId === 'maerdang') {
        placeCamera(new THREE.Vector3(-42000, 152000, -108000), new THREE.Vector3(18000, 950, 68000))
      }
    },
    dispose() {
      disposed = true
      controller.abort()
      fieldController?.dispose()
      watershedController?.dispose()
      dracoGltf.dispose()
      cancelAnimationFrame(frame)
      picker?.dispose()
      weather.dispose()
      terrainPbr.dispose()
      skyDome.mesh.geometry.dispose()
      ;(skyDome.mesh.material as THREE.Material).dispose()
      cursorSplash.points.geometry.dispose()
      ;(cursorSplash.points.material as THREE.Material).dispose()
      resizeObserver.disconnect()
      visObserver.disconnect()
      controls.dispose()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('pointerdown', onWaterPointerDown)
      canvas.removeEventListener('pointerup', onWaterPointerUp)

      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      const textures = new Set<THREE.Texture>(extraDisposableTextures)
      for (const rootObj of [loadedRoot, basinExtensionRoot, hdBathymetryRoot]) {
        if (!rootObj) continue
        rootObj.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Points)) return
          geometries.add(obj.geometry)
          const slots: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material]
          for (const mat of slots) {
            materials.add(mat)
            for (const val of Object.values(mat)) {
              if (val instanceof THREE.Texture) textures.add(val)
            }
          }
        })
      }
      for (const r of reflectors) {
        geometries.delete(r.geometry)
        materials.delete(r.material as THREE.Material)
        r.geometry.dispose()
        r.dispose()
      }
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      for (const t of textures) {
        if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) t.image.close()
        t.dispose()
      }
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
