import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { resolveAssetHref, resolveAssetUrl } from '@/config/assetBase'
import { getRealSceneDescriptor } from '@/data/realSceneRegistry'
import { createDracoGltfLoader } from './gltfLoader'
import { mountDamPartPicking, type DamPartAnchor } from './damPartPicking'
import { mountDamWeather, type DamWeather } from './virtualDamWeather'
import { configureReflections } from './reflectiveWater'
import type { DamCamera } from './virtualDam'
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

export interface RealDemMeta {
  readonly version: number
  readonly schemaVersion?: string
  readonly siteId: string
  readonly siteName?: string
  readonly modelUrl: string
  readonly waterDataUrl: string
  readonly geoSplatUrl?: string
  readonly foliageBinUrl?: string
  readonly assetVersions?: {
    readonly model?: string
    readonly waterData?: string
    readonly geoSplat?: string
    readonly foliage?: string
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
  readonly damParts: readonly (DamPart & { readonly nodeName: string })[]
  readonly sources: readonly string[]
}

export interface RealDemSceneInstance {
  readonly ready: Promise<RealDemMeta>
  preset(id: DamCamera): void
  focusPart(partId: string, id: DamCamera): void
  selectPart(id: string | null): void
  setWeather(weather: DamWeather): void
  setGate(index: number, open: boolean): void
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

function makeAlpineSkyDome(clock: { value: number }, sunDir: THREE.Vector3) {
  const uniforms = {
    time: clock,
    uSunDir: { value: sunDir.clone().normalize() },
    uZenith: { value: new THREE.Color('#1f5d9c') },
    uHorizon: { value: new THREE.Color('#b6d6ea') },
    uCloudColor: { value: new THREE.Color('#ffffff') },
    uCloudCover: { value: 0.42 },
    uSunStrength: { value: 1.0 },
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
          sky = mix(vec3(0.28, 0.35, 0.38), uHorizon, smoothstep(-0.22, 0.015, d.y));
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

function enhanceTerrainMaterialV3(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  geoSplatTex: THREE.Texture,
  poolHeight: number,
  halfExtentM: number,
  isBoulderMesh = false,
  visual?: RealDemTerrainVisualConfig,
  wetRimAlwaysOnShore = false,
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
  material.onBeforeCompile = (shader) => {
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
  material.customProgramCacheKey = () => 'triplanar_liujiaxia_v2'
  material.onBeforeCompile = (shader) => {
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
) {
  const wetPool = cfg.wetPoolY ?? 105.0
  const wetTail = cfg.wetTailY ?? 5.8
  material.customProgramCacheKey = () => 'triplanar_gongboxia_v4'
  material.onBeforeCompile = (shader) => {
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
) {
  const useGrass = Boolean(cfg.useGrassLayer)
  const wetPool = cfg.wetPoolY ?? 204.0
  const wetTail = cfg.wetTailY ?? 6.0
  material.roughness = 0.92
  material.metalness = 0.0
  material.customProgramCacheKey = () => `triplanar_granite_${useGrass ? 'grass' : 'rock'}_${wetPool}`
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
          diffuseColor.rgb *= ratio * strata * mix(0.68, 1.18, grCrack) * mix(0.86, 1.12, fineGrit) * mix(0.68, 1.08, cav) * cliffCool;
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

function enhanceTerrainKanbula(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  cfg: RealDemTerrainConfig,
) {
  const wetPool = cfg.wetPoolY ?? 130.0
  const wetTail = cfg.wetTailY ?? 10.0
  material.roughness = 0.94
  material.metalness = 0.0
  material.customProgramCacheKey = () => `triplanar_kanbula_${wetPool}`
  material.onBeforeCompile = (shader) => {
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
        varying vec3 vWorld;
        varying vec4 vReflected;

        void main() {
          vec3 toCam = cameraPosition - vWorld;
          float dist = length(toCam);
          vec3 V = toCam / max(dist, 0.001);

          vec2 mapUv = clamp(vec2((vWorld.x + uHalfExtent) / (2.0 * uHalfExtent), (-vWorld.z + uHalfExtent) / (2.0 * uHalfExtent)), 0.002, 0.998);
          vec3 wData = texture2D(uWaterData, mapUv).rgb;
          float waterDepth = wData.r * uDepthScale;
          float shoreDist = wData.g * 55.0;
          float canyonSun = mix(0.32, 1.0, wData.b);
          float edgeDist = shoreDist;

          float t = time * 0.92;
          vec2 wp = vWorld.xz;
          vec3 n1 = texture2D(uWaveNormal, wp * 0.017 + vec2(t * 0.055, -t * 0.038)).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uWaveNormal, wp * 0.046 + vec2(-t * 0.088, t * 0.068)).xyz * 2.0 - 1.0;
          vec3 n3 = texture2D(uWaveNormal, wp * 0.135 + vec2(t * 0.125, t * 0.105)).xyz * 2.0 - 1.0;
          float fineFade = 1.0 - smoothstep(140.0, 720.0, dist);
          float midFade = 1.0 - smoothstep(420.0, 1500.0, dist);
          vec2 slopeXZ = n1.xy * 0.28 + n2.xy * (0.24 * midFade) + n3.xy * (0.16 * fineFade);
          vec3 N = normalize(vec3(slopeXZ.x, 1.0, slopeXZ.y));

          float optDepth = max(0.3, waterDepth);
          float shallowT = exp(-optDepth * 0.26);
          float deepT = 1.0 - exp(-optDepth * 0.075);
          vec3 bodyCol = mix(uShallowCol, uDeepCol, deepT);
          bodyCol = mix(bodyCol, vec3(0.24, 0.43, 0.31), shallowT * 0.72);
          float sss = pow(max(0.0, dot(V, -uSunDir + N * 0.45)), 3.0) * 0.10 * canyonSun * uSunIntensity * 0.45;
          bodyCol = bodyCol * (0.48 + 0.58 * canyonSun) * (0.62 + 0.22 * uSunIntensity) + vec3(0.06, 0.20, 0.16) * sss;

          float NdotV = max(0.001, dot(N, V));
          float fresnel = 0.025 + 0.975 * pow(1.0 - NdotV, 4.4);
          vec2 reflBase = vReflected.xy / max(0.0001, vReflected.w);
          vec2 distort = slopeXZ * mix(0.20, 0.06, smoothstep(80.0, 950.0, dist));
          vec2 rUv = clamp(reflBase + distort, vec2(0.004), vec2(0.996));
          vec2 tap = vec2(0.0014, 0.0020);
          vec3 mirror = texture2D(tDiffuse, rUv).rgb * 0.44
            + texture2D(tDiffuse, rUv + vec2(tap.x, 0.0)).rgb * 0.14
            + texture2D(tDiffuse, rUv - vec2(tap.x, 0.0)).rgb * 0.14
            + texture2D(tDiffuse, rUv + vec2(0.0, tap.y)).rgb * 0.14
            + texture2D(tDiffuse, rUv - vec2(0.0, tap.y)).rgb * 0.14;
          float reflEdge = smoothstep(0.0, 0.065, min(min(reflBase.x, 1.0 - reflBase.x), min(reflBase.y, 1.0 - reflBase.y)));
          mirror = mix(mix(uSkyColor * 0.78, uSkyColor * 1.05, 1.0 - NdotV), mirror, reflEdge);

          vec3 H = normalize(uSunDir + V);
          float NdotH = max(0.0, dot(N, H));
          float rough = mix(0.065, 0.14, clamp(1.0 - fineFade, 0.0, 1.0));
          float a2 = rough * rough * rough * rough;
          float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
          float spec = min((a2 / max(0.0001, 3.14159 * denom * denom)) * 0.055, 2.2) * canyonSun * smoothstep(0.4, 2.0, uSunIntensity);

          float foamNoise = (n2.x * 0.5 + 0.5) * 0.6 + (n3.y * 0.5 + 0.5) * 0.4;
          float foamBand = (1.0 - smoothstep(0.0, 3.4, edgeDist)) * smoothstep(0.36, 0.76, foamNoise + (1.0 - edgeDist / 3.4) * 0.35);
          float lap = sin(edgeDist * 2.8 - time * 2.4 + n1.x * 4.0) * 0.5 + 0.5;
          float foam = clamp(foamBand * (0.45 + 0.55 * lap) * 0.52, 0.0, 0.62);

          vec3 col = mix(bodyCol, mirror, clamp(0.14 + fresnel * 0.82, 0.0, 0.94));
          col += vec3(1.0, 0.96, 0.86) * spec;
          col = mix(col, vec3(0.84, 0.91, 0.89), foam);

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
    },
  })
  plane.rotation.x = -Math.PI / 2
  plane.position.y = height
  // Three.js Reflector deep-clones shader.uniforms internally; rebind live clock & weather uniforms by reference.
  const waterMat = plane.material as THREE.ShaderMaterial
  waterMat.fog = true
  waterMat.uniforms.time = clock
  waterMat.uniforms.uSunIntensity = sunIntensityUniform
  waterMat.uniforms.uSkyColor = skyColorUniform
  return plane
}

function makeDownstreamRiverMaterial(
  clock: { value: number },
  waveNormalTex: THREE.DataTexture,
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  skyColorUniform: { value: THREE.Color },
  dischargeEnergyUniform: { value: number },
  waterCfg?: RealDemWaterConfig,
) {
  const plunge = waterCfg?.plungeZoneThree ?? { cx: -12.0, cz: -195.0, rx: 36.0, rz: 45.0 }
  const plunge2 = waterCfg?.secondaryPlungeZoneThree
  const tail = waterCfg?.tailraceZoneThree ?? { cx: 48.0, cz: -176.0, rx: 24.0, rz: 24.0 }
  const riverDark = toVec3(waterCfg?.riverBaseDark ?? [0.055, 0.22, 0.21])
  const riverLight = toVec3(waterCfg?.riverBaseLight ?? [0.14, 0.34, 0.29])

  return new THREE.ShaderMaterial({
    fog: true,
    side: THREE.DoubleSide,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: clock,
      uWaveNormal: { value: waveNormalTex },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunIntensity: sunIntensityUniform,
      uSkyColor: skyColorUniform,
      uDischarge: dischargeEnergyUniform,
      uPlunge: { value: new THREE.Vector4(plunge.cx, plunge.cz, plunge.rx, plunge.rz) },
      uPlunge2: { value: new THREE.Vector4(plunge2?.cx ?? 0, plunge2?.cz ?? 0, plunge2?.rx ?? 1, plunge2?.rz ?? 1) },
      uHasPlunge2: { value: plunge2 ? 1.0 : 0.0 },
      uTailrace: { value: new THREE.Vector4(tail.cx, tail.cz, tail.rx, tail.rz) },
      uRiverDark: { value: riverDark },
      uRiverLight: { value: riverLight },
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time;
      uniform sampler2D uWaveNormal;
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
      ${turbulenceGLSL}

      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float flowT = time * (1.85 + 1.45 * uDischarge);
        vec3 n1 = texture2D(uWaveNormal, vec2(vWorld.x * 0.032, vWorld.z * 0.028 + flowT * 0.28)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uWaveNormal, vec2(vWorld.x * 0.078 - 0.1, vWorld.z * 0.068 + flowT * 0.46)).xyz * 2.0 - 1.0;
        vec3 N = normalize(vec3((n1.x + n2.x) * 0.28, 1.0, (n1.y + n2.y) * 0.34));

        float NdotV = max(0.001, dot(N, V));
        float fresnel = 0.04 + 0.90 * pow(1.0 - NdotV, 4.0);
        vec3 riverBase = mix(uRiverDark, uRiverLight, clamp(0.45 + n1.x * 0.35, 0.0, 1.0));
        vec3 skyRefl = mix(uSkyColor * 0.72, uSkyColor * 1.04, 1.0 - NdotV);

        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(0.0, dot(N, H)), 96.0) * 0.56 * smoothstep(0.4, 2.0, uSunIntensity);

        vec2 dp = (vWorld.xz - uPlunge.xy) / max(uPlunge.zw, vec2(1.0));
        float jetZone = exp(-dot(dp, dp));
        if (uHasPlunge2 > 0.5) {
          vec2 dp2 = (vWorld.xz - uPlunge2.xy) / max(uPlunge2.zw, vec2(1.0));
          jetZone = max(jetZone, exp(-dot(dp2, dp2)));
        }
        float wakeFlow = time * (3.6 + 2.8 * uDischarge);
        float wakeNoise = turb(vec2(vWorld.x * 0.14 + n1.x * 0.45, vWorld.z * 0.095 + wakeFlow));
        float wakeStreaks = turb(vec2(vWorld.x * 0.28 - n2.y * 0.35, vWorld.z * 0.065 + wakeFlow * 1.35));
        float boilBand = sin(vWorld.z * 0.36 + wakeFlow * 2.2 + wakeNoise * 4.0) * 0.5 + 0.5;
        float baseBaffleFoam = smoothstep(0.48, 0.80, wakeNoise + jetZone * 0.22) * jetZone * 0.32;
        float dischargeFoam = smoothstep(0.38, 0.76, wakeNoise * 0.48 + wakeStreaks * 0.34 + boilBand * 0.28 + jetZone * 0.34) * jetZone * uDischarge * 0.92;
        float wakeFoam = clamp(baseBaffleFoam + dischargeFoam, 0.0, 0.90);

        vec2 dt = (vWorld.xz - uTailrace.xy) / max(uTailrace.zw, vec2(1.0));
        float tailZone = exp(-dot(dt, dt));
        float tailFoam = smoothstep(0.48, 0.82, wakeNoise) * tailZone * 0.36;

        vec3 col = mix(riverBase, skyRefl, clamp(0.16 + fresnel * 0.64, 0.0, 0.84)) + vec3(0.96, 0.98, 0.95) * spec;
        col = mix(col, vec3(0.90, 0.96, 0.96), clamp(wakeFoam + tailFoam, 0.0, 0.88));

        gl_FragColor = vec4(col, 1.0);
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
): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []

  if (spec.kind === 'rect') {
    const geo = new THREE.PlaneGeometry(spec.width ?? 1200, spec.length ?? 1400, 48, 48)
    geo.rotateX(-Math.PI / 2)
    const mesh = new THREE.Mesh(geo, material)
    mesh.name = 'Water_Downstream_Procedural'
    mesh.position.set(spec.centerX ?? 0, spec.elevationY ?? 0.5, spec.centerZ ?? -750)
    mesh.userData.partPickThrough = true
    meshes.push(mesh)
  } else if (spec.kind === 'ribbon' && spec.centerlineXZ && spec.centerlineXZ.length >= 2) {
    const pts = spec.centerlineXZ
    const nRows = pts.length - 1
    const nCols = 12
    const positions: number[] = []
    const uvs: number[] = []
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
      const nx = -tz / tLen
      const nz = tx / tLen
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
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, material)
    mesh.name = 'Water_Downstream_Ribbon'
    mesh.userData.partPickThrough = true
    meshes.push(mesh)
  }

  if (spec.plungePool) {
    const pp = spec.plungePool
    if (pp.kind === 'rect') {
      const geo = new THREE.PlaneGeometry(pp.width ?? 100, pp.length ?? 220, 24, 36)
      geo.rotateX(-Math.PI / 2)
      const mesh = new THREE.Mesh(geo, material)
      mesh.name = 'Water_PlungePool_Procedural'
      mesh.position.set(pp.centerX ?? 0, pp.elevationY, pp.centerZ ?? -126)
      mesh.userData.partPickThrough = true
      meshes.push(mesh)
    } else if (pp.kind === 'curved-transition') {
      const rows = 36
      const cols = 14
      const z0 = pp.zStart ?? -188
      const z1 = pp.zEnd ?? -452
      const x0 = pp.xStart ?? -232
      const x1 = pp.xEnd ?? 66
      const hwBase = pp.halfWidthBase ?? 58
      const hwBulge = pp.halfWidthBulge ?? 18
      const positions: number[] = []
      const uvs: number[] = []
      const indices: number[] = []
      for (let r = 0; r <= rows; r++) {
        const l = r / rows
        const wz = THREE.MathUtils.lerp(z0, z1, l)
        const s = l < 0.32 ? 0 : l > 0.96 ? 1 : (() => { const g = (l - 0.32) / 0.64; return g * g * (3 - 2 * g) })()
        const cx = THREE.MathUtils.lerp(x0, x1, s)
        const hw = hwBase + hwBulge * Math.sin(l * Math.PI)
        for (let c = 0; c <= cols; c++) {
          const u = c / cols
          positions.push(cx + (u * 2 - 1) * hw, pp.elevationY, wz)
          uvs.push(u, l)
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
      geo.setIndex(indices)
      geo.computeVertexNormals()
      const mesh = new THREE.Mesh(geo, material)
      mesh.name = 'Water_PlungePool_Transition'
      mesh.userData.partPickThrough = true
      meshes.push(mesh)
    }
  }
  return meshes
}

function makeWorldChuteWaterMaterial(clock: { value: number }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { time: clock, openness: { value: 0 } },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float openness;
      varying vec3 vWorldPos;
      ${turbulenceGLSL}
      void main() {
        vec2 flowDir = vec2(0.566, -0.824);
        vec2 perpDir = vec2(0.824, 0.566);
        float along = dot(vWorldPos.xz, flowDir);
        float across = dot(vWorldPos.xz, perpDir);
        float s1 = turb(vec2(across * 0.42, along * 0.08 - time * 8.5));
        float s2 = patchNoise(vec2(across * 1.15, along * 0.20 - time * 13.5));
        float foam = clamp(0.42 + s1 * 0.46 + s2 * 0.30, 0.0, 1.0);
        vec3 col = mix(vec3(0.24, 0.56, 0.62), vec3(0.95, 0.98, 0.99), smoothstep(0.28, 0.80, foam));
        float alpha = (0.76 + 0.22 * foam) * smoothstep(0.02, 0.22, openness);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

function makeDischargeMaterial(clock: { value: number }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { time: clock, openness: { value: 0 } },
    vertexShader: `
      uniform float time;
      uniform float openness;
      varying vec2 vUv;
      ${turbulenceGLSL}
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave1 = turb(vec2(uv.x * 4.2, uv.y * 12.0 - time * 8.2));
        float wave2 = sin(uv.y * 28.0 - time * 14.0 + uv.x * 6.0) * 0.5 + 0.5;
        float surge = ((wave1 - 0.48) * 1.9 + (wave2 - 0.5) * 0.75) * openness * smoothstep(0.03, 0.35, uv.y);
        pos.y += surge;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float openness;
      varying vec2 vUv;
      ${turbulenceGLSL}
      void main() {
        float t = time * 8.6;
        vec2 pFlow = vec2(vUv.x * 5.0, vUv.y * 11.0 - t * 0.64);
        vec2 warp = vec2(
          turb(pFlow * 0.75 + vec2(1.7, -t * 0.24)),
          patchNoise(pFlow * 0.92 - vec2(0.0, t * 0.34))
        );
        float streaks = turb(vec2(vUv.x * 9.5 + (warp.x - 0.5) * 2.2, vUv.y * 6.2 - t * 0.86));
        float crests = patchNoise(vec2(vUv.x * 4.4 + (warp.y - 0.5) * 1.4, vUv.y * 17.5 - t * 1.18));
        float rollWave = sin(vUv.y * 24.0 - t * 1.85 + streaks * 4.6) * 0.5 + 0.5;

        float accel = smoothstep(0.10, 0.72, vUv.y);
        float plunge = smoothstep(0.60, 0.78, vUv.y) * (1.0 - smoothstep(0.84, 0.98, vUv.y));
        float foamRibbon = smoothstep(0.46, 0.76, streaks * 0.62 + crests * 0.38 + accel * 0.14);
        float waveCrest = smoothstep(0.56, 0.88, rollWave * 0.64 + streaks * 0.36) * (0.38 + 0.62 * accel);
        float air = clamp(foamRibbon * 0.68 + waveCrest * 0.44 + plunge * (0.42 + 0.36 * crests), 0.0, 1.0);

        vec3 coreDark = vec3(0.055, 0.245, 0.285);
        vec3 coreMid = vec3(0.16, 0.46, 0.48);
        vec3 foamWhite = vec3(0.93, 0.98, 0.99);
        vec3 waterBody = mix(coreDark, coreMid, clamp(0.24 + streaks * 0.56 + accel * 0.20, 0.0, 1.0));
        vec3 col = mix(waterBody, foamWhite, smoothstep(0.22, 0.86, air));

        float edge = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        float tail = 1.0 - smoothstep(0.78, 1.0, vUv.y);
        float alpha = (0.78 + 0.20 * air) * edge * tail * smoothstep(0.02, 0.24, openness);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

function makeTunnelDischargeJet(gate: RealDemGateSpec, clock: { value: number }, defaultTailY = 0) {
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

  const rows = 28
  const cols = 10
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

  const mesh = new THREE.Mesh(geometry, makeDischargeMaterial(clock))
  mesh.visible = false
  mesh.renderOrder = 8
  mesh.userData.partPickThrough = true
  return { mesh, impactPoint, horizFwd }
}

/** Aerated cascade flow hugging a concrete spillway/sluice chute down into the stilling basin. */
function makeSpillwayChuteFlow(gate: RealDemGateSpec, clock: { value: number }, defaultTailY = 0) {
  const start = blenderToThree(gate.portalBlender[0], gate.portalBlender[1], gate.portalBlender[2])
  const endB = gate.chuteEndBlender ?? [gate.portalBlender[0], gate.portalBlender[1] + 48, 0.2]
  const end = blenderToThree(endB[0], endB[1], endB[2])
  const tailY = gate.landingY ?? defaultTailY

  const horizFwd = new THREE.Vector3(end.x - start.x, 0, end.z - start.z).normalize()
  const rightVec = new THREE.Vector3(-horizFwd.z, 0, horizFwd.x).normalize()

  const rows = 26
  const cols = 10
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

  const mesh = new THREE.Mesh(geometry, makeDischargeMaterial(clock))
  mesh.visible = false
  mesh.renderOrder = 8
  mesh.userData.partPickThrough = true
  return { mesh, impactPoint: end.clone(), horizFwd }
}

/** Two-stage spillway chute + parabolic ski-jump flip-bucket jet (for high-head canyon spillways). */
function makeChuteAndSkiJumpFlow(gate: RealDemGateSpec, clock: { value: number }, defaultTailY = 0) {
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

  const rows = 42
  const cols = 10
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
      const t = fj * tImpact
      p.copy(lip).addScaledVector(v0, t)
      p.y += 1.35 * (1 - fj) - 0.5 * g * t * t
      p.y = Math.max(tailY + 0.35, p.y)
      curRight.copy(chuteRight).lerp(jetRight, Math.min(1, fj * 1.8)).normalize()
      spread = lipSpread + 1.15 * fj * fj
      arch = THREE.MathUtils.lerp(1.25, 0.85, fj)
    } else {
      const uRun = (v - 0.90) / 0.10
      p.copy(impactPoint).addScaledVector(jetFwd, uRun * 24.0)
      p.y = tailY + Math.max(0.2, 0.7 * (1 - uRun))
      curRight.copy(jetRight)
      spread = lipSpread + 1.15 + 0.35 * uRun
      arch = 0.65 * (1 - uRun * 0.5)
    }
    for (let c = 0; c <= cols; c++) {
      const u = c / cols
      const lat = (u * 2 - 1) * halfW0 * spread
      const dome = Math.sin(u * Math.PI) * arch
      positions.push(p.x + curRight.x * lat, p.y + dome, p.z + curRight.z * lat)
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

  const mesh = new THREE.Mesh(geometry, makeDischargeMaterial(clock))
  mesh.visible = false
  mesh.renderOrder = 8
  mesh.userData.partPickThrough = true
  return { mesh, impactPoint, horizFwd: jetFwd }
}

function makePlungeSpray(impactPoint: THREE.Vector3, horizFwd: THREE.Vector3) {
  const count = 135
  const positions = new Float32Array(count * 3)
  const attr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', attr)
  const bitmap = document.createElement('canvas')
  bitmap.width = bitmap.height = 32
  const ctx = bitmap.getContext('2d')!
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  glow.addColorStop(0, '#ffff')
  glow.addColorStop(0.35, '#fffb')
  glow.addColorStop(0.75, '#fff3')
  glow.addColorStop(1, '#fff0')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 32, 32)
  const map = new THREE.CanvasTexture(bitmap)
  const material = new THREE.PointsMaterial({ color: '#eefcfa', map, size: 8.4, transparent: true, opacity: 0.74, depthWrite: false })
  const points = new THREE.Points(geo, material)
  points.frustumCulled = false
  points.renderOrder = 9
  const rightVec = new THREE.Vector3(-horizFwd.z, 0, horizFwd.x).normalize()
  let seed = 4819
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const seeds = Array.from({ length: count }, () => [rand(), rand(), rand()])
  return {
    points,
    update(time: number, amount: number) {
      points.visible = amount > 0.10
      if (!points.visible) return
      const energy = THREE.MathUtils.smoothstep(amount, 0.10, 0.85)
      material.opacity = energy * 0.74
      seeds.forEach(([s0, s1, s2], i) => {
        const t = (s0 + time * (0.95 + s2 * 0.72)) % 1
        const burst = 4 * t * (1 - t)
        const forward = t * (20 + s2 * 28)
        const lateral = (s1 - 0.5) * (12 + 26 * t)
        attr.setXYZ(
          i,
          impactPoint.x + horizFwd.x * forward + rightVec.x * lateral,
          impactPoint.y + 0.5 + burst * (6.2 + s2 * 13.5),
          impactPoint.z + horizFwd.z * forward + rightVec.z * lateral,
        )
      })
      attr.needsUpdate = true
    },
  }
}

function liftAbove(height: number, floor: number, transition: number) {
  const deficit = floor - height
  if (deficit > transition) return floor
  const blend = Math.max(0, deficit + transition)
  return height + (blend * blend) / (4 * transition)
}

interface TerrainHeightSampler {
  cameraCeiling(x: number, z: number): number
  targetFloor(x: number, z: number): number
}

function buildTerrainHeightSampler(
  meshes: readonly THREE.Mesh[],
  halfExtent: number,
  gridRes = 280,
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
  }
}

const DEFAULT_JIUDIANXIA_CAMERA_PRESETS: Record<DamCamera, { position: THREE.Vector3; focus: THREE.Vector3 }> = {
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
  const sunIntensityUniform = { value: sun.intensity }
  const skyColorUniform = { value: new THREE.Color('#9ec4dc') }
  const dischargeEnergyUniform = { value: 0 }
  const waveNormalTex = createSeamlessWaveNormalTexture(256)
  const extraDisposableTextures: THREE.Texture[] = [waveNormalTex]

  const reflectors: Reflector[] = []
  const refreshReflections = () => {
    for (const r of reflectors) r.forceUpdate = true
  }
  const weather = mountDamWeather(scene, camera, skyLight, sun, clock, refreshReflections, 0.24)
  const skyDome = makeAlpineSkyDome(clock, sun.position)
  scene.add(skyDome.mesh)

  const applyWeather = (w: DamWeather) => {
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
    refreshReflections()
  }
  applyWeather('sunny')

  const terrainPbr = loadTerrainPbrPack(refreshReflections)

  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', `${descriptor.displayName} 1:1 真实 DEM 枢纽三维场景`)
  canvas.tabIndex = 0
  controls.listenToKeyEvents(canvas)
  canvas.addEventListener('webglcontextlost', onLost)
  host.append(canvas)

  let disposed = false
  let frame = 0
  let last: number | undefined
  let sized = false
  let visible = true
  let activeCamera: DamCamera = 'dam'
  let loadedRoot: THREE.Group | undefined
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

  function updateCamera() {
    controls.update()
    lookAt.copy(controls.target)
    const targetGround = terrainSampler ? terrainSampler.targetFloor(lookAt.x, lookAt.z) : waterLevelAt(lookAt.z)
    lookAt.y = liftAbove(lookAt.y, Math.max(targetGround, waterLevelAt(lookAt.z)) + 3, 7)

    camera.position.copy(orbitCamera.position)
    camera.position.y += lookAt.y - controls.target.y
    const safeEdge = Math.max(200, domainHalfExtentM - 160)
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -safeEdge, safeEdge)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -safeEdge, safeEdge)
    camera.position.y = liftAbove(camera.position.y, observationFloor(camera.position.x, camera.position.z), 18)
    camera.lookAt(lookAt)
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

    const partByNode = new Map(meta.damParts.map((p) => [p.nodeName, p]))
    const interactiveGroup = new THREE.Group()
    interactiveGroup.name = `RealDemInteractive_${siteId}`
    const occluders: THREE.Object3D[] = []
    const terrainCollisionMeshes: THREE.Mesh[] = []
    let upstreamWaterNode: THREE.Mesh | undefined
    let downstreamWaterNode: THREE.Mesh | undefined
    domainHalfExtentM = meta.domainHalfExtentM
    elevations = meta.elevationsLocalM
    const poolY = meta.elevationsLocalM.display_pool_level
    const tailY = meta.elevationsLocalM.downstream_tailwater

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
        obj.receiveShadow = true
        obj.castShadow = isBoulder
        occluders.push(obj)
        terrainCollisionMeshes.push(obj)
        if (obj.material instanceof THREE.MeshStandardMaterial) {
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
            )
          } else if (terrainShaderMode === 'embedded-pbr' && terrainCfg) {
            enhanceTerrainEmbeddedPbr(obj.material, terrainCfg)
          } else if (terrainShaderMode === 'triplanar-liujiaxia' && terrainCfg) {
            enhanceTerrainLiujiaxia(obj.material, terrainPbr, terrainCfg)
          } else if (terrainShaderMode === 'triplanar-gongboxia' && terrainCfg) {
            enhanceTerrainGongboxia(
              obj.material,
              gbxRockTex ?? terrainPbr.cliffDiff,
              gbxGravelTex ?? gbxRockTex ?? terrainPbr.screeDiff,
              terrainCfg,
            )
          } else if (terrainShaderMode === 'triplanar-granite' && terrainCfg) {
            enhanceTerrainGranite(obj.material, terrainPbr, terrainCfg)
          } else if (terrainShaderMode === 'triplanar-kanbula' && terrainCfg) {
            enhanceTerrainKanbula(obj.material, terrainPbr, terrainCfg)
          }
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
      const matched = resolvePart(obj)
      if (matched) obj.userData.damPartId = matched.id
    })

    if (folRes && folRes.ok) {
      const { mesh: foliageMesh, spriteTex } = buildLushAlpineFoliage(await folRes.arrayBuffer(), clock)
      extraDisposableTextures.push(spriteTex)
      gltfScene.add(foliageMesh)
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
        meta.waterConfig,
      )
      reflector.name = 'Water_Upstream_Reflector'
      reflector.userData.partPickThrough = true
      upstreamWaterNode.visible = false
      scene.add(reflector)
      reflectors.push(reflector)
      configureReflections(reflectors)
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
        meta.waterConfig,
      )
      reflector.name = 'Water_Upstream_Reflector'
      reflector.userData.partPickThrough = true
      scene.add(reflector)
      reflectors.push(reflector)
      configureReflections(reflectors)
    }

    const riverMat = makeDownstreamRiverMaterial(
      clock,
      waveNormalTex,
      sun.position,
      sunIntensityUniform,
      skyColorUniform,
      dischargeEnergyUniform,
      meta.waterConfig,
    )
    if (downstreamWaterNode) {
      const oldMat = downstreamWaterNode.material
      downstreamWaterNode.material = riverMat
      downstreamWaterNode.castShadow = false
      downstreamWaterNode.receiveShadow = false
      downstreamWaterNode.userData.partPickThrough = true
      if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
      else oldMat.dispose()
    } else if (meta.waterConfig?.proceduralDownstream) {
      const dnMeshes = buildProceduralDownstreamWaterMeshes(meta.waterConfig.proceduralDownstream, riverMat)
      for (const m of dnMeshes) {
        m.castShadow = false
        m.receiveShadow = false
        gltfScene.add(m)
      }
    } else {
      riverMat.dispose()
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

    for (const g of meta.gates) {
      const node = g.nodeName ? gltfScene.getObjectByName(g.nodeName) : undefined
      if (g.nodeName && !node) continue

      let chuteMesh: THREE.Mesh | undefined
      if (g.chuteMeshNodeName) {
        const cm = gltfScene.getObjectByName(g.chuteMeshNodeName)
        if (cm instanceof THREE.Mesh) {
          const oldMat = cm.material
          cm.material = makeWorldChuteWaterMaterial(clock)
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
          ? makeChuteAndSkiJumpFlow(g, clock, tailY)
          : g.kind === 'spillway-chute'
            ? makeSpillwayChuteFlow(g, clock, tailY)
            : makeTunnelDischargeJet(g, clock, tailY)
      const spray = makePlungeSpray(impactPoint, horizFwd)
      gltfScene.add(jet, spray.points)
      const initialOpen = Boolean(pendingGates[g.index])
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

    interactiveGroup.add(gltfScene)
    loadedRoot = interactiveGroup
    scene.add(interactiveGroup)
    if (terrainCollisionMeshes.length) {
      terrainSampler = buildTerrainHeightSampler(terrainCollisionMeshes, meta.domainHalfExtentM)
    }
    renderer.shadowMap.needsUpdate = true
    refreshReflections()

    picker = mountDamPartPicking(
      canvas, camera, interactiveGroup, occluders, onPartSelect, onPartAnchor, meta.damParts,
    )
    if (pendingSelectedPart) picker.selectPart(pendingSelectedPart)
    preset(activeCamera)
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
      for (const gs of gateStates) {
        const next = Math.abs(gs.value - gs.target) < 0.002
          ? gs.target
          : THREE.MathUtils.damp(gs.value, gs.target, 5, dt)
        if (next !== gs.value) {
          renderer.shadowMap.needsUpdate = true
          if (next === gs.target) refreshReflections()
        }
        gs.value = next
        totalOpen += next
        if (gs.obj) gs.obj.position.y = gs.baseY + gs.maxLift * next
        if (gs.chuteMesh) {
          gs.chuteMesh.visible = next > 0.02
          ;(gs.chuteMesh.material as THREE.ShaderMaterial).uniforms.openness.value = next
        }
        gs.jet.visible = next > 0.02
        ;(gs.jet.material as THREE.ShaderMaterial).uniforms.openness.value = next
        gs.spray.update(clock.value, next)
      }
      if (toggleNodesHideWhenOpen.length || toggleNodesShowWhenOpen.length) {
        const anyOpen = totalOpen > 0.08
        for (const n of toggleNodesHideWhenOpen) n.visible = !anyOpen
        for (const n of toggleNodesShowWhenOpen) n.visible = anyOpen
      }
      dischargeEnergyUniform.value = Math.min(1, totalOpen * 0.55)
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
    dispose() {
      disposed = true
      controller.abort()
      dracoGltf.dispose()
      cancelAnimationFrame(frame)
      picker?.dispose()
      weather.dispose()
      terrainPbr.dispose()
      skyDome.mesh.geometry.dispose()
      ;(skyDome.mesh.material as THREE.Material).dispose()
      resizeObserver.disconnect()
      visObserver.disconnect()
      controls.dispose()
      canvas.removeEventListener('webglcontextlost', onLost)

      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      const textures = new Set<THREE.Texture>(extraDisposableTextures)
      if (loadedRoot) {
        loadedRoot.traverse((obj) => {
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
