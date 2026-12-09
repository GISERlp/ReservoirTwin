import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mountDamPartPicking, type DamPartAnchor } from './damPartPicking'
import { mountDamWeather, type DamWeather } from './virtualDamWeather'
import { configureReflections } from './reflectiveWater'
import type { DamCamera } from './virtualDam'
import type { DamPart } from './virtualDamParts'

export interface JiudianxiaDemGateSpec {
  readonly index: number
  readonly id: string
  readonly nodeName: string
  readonly name: string
  readonly portalBlender: readonly [number, number, number]
  readonly jetDirBlender: readonly [number, number, number]
  readonly jetSpeedMps: number
  readonly openingWidthM: number
  readonly openingHeightM: number
  readonly maxLiftM: number
}

export interface JiudianxiaDemMeta {
  readonly version: number
  readonly siteId: string
  readonly modelUrl: string
  readonly waterDataUrl: string
  readonly geoSplatUrl: string
  readonly foliageBinUrl: string
  readonly foliageCount: number
  readonly domainHalfExtentM: number
  readonly elevationsLocalM: {
    readonly wave_wall_top: number
    readonly dam_crest: number
    readonly display_pool_level: number
    readonly downstream_tailwater: number
  }
  readonly gates: readonly JiudianxiaDemGateSpec[]
  readonly damParts: readonly (DamPart & { readonly nodeName: string })[]
  readonly sources: readonly string[]
}

/** Static fallback catalog matching jiudianxia-dem-v3-meta.json so UI panels populate cleanly while GLB streams. */
export const jiudianxiaDemParts: readonly DamPart[] = [
  { id: 'dam-crest', name: '混凝土面板堆石坝顶', category: '挡水枢纽', description: '九甸峡主坝坝顶（有效长 232 m、宽 11 m，设计高程 2206.5 m），全断面嵌合两岸真实岩体并衔接左岸库边步道。' },
  { id: 'wave-wall', name: '上游防浪墙', category: '挡水结构', description: '沿全坝顶上游缘通长布置的 3.5 m 高 L 型白色混凝土防浪墙（墙顶高程 2210.0 m）。' },
  { id: 'upstream-face', name: '上游混凝土防渗面板', category: '防渗结构', description: '1:1.4 坡比钢筋混凝土分缝防渗面板，全断面跨谷下伸至趾板。' },
  { id: 'rockfill-slope', name: '下游堆石坝壳', category: '挡水结构', description: '1:1.5 综合坡比浅灰黄灰岩堆石坝体，与两岸真实陡峻岩壁自然嵌接。' },
  { id: 'z-berm-road', name: '下游之字形检修马道', category: '巡检交通', description: '四折之字形混凝土检修马道与坝脚环形平台，附设坝面水平排水监测条带与右坝肩格构梁护坡。' },
  { id: 'spillway-tunnels', name: '左岸泄洪与放空洞出口', category: '泄洪设施', description: '嵌入左岸陡峻灰岩山体的双孔拱形泄洪洞出口及底层放空排沙底孔（支持独立启闭与挑流泄水演示）。' },
  { id: 'stilling-basin', name: '下游消能海漫与尾水池', category: '消能结构', description: '承接左岸泄洪洞下泄挑流水舌与右岸发电尾水，平稳汇入洮河峡谷河道。' },
  { id: 'powerhouse', name: '右岸 300 MW 发电厂房', category: '发电设施', description: '右岸下游地面厂房：白色主厂房与蓝白竖条女儿墙、蓝色尾水门机、6 孔尾水墩、米黄副厂房及背坡格构梁护坡。' },
  { id: 'intake-yintao', name: '右岸引洮取水塔群', category: '取水设施', description: '库区右岸水中多墩式引洮总干渠取水塔与配套进水塔，配备蓝白竖条饰带、橙色门机与连接岸边公路的检修栈桥。' },
  { id: 'intake-tower', name: '右岸发电进水塔与库岸公路', category: '取水设施', description: '紧邻右坝肩的发电及泄洪进水塔与沿右岸岩壁蜿蜒的库区交通公路。' },
  { id: 'service-house', name: '右坝肩管理调度楼', category: '附属建筑', description: '位于右坝肩台地的枢纽值守与工程管理建筑。' },
  { id: 'river-gauge', name: '下游水文监测站', category: '监测设施', description: '布置于下游左岸河边的水文观测房与水位尺（演示构件）。' },
  { id: 'gate-1', name: '1 号泄洪洞出口闸门', category: '启闭设备', description: '左岸 1 号高孔泄洪洞出口钢闸门，支持独立启闭与挑流喷射演示。', gateIndex: 0 },
  { id: 'gate-2', name: '2 号泄洪洞出口闸门', category: '启闭设备', description: '左岸 2 号高孔泄洪洞出口钢闸门，支持独立启闭与挑流喷射演示。', gateIndex: 1 },
  { id: 'gate-3', name: '放空排沙底孔闸门', category: '启闭设备', description: '左岸下层放空排沙底孔出口闸门，开启后沿底槽高速泄流汇入尾水。', gateIndex: 2 },
]

export const jiudianxiaDemGateCount = 3

/** Blender (X East, Y North/Downstream, Z Up) -> glTF/Three.js (X East, Y Up, Z South/Upstream). */
function blenderToThree(x: number, y: number, z: number) {
  return new THREE.Vector3(x, z, -y)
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

/**
 * Procedural Physical Alpine SkyDome with Rayleigh plateau blue gradient, solar Mie halo,
 * and drifting layered cumulus clouds (also live-reflected in the upstream reservoir!).
 */
function makeAlpineSkyDome(
  clock: { value: number },
  sunDir: THREE.Vector3,
) {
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
        // Smooth Rayleigh highland sky gradient
        vec3 sky = mix(uHorizon, uZenith, pow(elev, 0.52));
        // Solar Mie glow & bright atmospheric halo
        float sunDot = max(0.0, dot(d, uSunDir));
        sky += vec3(1.0, 0.94, 0.82) * (pow(sunDot, 12.0) * 0.24 + pow(sunDot, 180.0) * 0.85) * uSunStrength;

        // Projected alpine cumulus cloud deck drifting gently above the canyon
        if (d.y > 0.015) {
          vec2 cloudUv = d.xz / (d.y + 0.16) * 1.45 + vec2(time * 0.0045, time * 0.0022);
          float c1 = fbmClouds(cloudUv);
          float c2 = fbmClouds(cloudUv * 2.3 - vec2(time * 0.003, -2.4));
          float density = c1 * 0.72 + c2 * 0.28;
          float thresh = mix(0.68, 0.26, uCloudCover);
          float cloudMask = smoothstep(thresh, thresh + 0.24, density);
          // Fade cleanly near horizon to blend into alpine haze
          cloudMask *= smoothstep(0.015, 0.16, d.y);
          // Self-shadowed cloud undersides vs warm sunlit tops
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

/**
 * Synthesize a 100% seamless periodic tangent-space water wave normal map (256x256 RGB DataTexture).
 */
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

/**
 * Load all 3 Official Poly Haven CC0 1.0 Full PBR sets (Diffuse + Normal GL + Packed AO/Roughness/Height)
 * for 4-Layer Geological Height-Blend Terrain & Hero Cliffs.
 */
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
  const root = `${import.meta.env.BASE_URL}textures/virtual-terrain/`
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

/**
 * Upgrade Terrain_FABDEM and Terrain_HeroCliffs with a 4-Layer Geological Height-Blend PBR Shader:
 *   - Official Poly Haven CC0 1.0 Albedo + Normal GL + AO + Roughness + Height/Displacement
 *   - Driven by baked 1024x1024 RGBA Geo-Splat (R=Curvature, G=Cliff/Strata, B=8-Azimuth Geo-AO, A=Drawdown/Shoal)
 *   - Crisp Height-Blend rock-vs-grass crevices (NO muddy linear fade!)
 *   - True World-Space Triplanar projection on steep 80-deg canyon walls (ZERO stretching!)
 *   - Wet capillary shoreline rim + real AO crevice darkening
 */
function enhanceTerrainMaterialV3(
  material: THREE.MeshStandardMaterial,
  pbr: TerrainPbrPack,
  geoSplatTex: THREE.Texture,
  poolHeight: number,
  halfExtentM: number,
  isBoulderMesh = false,
) {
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

        // Helper: 2-axis/3-axis world-space triplanar texture sample
        vec3 triSample(sampler2D tex, vec3 p, vec3 bw, vec2 scaleSide, float scaleTop) {
          vec3 sx = texture2D(tex, p.zy * scaleSide).rgb;
          vec3 sy = texture2D(tex, p.xz * scaleTop).rgb;
          vec3 sz = texture2D(tex, p.xy * scaleSide).rgb;
          return sx * bw.x + sy * bw.y + sz * bw.z;
        }
        // Helper: Triplanar world-space normal extraction from GL normal map (clamped tangential swing prevents dark grazing artifacts!)
        vec3 triNormalWorld(sampler2D norTex, vec3 p, vec3 wn, vec3 bw, vec2 scaleSide, float scaleTop) {
          vec3 tx = (texture2D(norTex, p.zy * scaleSide).xyz * 2.0 - 1.0) * vec3(0.65, 0.65, 1.0);
          vec3 ty = (texture2D(norTex, p.xz * scaleTop).xyz * 2.0 - 1.0) * vec3(0.65, 0.65, 1.0);
          vec3 tz = (texture2D(norTex, p.xy * scaleSide).xyz * 2.0 - 1.0) * vec3(0.65, 0.65, 1.0);
          vec3 nx = vec3(wn.x, wn.y + tx.y, wn.z + tx.x * sign(wn.x));
          vec3 ny = vec3(wn.x + ty.x, wn.y, wn.z + ty.y);
          vec3 nz = vec3(wn.x + tz.x * sign(wn.z), wn.y + tz.y, wn.z);
          return normalize(nx * bw.x + ny * bw.y + nz * bw.z);
        }
        // Sharp geological Height-Blend weight between 3 layers (no muddy fading!)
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

        // Sample baked 1024x1024 RGBA Geo-Splat: R=Curvature, G=Cliff/Strata, B=8-Azimuth Geo-AO, A=Drawdown/Shoal
        vec2 geoUv = clamp(vec2((demWorldPos.x + uHalfExtent) / (2.0 * uHalfExtent), (-demWorldPos.z + uHalfExtent) / (2.0 * uHalfExtent)), 0.001, 0.999);
        vec4 geo = texture2D(uGeoSplat, geoUv);
        float curv = geo.r;
        float geoCliff = geo.g;
        // Balanced canyon ambient occlusion: sculpted depth in gullies WITHOUT crushing steep cliffs to black!
        float geoAo = mix(0.68, 1.08, geo.b);
        float ddMask = geo.a;

        // Compute true geometric steepness + convex rock ridge exposure
        float geomSteep = 1.0 - smoothstep(0.42, 0.84, v3Wn.y);
        float rockMask = clamp(max(geomSteep * 1.10, geoCliff * 0.78) + max(0.0, curv - 0.54) * 1.55 + uForceRock, 0.0, 1.0);
        float screeW = clamp(ddMask * 1.15 * (1.0 - uForceRock * 0.5), 0.0, 1.0);
        float cliffW = clamp(rockMask * (1.0 - screeW * 0.75), 0.0, 1.0);
        float grassW = max(0.0, 1.0 - max(cliffW, screeW));

        float v3RoughOut = 0.92;
        vec3 v3WorldNorOut = v3Wn;

        if (uPbrReady > 0.5) {
          // Sample 3 Official Poly Haven CC0 1.0 PBR layers (calibrated to sunlit Qinling/Taohe limestone & alpine greenery!)
          vec2 cScale = vec2(0.030, 0.042);
          vec3 cDiffRaw = triSample(uCliffDiff, demWorldPos, v3Bw, cScale, 0.025);
          vec3 cArh = triSample(uCliffArh, demWorldPos, v3Bw, cScale, 0.025);
          vec3 cMacro = texture2D(uCliffDiff, (demWorldPos.xz + vec2(demWorldPos.y * 0.45)) * 0.0062).rgb;
          vec3 cDiff = mix(cDiffRaw, cDiffRaw * (0.76 + 0.54 * cMacro), 0.36);
          // Calibrate Poly Haven dark rock_face -> authentic sunlit cool gray-buff Taohe karst limestone (JD_CNS_01!)
          float strataBand = sin(demWorldPos.y * 0.52 + demWorldPos.x * 0.028 + cArh.b * 3.0) * 0.11;
          cDiff = (cDiff * vec3(1.96, 1.96, 1.92) + vec3(0.12, 0.12, 0.115)) * (0.94 + strataBand);

          vec3 gDiffNear = texture2D(uGrassDiff, demWorldPos.xz * 0.022).rgb;
          vec3 gDiffFar = texture2D(uGrassDiff, demWorldPos.xz * 0.0068).rgb;
          vec3 gDiff = mix(gDiffFar, gDiffNear, 0.58);
          vec3 gArh = texture2D(uGrassArh, demWorldPos.xz * 0.022).rgb;
          // Rich sunlit summer Taohe alpine meadow & dense conifer-shrub green (JD_GSRB_2025!)
          gDiff = gDiff * vec3(1.05, 1.58, 0.86) + vec3(0.024, 0.068, 0.018);

          vec3 sDiffRaw = triSample(uScreeDiff, demWorldPos, v3Bw, vec2(0.036, 0.042), 0.032);
          vec3 sArh = triSample(uScreeArh, demWorldPos, v3Bw, vec2(0.036, 0.042), 0.032);
          // Bright weathered cream-gray limestone drawdown shoreline rim (JD_CNS_01 & JD_GSRB_2025!)
          vec3 sDiff = sDiffRaw * vec3(1.62, 1.54, 1.38) + vec3(0.14, 0.13, 0.105);

          // Crisp geological Height-Blend using official Poly Haven displacement maps!
          vec3 hb = heightBlend3(grassW, gArh.b, cliffW, cArh.b, screeW, sArh.b, 0.18);

          vec3 pbrDiff = gDiff * hb.x + cDiff * hb.y + sDiff * hb.z;
          float pbrAo = gArh.r * hb.x + cArh.r * hb.y + sArh.r * hb.z;
          v3RoughOut = clamp(gArh.g * hb.x + cArh.g * hb.y + sArh.g * hb.z, 0.58, 0.98);

          // Blend cleanly with real 10m Sentinel-2 regional color modulation (never double-darken!)
          vec3 s2Macro = diffuseColor.rgb;
          vec3 s2Tint = clamp(s2Macro * 1.85 + vec3(0.32), vec3(0.72), vec3(1.24));
          vec3 finalPbr = pbrDiff * s2Tint;
          float pbrBlend = mix(0.46, 0.88, v3Near);
          diffuseColor.rgb = mix(s2Macro * 1.28, finalPbr, pbrBlend);
          // Apply gentle photogrammetric crevice AO + balanced 8-azimuth canyon AO!
          diffuseColor.rgb *= mix(1.0, (0.72 + 0.34 * pbrAo), v3Near) * geoAo;

          // Compute triplanar photogrammetric normal in world space for normal maps stage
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

        // Wet darkened capillary limestone rim right along reservoir waterline (Three Z > 12m upstream)
        float wetRim = smoothstep(-1.2, 0.0, demWorldPos.y - uPoolHeight)
          * (1.0 - smoothstep(0.3, 1.9, demWorldPos.y - uPoolHeight))
          * smoothstep(10.0, 26.0, demWorldPos.z);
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

/**
 * Paint a natural organic 256x256 alpha-cutout broad alpine shrub / mountain pine canopy cluster
 * (wide irregular multi-lobe botanical foliage with feathery sky gaps — ZERO pointed Christmas-tree teardrops!).
 */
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

  // Build 5 overlapping rounded organic canopy sub-clusters forming a natural wide alpine bush/pine mound!
  const lobes: readonly [number, number, number, number][] = [
    [0.50, 0.56, 0.30, 0.25], // main center mass
    [0.29, 0.64, 0.24, 0.20], // left shoulder
    [0.71, 0.63, 0.24, 0.20], // right shoulder
    [0.42, 0.37, 0.21, 0.19], // upper-left crown
    [0.60, 0.40, 0.20, 0.18], // upper-right crown
  ]

  // Paint ~420 fine dappled leaf & conifer twig puffs around the 5 lobes for realistic feathery foliage edges!
  for (let i = 0; i < 420; i++) {
    const [lx, ly, lrx, lry] = lobes[i % lobes.length]
    const ang = rand() * Math.PI * 2
    const rad = Math.sqrt(rand())
    const x = (lx + Math.cos(ang) * rad * lrx) * size
    const y = (ly + Math.sin(ang) * rad * lry) * size
    const rx = size * (0.024 + rand() * 0.034)
    const ry = rx * (0.58 + rand() * 0.42)
    const rot = (rand() - 0.5) * 3.14

    // Rich sunlit top canopy -> deep shaded forest interior at bottom!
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

/**
 * Render 10,000 lush Sentinel-2-tinted alpine shrub & conifer clusters in ONE single InstancedMesh draw call!
 * Uses 3 intersecting crossed foliage cards with hemispherically bent normals (SpeedTree trick -> soft volumetric lighting!)
 * and gentle wind sway.
 */
function buildLushAlpineFoliage(buffer: ArrayBuffer, clock: { value: number }) {
  const raw = new Int16Array(buffer)
  const stride = 7
  const count = Math.floor(raw.length / stride)
  const spriteTex = createAlpineFoliageSpriteTexture()

  // 3 crossed vertical foliage cards (60 deg apart) + 1 gently tilted canopy cap card -> volumetric from BOTH low & aerial views!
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
      // Hemispherically bent upward normal -> eliminates flat-card dark creases completely!
      n.set(v.x * 0.45, Math.max(0.6, v.y * 0.65 + 2.4), v.z * 0.45).normalize()
      normals.push(n.x, n.y, n.z)
      uvs.push(u, vt)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  // Broad, billowy alpine shrub/tree crown cards (wider than tall!) merge seamlessly into a lush mountain forest carpet!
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
  // Subtle organic alpine wind sway + DoubleSide foliage normal fix (eliminates dark back-face card creases!)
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
      // Prevent Three.js DoubleSide back-face flip from pointing foliage normals downward into black shadow!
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
    // Natural olive-pine foliage tone blending harmoniously with the alpine grass PBR slope underneath!
    col.setRGB(Math.min(1, r * 0.88 + 0.16), Math.min(1, g * 1.04 + 0.22), Math.min(1, b * 0.84 + 0.12))
    mesh.setColorAt(i, col)
  }
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  return { mesh, spriteTex }
}

/**
 * Physical Alpine Reservoir Water on Three.js Reflector (1024x640):
 * Beer-Lambert optical depth absorption + 3-layer seamless wave normals + real shoreline foam + live SkyDome/mountain reflection!
 */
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
) {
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
          float waterDepth = wData.r * 36.0;
          float shoreDist = wData.g * 55.0;
          float canyonSun = mix(0.32, 1.0, wData.b);
          float edgeDist = min(shoreDist, max(0.0, vWorld.z - 22.8));

          float t = time * 0.48;
          vec2 wp = vWorld.xz;
          vec3 n1 = texture2D(uWaveNormal, wp * 0.017 + vec2(t * 0.042, -t * 0.028)).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(uWaveNormal, wp * 0.046 + vec2(-t * 0.068, t * 0.052)).xyz * 2.0 - 1.0;
          vec3 n3 = texture2D(uWaveNormal, wp * 0.135 + vec2(t * 0.095, t * 0.082)).xyz * 2.0 - 1.0;
          float fineFade = 1.0 - smoothstep(140.0, 720.0, dist);
          float midFade = 1.0 - smoothstep(420.0, 1500.0, dist);
          vec2 slopeXZ = n1.xy * 0.24 + n2.xy * (0.20 * midFade) + n3.xy * (0.14 * fineFade);
          vec3 N = normalize(vec3(slopeXZ.x, 1.0, slopeXZ.y));

          float optDepth = max(0.3, waterDepth);
          float shallowT = exp(-optDepth * 0.26);
          float deepT = 1.0 - exp(-optDepth * 0.075);
          vec3 bodyCol = mix(vec3(0.085, 0.285, 0.235), vec3(0.026, 0.115, 0.125), deepT);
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
  ;(plane.material as THREE.ShaderMaterial).fog = true
  return plane
}

/** Flowing alpine Taohe downstream river shader coupled to live gate discharge turbulence. */
function makeDownstreamRiverMaterial(
  clock: { value: number },
  waveNormalTex: THREE.DataTexture,
  sunDir: THREE.Vector3,
  sunIntensityUniform: { value: number },
  skyColorUniform: { value: THREE.Color },
  dischargeEnergyUniform: { value: number },
) {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: clock,
      uWaveNormal: { value: waveNormalTex },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunIntensity: sunIntensityUniform,
      uSkyColor: skyColorUniform,
      uDischarge: dischargeEnergyUniform,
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
      varying vec3 vWorld;
      ${turbulenceGLSL}

      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float flowT = time * (0.95 + 0.65 * uDischarge);
        vec3 n1 = texture2D(uWaveNormal, vec2(vWorld.x * 0.032, vWorld.z * 0.028 + flowT * 0.16)).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uWaveNormal, vec2(vWorld.x * 0.078 - 0.1, vWorld.z * 0.068 + flowT * 0.28)).xyz * 2.0 - 1.0;
        vec3 N = normalize(vec3((n1.x + n2.x) * 0.24, 1.0, (n1.y + n2.y) * 0.28));

        float NdotV = max(0.001, dot(N, V));
        float fresnel = 0.04 + 0.90 * pow(1.0 - NdotV, 4.0);
        vec3 riverBase = mix(vec3(0.055, 0.22, 0.21), vec3(0.14, 0.34, 0.29), clamp(0.45 + n1.x * 0.35, 0.0, 1.0));
        vec3 skyRefl = mix(uSkyColor * 0.72, uSkyColor * 1.04, 1.0 - NdotV);

        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(0.0, dot(N, H)), 110.0) * 0.48 * smoothstep(0.4, 2.0, uSunIntensity);

        float inPlunge = smoothstep(-255.0, -195.0, vWorld.z) * (1.0 - smoothstep(-152.0, -140.0, vWorld.z));
        float jetZone = exp(-pow((vWorld.x + 12.0) / 36.0, 2.0)) * inPlunge;
        float wakeNoise = turb(vec2(vWorld.x * 0.12, vWorld.z * 0.08 + time * 2.4));
        float wakeFoam = smoothstep(0.36, 0.78, wakeNoise + jetZone * 0.55) * jetZone * uDischarge * 0.85;
        float tailrace = smoothstep(32.0, 48.0, vWorld.x) * smoothstep(-200.0, -182.0, vWorld.z) * (1.0 - smoothstep(-160.0, -145.0, vWorld.z));
        float tailFoam = smoothstep(0.50, 0.82, wakeNoise) * tailrace * 0.36;

        vec3 col = mix(riverBase, skyRefl, clamp(0.16 + fresnel * 0.64, 0.0, 0.84)) + vec3(0.96, 0.98, 0.95) * spec;
        col = mix(col, vec3(0.88, 0.95, 0.94), clamp(wakeFoam + tailFoam, 0.0, 0.88));

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

/** Pressurized 3D parabolic tunnel-portal flood discharge jet following real projectile physics. */
function makeTunnelDischargeJet(gate: JiudianxiaDemGateSpec, clock: { value: number }) {
  const origin = blenderToThree(gate.portalBlender[0], gate.portalBlender[1], gate.portalBlender[2])
  const launchDir = new THREE.Vector3(gate.jetDirBlender[0], gate.jetDirBlender[2], -gate.jetDirBlender[1]).normalize()
  const v0 = launchDir.clone().multiplyScalar(gate.jetSpeedMps)
  const g = 9.81
  const disc = v0.y * v0.y + 2 * g * Math.max(0.5, origin.y - 0.25)
  const tImpact = (v0.y + Math.sqrt(disc)) / g
  const impactPoint = origin.clone()
    .addScaledVector(v0, tImpact)
    .add(new THREE.Vector3(0, -0.5 * g * tImpact * tImpact, 0))
  impactPoint.y = 0.35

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
      p.y = Math.max(0.18, 0.65 * (1 - uRun))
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

  const material = new THREE.ShaderMaterial({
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
        float flutter = turb(vec2(uv.x * 4.5, uv.y * 14.0 - time * 6.8));
        pos.y += (flutter - 0.45) * 1.65 * openness * smoothstep(0.05, 0.45, uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float openness;
      varying vec2 vUv;
      ${turbulenceGLSL}
      void main() {
        float t = time * 6.2;
        vec2 p = vec2(vUv.x * 4.5, vUv.y * 18.0 - t);
        float n1 = turb(p);
        float n2 = turb(p * 2.2 + vec2(1.9, -t * 0.7));
        float aeration = clamp(n1 * 0.58 + n2 * 0.42 + vUv.y * 0.32, 0.0, 1.0);
        vec3 col = mix(vec3(0.28, 0.58, 0.56), vec3(0.95, 0.98, 0.99), smoothstep(0.25, 0.72, aeration));
        float edge = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float tail = 1.0 - smoothstep(0.76, 1.0, vUv.y);
        float alpha = (0.72 + 0.25 * aeration) * edge * tail * smoothstep(0.02, 0.28, openness);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.visible = false
  mesh.renderOrder = 8
  mesh.userData.partPickThrough = true
  return { mesh, impactPoint, horizFwd }
}

/** Billowing spray mist plume where each tunnel jet slams into the plunge pool. */
function makePlungeSpray(impactPoint: THREE.Vector3, horizFwd: THREE.Vector3) {
  const count = 110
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
  const material = new THREE.PointsMaterial({ color: '#eefcfa', map, size: 7.2, transparent: true, opacity: 0.72, depthWrite: false })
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
      material.opacity = energy * 0.76
      seeds.forEach(([s0, s1, s2], i) => {
        const t = (s0 + time * (0.58 + s2 * 0.42)) % 1
        const burst = 4 * t * (1 - t)
        const forward = t * (16 + s2 * 24)
        const lateral = (s1 - 0.5) * (12 + 24 * t)
        attr.setXYZ(
          i,
          impactPoint.x + horizFwd.x * forward + rightVec.x * lateral,
          impactPoint.y + 0.5 + burst * (5.5 + s2 * 12.5),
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

/**
 * Rasterizes all triangles of the real DEM terrain & hero cliffs into dense 2D max/min elevation grids
 * so camera collision clamping runs in O(1) per frame and never lets the camera pierce steep canyon walls.
 */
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

  // Fill any sparse edge cells via 2 passes of 3x3 neighbor propagation so queries are always finite.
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

const cameraPresets: Record<DamCamera, { position: THREE.Vector3; focus: THREE.Vector3 }> = {
  dam: { position: new THREE.Vector3(24, 178, -412), focus: new THREE.Vector3(-4, 52, -62) },
  reservoir: { position: new THREE.Vector3(-195, 208, 355), focus: new THREE.Vector3(24, 86, 52) },
  river: { position: new THREE.Vector3(28, 92, -278), focus: new THREE.Vector3(-18, 22, -162) },
}

export interface JiudianxiaDemInstance {
  readonly ready: Promise<JiudianxiaDemMeta>
  preset(id: DamCamera): void
  focusPart(partId: string, id: DamCamera): void
  selectPart(id: string | null): void
  setWeather(weather: DamWeather): void
  setGate(index: number, open: boolean): void
  dispose(): void
}

export function mountJiudianxiaDemScene(
  host: HTMLElement,
  onLost: () => void,
  onPartSelect?: (part: DamPart | null) => void,
  onPartAnchor?: (anchor: DamPartAnchor | null) => void,
): JiudianxiaDemInstance {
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
  // Drive OrbitControls on a companion orbitCamera so vertical terrain clearance on the
  // rendered camera never changes orbit radius or accumulates height drift during rotation.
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

  // Crisp alpine daylight lighting: generous cool plateau skylight fill + warm valley bounce prevents dark muddy cliffs!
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
  // Layer physical alpine blue-sky & cloud SkyDome on top of weather background (visible both directly & in Reflector!)
  const skyDome = makeAlpineSkyDome(clock, sun.position)
  scene.add(skyDome.mesh)
  // Tune sunny alpine aerial perspective fog to cool highland azure (JD_RMRB_2022)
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

  // Load Official Poly Haven CC0 1.0 Full PBR Pack (Diffuse + Normal GL + Packed AO/Roughness/Height)
  const terrainPbr = loadTerrainPbrPack(refreshReflections)

  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', '九甸峡 1:1 真实 DEM 枢纽三维场景')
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
    obj: THREE.Object3D
    baseY: number
    maxLift: number
    jet: THREE.Mesh
    spray: ReturnType<typeof makePlungeSpray>
    value: number
    target: number
  }[] = []
  const pendingGates = [false, false, false]
  let pendingSelectedPart: string | null = null
  const controller = new AbortController()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let terrainSampler: TerrainHeightSampler | undefined
  let domainHalfExtentM = 1400
  let elevations = {
    wave_wall_top: 120,
    dam_crest: 116.5,
    display_pool_level: 90,
    downstream_tailwater: 0,
  }
  const lookAt = new THREE.Vector3()

  function waterLevelAt(z: number) {
    return z >= -10 ? elevations.display_pool_level : elevations.downstream_tailwater
  }

  function structureFloor(x: number, z: number) {
    let floor = waterLevelAt(z)
    // Dam crest & sloping downstream rockfill shell envelope
    const acrossDam = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 118, 152)
    if (acrossDam > 0 && z > -176 && z < 34) {
      const slopeT = z >= -14 ? 1 : THREE.MathUtils.clamp(1 - (-z - 14) / 162, 0, 1)
      const damY = THREE.MathUtils.lerp(elevations.downstream_tailwater, elevations.wave_wall_top + 4, slopeT)
      floor = Math.max(floor, THREE.MathUtils.lerp(floor, damY, acrossDam))
    }
    // Right-bank 300 MW powerhouse roof envelope
    if (x > 34 && x < 126 && z > -206 && z < -130) {
      floor = Math.max(floor, elevations.downstream_tailwater + 38)
    }
    // Left-bank flood tunnel headwall envelope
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
    const safeEdge = Math.max(200, domainHalfExtentM - 220)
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
    const { position, focus } = cameraPresets[id]
    placeCamera(position, focus)
  }

  const partFocus = new THREE.Vector3()
  const partEye = new THREE.Vector3()
  const partViewOverrides: Partial<Record<string, { position: THREE.Vector3; focus: THREE.Vector3 }>> = {
    powerhouse: { position: new THREE.Vector3(-82, 72, -248), focus: new THREE.Vector3(62, 22, -170) },
    'spillway-tunnels': { position: new THREE.Vector3(46, 78, -242), focus: new THREE.Vector3(-56, 20, -162) },
    'intake-yintao': { position: new THREE.Vector3(-68, 146, 215), focus: new THREE.Vector3(68, 98, 138) },
    'intake-tower': { position: new THREE.Vector3(-52, 142, 172), focus: new THREE.Vector3(82, 98, 66) },
  }
  function focusPart(partId: string, id: DamCamera) {
    pendingSelectedPart = partId
    if (!picker) return
    picker.selectPart(partId)
    const custom = partViewOverrides[partId]
    if (custom) {
      activeCamera = id
      placeCamera(custom.position, custom.focus)
      return
    }
    if (!picker.getAnchorPoint(partFocus)) return
    activeCamera = id
    const { position, focus } = cameraPresets[id]
    const dist = id === 'river' ? 165 : 270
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
  const visObserver = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting })
  visObserver.observe(canvas)
  resize()

  const loadDataTex = (url: string, fallbackBytes: [number, number, number, number]) =>
    new Promise<THREE.Texture>((resolve) => {
      new THREE.TextureLoader().load(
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

  const ready = (async () => {
    const metaUrl = new URL(`${import.meta.env.BASE_URL}reservoir-terrain/jiudianxia-dem-v3-meta.json`, location.href)
    const metaRes = await fetch(metaUrl, { signal: controller.signal })
    if (!metaRes.ok) throw new Error('Jiudianxia DEM v3 metadata unavailable')
    const meta = (await metaRes.json()) as JiudianxiaDemMeta

    const glbUrl = new URL(`${import.meta.env.BASE_URL}${meta.modelUrl}`, location.href)
    const folUrl = new URL(`${import.meta.env.BASE_URL}${meta.foliageBinUrl}`, location.href)
    const waterDataUrl = new URL(`${import.meta.env.BASE_URL}${meta.waterDataUrl}`, location.href).href
    const geoSplatUrl = new URL(`${import.meta.env.BASE_URL}${meta.geoSplatUrl}`, location.href).href

    const [glbRes, folRes, waterDataTex, geoSplatTex] = await Promise.all([
      fetch(glbUrl, { signal: controller.signal }),
      fetch(folUrl, { signal: controller.signal }),
      loadDataTex(waterDataUrl, [140, 200, 220, 255]),
      loadDataTex(geoSplatUrl, [128, 110, 220, 0]),
    ])
    extraDisposableTextures.push(waterDataTex, geoSplatTex)
    if (!glbRes.ok) throw new Error('Jiudianxia DEM v3 GLB unavailable')
    const { scene: gltfScene } = await new GLTFLoader().parseAsync(await glbRes.arrayBuffer(), new URL('.', glbUrl).href)
    if (disposed) return meta

    const partByNode = new Map(meta.damParts.map((p) => [p.nodeName, p]))
    const interactiveGroup = new THREE.Group()
    interactiveGroup.name = 'JiudianxiaDemInteractiveV3'
    const occluders: THREE.Object3D[] = []
    const terrainCollisionMeshes: THREE.Mesh[] = []
    let upstreamWaterNode: THREE.Mesh | undefined
    let downstreamWaterNode: THREE.Mesh | undefined
    domainHalfExtentM = meta.domainHalfExtentM
    elevations = meta.elevationsLocalM
    const poolY = meta.elevationsLocalM.display_pool_level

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
      if (obj.name === 'Terrain_FABDEM' || obj.name === 'Terrain_HeroCliffs') {
        const isBoulder = obj.name === 'Terrain_HeroCliffs'
        obj.receiveShadow = true
        obj.castShadow = isBoulder
        occluders.push(obj)
        terrainCollisionMeshes.push(obj)
        if (obj.material instanceof THREE.MeshStandardMaterial) {
          enhanceTerrainMaterialV3(obj.material, terrainPbr, geoSplatTex, poolY, meta.domainHalfExtentM, isBoulder)
        }
        return
      }
      if (obj.name === 'Water_Upstream') {
        upstreamWaterNode = obj
        return
      }
      if (obj.name === 'Water_Downstream') {
        downstreamWaterNode = obj
        return
      }
      obj.castShadow = true
      obj.receiveShadow = true
      const matched = resolvePart(obj)
      if (matched) obj.userData.damPartId = matched.id
    })

    // Mount 10,000 lush Sentinel-2-tinted alpha-cutout alpine foliage clusters (1 single InstancedMesh draw call!)
    if (folRes.ok) {
      const { mesh: foliageMesh, spriteTex } = buildLushAlpineFoliage(await folRes.arrayBuffer(), clock)
      extraDisposableTextures.push(spriteTex)
      gltfScene.add(foliageMesh)
    }

    if (upstreamWaterNode) {
      const geo = upstreamWaterNode.geometry.clone()
      geo.translate(0, -poolY, 0)
      geo.rotateX(Math.PI / 2)
      const reflector = makeAlpineReservoirWater(
        geo, poolY, clock, waveNormalTex, waterDataTex, meta.domainHalfExtentM,
        sun.position, sunIntensityUniform, skyColorUniform,
      )
      reflector.name = 'Water_Upstream_Reflector'
      reflector.userData.partPickThrough = true
      upstreamWaterNode.visible = false
      scene.add(reflector)
      reflectors.push(reflector)
      configureReflections(reflectors)
    }

    if (downstreamWaterNode) {
      const oldMat = downstreamWaterNode.material
      downstreamWaterNode.material = makeDownstreamRiverMaterial(
        clock, waveNormalTex, sun.position, sunIntensityUniform, skyColorUniform, dischargeEnergyUniform,
      )
      downstreamWaterNode.userData.partPickThrough = true
      if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose())
      else oldMat.dispose()
    }

    for (const g of meta.gates) {
      const node = gltfScene.getObjectByName(g.nodeName)
      if (!node) continue
      const { mesh: jet, impactPoint, horizFwd } = makeTunnelDischargeJet(g, clock)
      const spray = makePlungeSpray(impactPoint, horizFwd)
      gltfScene.add(jet, spray.points)
      const initialOpen = Boolean(pendingGates[g.index])
      gateStates.push({
        obj: node,
        baseY: node.position.y,
        maxLift: Math.min(g.maxLiftM, 3.6),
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
      if (!motion.matches) clock.value += dt
      updateCamera()
      sunIntensityUniform.value = sun.intensity
      if (scene.background instanceof THREE.Color) skyColorUniform.value.copy(scene.background)

      let totalOpen = 0
      for (const gs of gateStates) {
        const next = motion.matches || Math.abs(gs.value - gs.target) < 0.002
          ? gs.target
          : THREE.MathUtils.damp(gs.value, gs.target, 5, dt)
        if (next !== gs.value) {
          renderer.shadowMap.needsUpdate = true
          if (next === gs.target) refreshReflections()
        }
        gs.value = next
        totalOpen += next
        gs.obj.position.y = gs.baseY + gs.maxLift * next
        gs.jet.visible = next > 0.02
        ;(gs.jet.material as THREE.ShaderMaterial).uniforms.openness.value = next
        gs.spray.update(clock.value, next)
      }
      dischargeEnergyUniform.value = Math.min(1, totalOpen * 0.65)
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
