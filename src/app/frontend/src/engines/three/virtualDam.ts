import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { resolveAssetUrl } from '@/config/assetBase'
import { mountDamPartPicking, type DamPartAnchor } from './damPartPicking'
import { virtualGateCount, type DamPart } from './virtualDamParts'
import { mountDamWeather } from './virtualDamWeather'
import { configureReflections, reflectiveWater } from './reflectiveWater'
import { chuteEnd, chuteStart, downstreamLevel as riverLevel, gateSill as sill, gateZ, spillSection, upstreamLevel as poolLevel } from './spillProfile'
import type { ReservoirTerrain } from './reservoirTerrain'

export const gateCount = virtualGateCount
export type DamCamera = 'dam' | 'reservoir' | 'river' | 'basin' | 'fullReservoir' | 'underwater'
export type ReservoirWaterMode = 'normal' | 'translucent' | 'hidden'
export type { DamPartAnchor } from './damPartPicking'
export type { DamWeather } from './virtualDamWeather'

const deckHeight = 44
const gateHeight = 17
const bayWidth = 23
const aperture = 19
const damHalfWidth = 112

function randomGenerator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function hash(ix: number, iz: number) {
  return ((Math.imul(ix * 1836311903 ^ iz * 2971215073, 1013904223) >>> 0) / 4294967296) * 2 - 1
}

function noise(x: number, z: number) {
  const i = Math.floor(x)
  const j = Math.floor(z)
  const u = THREE.MathUtils.smoothstep(x - i, 0, 1)
  const v = THREE.MathUtils.smoothstep(z - j, 0, 1)
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(i, j), hash(i + 1, j), u),
    THREE.MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u),
    v,
  )
}

function channel(z: number) {
  if (z < 0) {
    const distant = THREE.MathUtils.smoothstep(-z, 990, 1810)
    return {
      center: (34 * Math.sin(-z / 110) + 17 * Math.sin(-z / 42) * THREE.MathUtils.smoothstep(-z, 15, 120)) * (1 - distant * .79) + distant * 154,
      span: THREE.MathUtils.lerp(84 + 30 * Math.sin(-z / 112) + 16 * Math.sin(-z / 47) * THREE.MathUtils.smoothstep(-z, 10, 95), 56, distant),
      level: poolLevel,
    }
  }
  const distant = THREE.MathUtils.smoothstep(z, 465, 1370)
  return {
    center: 25 * Math.sin(z / 133) * (1 - distant * .78) - distant * 116,
    span: THREE.MathUtils.lerp(59 - 12 * Math.sin(z / 110), 43, distant),
    level: riverLevel,
  }
}

function landHeight(x: number, z: number) {
  const { center, span, level } = channel(z)
  const flank = (x - center) / span
  const shore = Math.abs(flank) - 1
  if (shore < 0) return level - 0.3 + shore * 27
  const fade = THREE.MathUtils.smoothstep(shore, 0, 0.65)
  // Exposed ridges and irregular gullies start above the shoreline tie-in.
  const warp = noise(x / 95, z / 112) * 48
  const ridge = 1 - Math.abs(noise((x + warp) / 58, (z - warp * .7) / 91))
  const heightDetail = noise(x / 107, z / 128) * 22
    + (ridge * ridge - .44) * 30
    + noise((x + warp) / 32, z / 49) * 10
    + noise(x / 17, z / 19) * 4.8
    + noise(x / 8, z / 9) * 1.2
  const foothills = 27 * THREE.MathUtils.smoothstep(shore, 0.05, 0.65)
  const tall = 47 + 30 * noise(x / 158 + 74, z / 151)
  return level + shore * 8 + foothills + tall * THREE.MathUtils.smoothstep(shore, 0.55, 2.5) + heightDetail * fade
}

const terrainBounds = { left: -2940, right: 2940, upstream: -3470, downstream: 2940 }
type GroundHeight = (x: number, z: number) => number

function terrainProfile(dsm?: ReservoirTerrain) {
  if (!dsm) return { bounds: terrainBounds, heightAt: landHeight, channelAt: channel }
  const { minX: left, maxX: right, minZ: upstream, maxZ: downstream } = dsm
  const scale = (poolLevel - riverLevel) / (dsm.upstreamHeight - dsm.downstreamHeight)
  const alongBlend = (z: number) => THREE.MathUtils.smoothstep(Math.abs(z), 150, 420)
  function channelAt(z: number) {
    const original = channel(z)
    const raw = dsm?.channelAt(z)
    if (!raw) return original
    const amount = alongBlend(z)
    return {
      center: THREE.MathUtils.lerp(original.center, raw.center, amount),
      span: THREE.MathUtils.lerp(original.span, raw.halfWidth, amount),
      level: original.level,
    }
  }
  function heightAt(x: number, z: number) {
    const amount = Math.max(alongBlend(z), THREE.MathUtils.smoothstep(Math.abs(x), 136, 290))
    if (amount === 0 || !dsm) return landHeight(x, z)
    const measured = riverLevel + (dsm.sample(x, z) - dsm.downstreamHeight) * scale
    const y = amount === 1 ? measured : THREE.MathUtils.lerp(landHeight(x, z), measured, amount)
    const wetBlend = THREE.MathUtils.smoothstep(Math.abs(z), 150, 216)
    if (wetBlend > 0 && dsm.channelAt(z)) {
      // Mask the display water corridor without supplying submerged bed elevations.
      const { center, span, level } = channelAt(z)
      const wet = 1 - THREE.MathUtils.smoothstep(Math.abs(x - center), Math.max(0, span - 14), span + 8)
      return THREE.MathUtils.lerp(y, Math.min(y, level - .36), wet * wetBlend)
    }
    return y
  }
  return { bounds: { left, right, upstream, downstream }, heightAt, channelAt }
}

function terrainAxis(start: number, end: number, coreCells: number, outerStart: number, outerEnd: number) {
  const outerCells = 32
  const tailWeight = (t: number) => t * (.06 + .94 * t)
  return [
    ...Array.from({ length: outerCells }, (_, i) => THREE.MathUtils.lerp(start, outerStart, tailWeight((outerCells - i) / outerCells))),
    ...Array.from({ length: coreCells + 1 }, (_, i) => THREE.MathUtils.lerp(start, end, i / coreCells)),
    ...Array.from({ length: outerCells }, (_, i) => THREE.MathUtils.lerp(end, outerEnd, tailWeight((i + 1) / outerCells))),
  ]
}

function axisCell(axis: readonly number[], value: number) {
  let start = 0
  let end = axis.length - 1
  while (end - start > 1) {
    const mid = (start + end) >>> 1
    if (axis[mid] <= value) start = mid
    else end = mid
  }
  return start
}

function terrainSurfaceHeight(surface: THREE.PlaneGeometry, terrainXs: number[], terrainZs: number[], x: number, z: number) {
  const column = axisCell(terrainXs, x)
  const row = axisCell(terrainZs, z)
  const u = THREE.MathUtils.clamp((x - terrainXs[column]) / (terrainXs[column + 1] - terrainXs[column]), 0, 1)
  const v = THREE.MathUtils.clamp((z - terrainZs[row]) / (terrainZs[row + 1] - terrainZs[row]), 0, 1)
  const cell = row * terrainXs.length + column
  const heights = surface.attributes.position
  const a = heights.getY(cell), b = heights.getY(cell + terrainXs.length)
  const d = heights.getY(cell + 1), e = heights.getY(cell + terrainXs.length + 1)
  return u + v < 1 ? a + u * (d - a) + v * (b - a) : e + (1 - u) * (b - e) + (1 - v) * (d - e)
}

function terrain(profile: ReturnType<typeof terrainProfile>, onPhotosReady: () => void) {
  const { bounds, heightAt } = profile
  // Retain the original dam-area sampling and join it to coarser far terrain.
  const terrainXs = terrainAxis(-535, 535, 208, bounds.left, bounds.right)
  const terrainZs = terrainAxis(-1000, 470, 256, bounds.upstream, bounds.downstream)
  const geometry = new THREE.PlaneGeometry(1, 1, terrainXs.length - 1, terrainZs.length - 1)
  const coords = geometry.attributes.position
  const colors: number[] = []
  const verdant = new THREE.Color('#355645')
  const scrub = new THREE.Color('#62694b')
  const stone = new THREE.Color('#7a7566')
  const shore = new THREE.Color('#a08c68')
  const color = new THREE.Color()
  for (let i = 0; i < coords.count; i++) {
    const x = terrainXs[i % terrainXs.length]
    const z = terrainZs[Math.floor(i / terrainXs.length)]
    const level = channel(z).level
    const y = heightAt(x, z)
    coords.setXYZ(i, x, y, z)
    const tilt = Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4
    const texture = noise(x / 37, z / 44) * .67 + noise(x / 11, z / 16) * .33
    color.copy(verdant).lerp(scrub, THREE.MathUtils.smoothstep(texture, -0.48, 0.82))
    color.lerp(stone, THREE.MathUtils.smoothstep(tilt, 0.55, 2) * 0.83)
    color.lerp(shore, 1 - THREE.MathUtils.smoothstep(y - level, 0.0, 7.4))
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })
  const loader = new THREE.TextureLoader()
  const textureRoot = resolveAssetUrl('textures/virtual-terrain/')
  const phase = { value: 0 }
  let loaded = 0
  function groundPhoto(file: string) {
    const texture = loader.load(textureRoot + file, () => {
      loaded += 1
      if (loaded === 2) {
        phase.value = 1
        onPhotosReady()
      }
    })
    texture.colorSpace = THREE.SRGBColorSpace
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 4
    return texture
  }
  const ground = groundPhoto('rocky_terrain.jpg')
  const cliff = groundPhoto('rock_face.jpg')
  material.addEventListener('dispose', () => {
    ground.dispose()
    cliff.dispose()
  })
  // Slope-aware projection of CC0 aerial ground and rock photographs.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.terrainPhoto = { value: ground }
    shader.uniforms.cliffPhoto = { value: cliff }
    shader.uniforms.photoReady = phase
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 groundPosition;\nvarying vec3 groundNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngroundPosition = position;\ngroundNormal = normal;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 groundPosition;
      varying vec3 groundNormal;
      uniform sampler2D terrainPhoto;
      uniform sampler2D cliffPhoto;
      uniform float photoReady;
      float terrainHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453);
      }
      float terrainNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(terrainHash(i),terrainHash(i+vec2(1.,0.)),f.x),
          mix(terrainHash(i+vec2(0.,1.)),terrainHash(i+1.),f.x),f.y);
      }`).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 t = groundPosition.xz;
      float broadVariation = terrainNoise(t*.030);
      float grit = terrainNoise(t*1.45);
      vec3 up = normalize(groundNormal);
      float stoneExposure = 1. - smoothstep(.42, .83, up.y + .14*(broadVariation-.5));
      if (photoReady > .5) {
        vec3 aerial = texture2D(terrainPhoto, t*.017).rgb;
        aerial = mix(aerial, texture2D(terrainPhoto, vec2(.61*t.x-.79*t.y,.79*t.x+.61*t.y)*.009+vec2(.23,.41)).rgb, broadVariation*.64);
        vec2 faceAxis = vec2(abs(up.x),abs(up.z));
        float axisMix = faceAxis.y / max(.001, faceAxis.x + faceAxis.y);
        vec3 rockX = texture2D(cliffPhoto, groundPosition.zy*vec2(.089,.135)).rgb;
        vec3 rockZ = texture2D(cliffPhoto, groundPosition.xy*vec2(.089,.135)).rgb;
        vec3 cliffGrain = mix(rockX,rockZ,axisMix);
        vec3 photo = mix(aerial,cliffGrain,stoneExposure*.88);
        float brightness = dot(photo,vec3(.2126,.7152,.0722));
        vec3 chroma = photo / max(brightness,.035);
        diffuseColor.rgb *= (.60 + 2.6*brightness) * mix(vec3(1.),chroma,.20);
      }
      diffuseColor.rgb *= (.82 + .30*broadVariation + .11*grit);
    `)
  }
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
  const sample: GroundHeight = (x, z) => terrainSurfaceHeight(geometry, terrainXs, terrainZs, x, z)
  return { mesh, sample }
}

function trees(groundHeight: GroundHeight, heightAt: GroundHeight) {
  const rand = randomGenerator(20193)
  const geometry = new THREE.IcosahedronGeometry(1, 1)
  const crownVertices = geometry.attributes.position
  for (let i = 0; i < crownVertices.count; i++) {
    const x = crownVertices.getX(i)
    const y = crownVertices.getY(i)
    const z = crownVertices.getZ(i)
    const r = 1 + .20 * noise(x * 3.2 + y * 1.3, z * 2.8 - y * 1.6)
    crownVertices.setXYZ(i, x * r, y * r, z * r)
  }
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({ roughness: .97 })
  const coreTreeLimit = 1550
  const maxTrees = coreTreeLimit + 420
  const forest = new THREE.InstancedMesh(geometry, material, maxTrees * 3)
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.075, .145, 1, 5),
    new THREE.MeshStandardMaterial({ color: '#4d4433', roughness: 1 }), maxTrees)
  const grove = new THREE.Group()
  grove.add(stems, forest)
  forest.receiveShadow = true
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  const dark = new THREE.Color('#193727')
  const light = new THREE.Color('#496642')
  let count = 0
  function plant(x: number, z: number) {
    const level = channel(z).level
    const y = groundHeight(x, z)
    if (y < level + 6 || (Math.abs(z) < 35 && Math.abs(x) < damHalfWidth + 4)) return
    const grade = Math.hypot(heightAt(x+2,z)-heightAt(x-2,z),heightAt(x,z+2)-heightAt(x,z-2)) / 4
    const cluster = noise(x / 51, z / 41) * .8 + noise(x / 20, z / 23) * .2
    if (grade > 1.1 || rand() > THREE.MathUtils.smoothstep(cluster, -.22, .58)) return
    const size = 1.05 + rand() * rand() * 3.75
    const turn = rand() * Math.PI * 2
    transform.position.set(x, y + size * .47, z)
    transform.scale.set(size, size * 1.27, size)
    transform.rotation.y = turn
    transform.updateMatrix()
    stems.setMatrixAt(count, transform.matrix)
    const canopyTint = rand()
    for (let lobe = 0; lobe < 3; lobe++) {
      const heading = turn + lobe * 2.4
      const offset = lobe === 0 ? .10 : .47
      const crownScale = lobe === 0 ? .89 : .59 + rand() * .19
      transform.position.set(x + Math.cos(heading) * size * offset,
        y + size * (lobe === 0 ? 1.60 : 1.23 + rand() * .25),
        z + Math.sin(heading) * size * offset)
      transform.scale.set(size * crownScale, size * crownScale * (1.1 + rand() * .29), size * crownScale * .84)
      transform.rotation.y = heading
      transform.updateMatrix()
      forest.setMatrixAt(count * 3 + lobe, transform.matrix)
      forest.setColorAt(count * 3 + lobe, color.copy(dark).lerp(light, Math.min(1, canopyTint * .85 + rand() * .18)))
    }
    count++
  }
  for (let i = 0; i < 18500 && count < coreTreeLimit; i++) {
    const z = -730 + rand() * 1070
    const x = (rand() - .5) * 850
    plant(x, z)
  }
  for (let i = 0; i < 2200 && count < maxTrees; i++) {
    const z = -1250 + rand() * 2200
    const x = (rand() - .5) * 1780
    const distance = Math.hypot(x, (z + 140) * .78)
    if (distance > 360 && rand() < 1 - THREE.MathUtils.smoothstep(distance, 510, 1010)) plant(x, z)
  }
  stems.count = count
  forest.count = count * 3
  return grove
}

function waterBody(clock: { value: number }, from: number, to: number, channelAt: typeof channel) {
  const positions: number[] = []
  const faces: number[] = []
  const rows = Math.ceil((to - from) / 6)
  for (let row = 0; row <= rows; row++) {
    const z = THREE.MathUtils.lerp(from, to, row / rows)
    const { center, span } = channelAt(z)
    positions.push(center - span - 1, -z, 0, center + span + 1, -z, 0)
    const i = row * 2
    if (row < rows) faces.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(faces)
  return reflectiveWater(geometry, from >= 0 ? riverLevel : poolLevel, clock, from >= 0)
}

function concreteMaterial() {
  const surface = document.createElement('canvas')
  surface.width = surface.height = 256
  const context = surface.getContext('2d')!
  const rand = randomGenerator(793)
  const pixels = context.createImageData(256, 256)
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4
      const join = x % 64 < 2 || y % 64 < 2 ? 19 : 0
      const tint = 191 + (rand() - 0.5) * 14 + Math.sin(x / 7) * 5 + Math.sin(y / 8) * 2 - join
      pixels.data.set([tint, tint - 4, tint - 10, 255], i)
    }
  }
  context.putImageData(pixels, 0, 0)
  const map = new THREE.CanvasTexture(surface)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.MeshStandardMaterial({ map, roughness: 0.91 })
}

// Smooth, deterministic fields keep adjacent patches coherent while breaking up
// the parallel streaks produced by a single periodic wave.
const turbulenceGLSL = `
  float hash2(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float patchNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    vec2 w = f*f*(3.-2.*f);
    float bottom = mix(hash2(cell), hash2(cell+vec2(1.,0.)),w.x);
    float top = mix(hash2(cell+vec2(0.,1.)),hash2(cell+vec2(1.,1.)),w.x);
    return mix(bottom,top,w.y);
  }
  float turb(vec2 p) {
    return patchNoise(p)*.55 + patchNoise(p*2.03+vec2(8.,-4.))*.31 + patchNoise(p*4.11)*.14;
  }
`

function makeSpill(clock: { value: number }) {
  const positions: number[] = []
  const uv: number[] = []
  const sections: number[] = []
  const faces: number[] = []
  const rows = 124
  const columns = 24
  // Each ring follows the curved free surface, then closes along the bed.
  const ringSize = columns + 3
  for (let row = 0; row <= rows; row++) {
    const t = row / rows
    const { y, z, spread, depth, headwater } = spillSection(t)
    const half = aperture / 2 * spread
    for (let point = 0; point < ringSize; point++) {
      const onSurface = point <= columns
      const u = onSurface ? point / columns : point === columns + 1 ? 1 : 0
      const shoulder = THREE.MathUtils.smoothstep(1 - Math.abs(2 * u - 1), 0, .22)
      positions.push(half * (2 * u - 1), y - (onSurface ? 0 : .12), z)
      uv.push(u, t)
      sections.push(depth, headwater, onSurface ? .19 + .81 * shoulder : 0)
      if (row === rows) continue
      const i = row * ringSize + point
      const next = row * ringSize + ((point + 1) % ringSize)
      faces.push(i, i + ringSize, next, i + ringSize, next + ringSize, next)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('flowSection', new THREE.Float32BufferAttribute(sections, 3))
  geometry.setIndex(faces)
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: clock, openness: { value: 0 } },
    vertexShader: `
      uniform float time;
      uniform float openness;
      attribute vec3 flowSection;
      varying vec2 flow;
      varying vec3 world;
      varying float layer;
      ${turbulenceGLSL}
      void main() {
        flow = uv;
        vec3 surface = position;
        float approach = smoothstep(.0,.86,flowSection.y);
        float release = min(pow(openness,.68),1.9*openness);
        float volume = mix(release,1.,approach);
        vec2 advect = vec2(position.x*.31,position.z*.50-time*4.2);
        float crest = turb(advect+vec2(patchNoise(advect*.52),patchNoise(advect*.6+5.))*1.7);
        float pulse = (crest-.5)*.40+.057*sin(position.z*1.15+position.x*.68-8.5*time);
        float taper = smoothstep(-8.9,-4.,position.z) * (1.-smoothstep(.64,1.,flow.y));
        layer = flowSection.x * volume * flowSection.z;
        surface.y += layer * (1.+pulse*taper);
        surface.x *= mix(.74,1.,mix(release,1.,approach));
        surface.x += taper * (crest-.5)*.43 * (2.*flow.x-1.);
        world = (modelMatrix * vec4(surface, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float openness;
      varying vec2 flow;
      varying vec3 world;
      varying float layer;
      ${turbulenceGLSL}
      void main() {
        float accelerating = smoothstep(.22,.53,flow.y);
        float impact = smoothstep(.52,.65,flow.y) * (1.-smoothstep(.69,.91,flow.y));
        // Compress the flow coordinates downhill, so the same features move
        // farther per second on the slope than they do at the gate.
        float run = max(0.,world.z-${chuteStart});
        float travel = (world.z-run)*.43 + 6.14*log(1.+run*.07);
        float along = travel - time*3.7;
        vec2 p = vec2(world.x*.40,along*.96);
        vec2 warp = vec2(turb(p*.68+vec2(2.,-3.)),patchNoise(p*.76+7.));
        float churn = turb(p+warp*vec2(1.65,1.3));
        float cords = turb(vec2(world.x*1.06,along*.43) + vec2(warp.x*1.8,warp.y*.72));
        float grains = patchNoise(vec2(world.x*2.6,along*2.3)+warp*2.6);
        float broken = smoothstep(.28,.63,churn+.19*(grains-.5));
        float breakup = smoothstep(.30,.66,patchNoise(vec2(world.x*.60,along*1.13)+warp*1.42));
        float alongFoam = smoothstep(.48,.75,cords + .08*broken)*(.26+.74*broken)*(.48+.52*breakup);
        float edge = smoothstep(.17,.5,abs(flow.x-.5));
        float toeFoam = smoothstep(.46,.76,churn+.12*grains+.16*impact)*impact;
        float air = clamp(alongFoam*(.37+.58*accelerating+.10*edge)+toeFoam*.76,0.,1.);
        vec3 detail = vec3((grains-.5)*.10,0.,(cords-.5)*.09);
        vec3 normal = normalize(normalize(cross(dFdx(world),dFdy(world)))+detail);
        vec3 eye = normalize(cameraPosition-world);
        float rim = pow(1.-clamp(dot(normal,eye),0.,1.),4.);
        float sheen = pow(max(0.,dot(reflect(normalize(vec3(.4,-.81,-.42)),normal),eye)),36.);
        vec3 body = mix(vec3(.023,.105,.127),vec3(.115,.263,.28),.22+.37*churn+.16*cords+.16*accelerating);
        body = mix(body,vec3(.18,.34,.38),rim*.36+sheen*(.13+.17*grains));
        vec3 tone = mix(body,vec3(.73,.84,.84),air*(.37+accelerating*.38+impact*.14));
        float bank = smoothstep(.01,.44,layer);
        float inPool = smoothstep(.57,.75,flow.y);
        float merge = 1.-smoothstep(.60,.88,flow.y + (warp.y-.5)*.14 + inPool*edge*.06);
        float poolFade = mix(1.,(.25+.75*bank)*(1.-.62*edge),inPool);
        float source = smoothstep(0.,.07,flow.y);
        float alpha = (.55+bank*.32+air*.10)*source*merge*poolFade*smoothstep(.012,.22,openness);
        if (alpha < .015) discard;
        gl_FragColor = vec4(tone,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const spill = new THREE.Mesh(geometry, material)
  spill.userData.partPickThrough = true
  return spill
}

function foam() {
  const rand = randomGenerator(7650)
  const positions = new Float32Array(144 * 3)
  const attr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', attr)
  const bitmap = document.createElement('canvas')
  bitmap.width = bitmap.height = 32
  const ctx = bitmap.getContext('2d')!
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  glow.addColorStop(0, '#ffff')
  glow.addColorStop(.32, '#fffb')
  glow.addColorStop(.72, '#fff2')
  glow.addColorStop(1, '#fff0')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 32, 32)
  const material = new THREE.PointsMaterial({ color: '#e5fbf8', map: new THREE.CanvasTexture(bitmap),
    size: 1.45, transparent: true, opacity: 0.6, depthWrite: false })
  const cloud = new THREE.Points(geo, material)
  cloud.frustumCulled = false
  const seeds = Array.from({ length: attr.count }, () => [rand(), rand(), rand()])
  const wakeMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, amount: { value: 0 } },
    vertexShader: `
      varying vec2 region;
      varying vec3 world;
      void main() {
        region = uv;
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float amount;
      varying vec2 region;
      varying vec3 world;
      ${turbulenceGLSL}
      void main() {
        float t = 1.-region.y;
        vec2 p = vec2(world.x*.27,world.z*.34-time*2.5);
        float billow = turb(p+vec2(patchNoise(p*.48),patchNoise(p*.63+4.))*1.8);
        float offset = abs(region.x-.51)+.07*(billow-.5);
        float impact = smoothstep(0.,.11,t)*(1.-smoothstep(.22,.47,t));
        float roll = sin(43.*t-7.7*time-offset*20.+6.*billow);
        float bubbles = patchNoise(p*3.7+vec2(0.,-time*1.6));
        float froth = smoothstep(.39,.77,billow+.11*bubbles+impact*(.07+.085*roll));
        float radius = .22+.25*smoothstep(.0,.86,t);
        float regionFade = 1.-smoothstep(radius*.53,radius,offset);
        float head = smoothstep(.01,.09,t+(billow-.5)*.05);
        float tail = 1.-smoothstep(.30,.92,t+(billow-.5)*.24);
        float alpha = froth*regionFade*head*tail*amount*(.63+.25*impact);
        gl_FragColor = vec4(vec3(.77,.87,.86),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(36, 46), wakeMaterial)
  wake.userData.partPickThrough = true
  wake.rotation.x = -Math.PI / 2
  const splashStart = chuteStart + (chuteEnd - chuteStart) * (1 - riverLevel / sill)
  wake.position.set(0, riverLevel + .13, splashStart + 22)
  cloud.add(wake)
  return {
    cloud,
    update(time: number, amount: number) {
      cloud.visible = amount > .18
      if (!cloud.visible) return
      const energy = THREE.MathUtils.smoothstep(amount, .18, .86)
      material.opacity = energy * .72
      wakeMaterial.uniforms.time.value = time
      wakeMaterial.uniforms.amount.value = energy
      seeds.forEach(([start, wide, up], i) => {
        const t = (start + time * (.58 + up * .35)) % 1
        const drift = Math.sin(t*2.6+wide*11.2) * t*2.7
        const burst = 4 * t * (1 - t) * (1 - .62 * t)
        const height = burst * (.6 + up * up * 3.8)
        attr.setXYZ(i, (wide - .5) * (12 + 15*t) + drift, riverLevel + .18 + height, splashStart + t * (12 + up * 12))
      })
      attr.needsUpdate = true
    },
  }
}

function taperBody(left: number, right: number) {
  const shape = new THREE.Shape()
    .moveTo(-12, 0).lineTo(31, 0).lineTo(9, deckHeight - 1)
    .lineTo(-8, deckHeight - 1).closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: right - left, bevelEnabled: false })
  geometry.rotateY(-Math.PI / 2)
  geometry.translate(right, 0, 0)
  return geometry
}

function buildDam(scene: THREE.Scene, clock: { value: number }, groundHeight: GroundHeight) {
  const group = new THREE.Group()
  group.name = '虚拟峡谷坝'
  scene.add(group)
  const concrete = concreteMaterial()
  const crest = new THREE.MeshStandardMaterial({ color: '#777a74', roughness: 0.87 })
  const metal = new THREE.MeshStandardMaterial({ color: '#32515b', roughness: 0.45, metalness: 0.33 })
  const black = new THREE.MeshStandardMaterial({ color: '#1d3137', roughness: 0.79 })
  const rail = new THREE.MeshStandardMaterial({ color: '#d2a862', metalness: 0.23, roughness: 0.51 })
  const blueGlass = new THREE.MeshStandardMaterial({ color: '#396475', metalness: 0.3, roughness: 0.27 })
  const separator = new THREE.MeshStandardMaterial({ color: '#c8c9b7', roughness: 0.75 })
  function solid(geometry: THREE.BufferGeometry, x: number, y: number, z: number, material: THREE.Material, partId?: string) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (partId) mesh.userData.damPartId = partId
    group.add(mesh)
    return mesh
  }
  function box(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, partId?: string) {
    return solid(new THREE.BoxGeometry(w, h, d), x, y, z, material, partId)
  }
  function footing(w: number, d: number, x: number, z: number, top: number, partId: string) {
    const heights = [groundHeight(x, z)]
    for (const side of [-1, 1]) {
      heights.push(groundHeight(x + w / 2, z + side * d / 2), groundHeight(x - w / 2, z + side * d / 2))
    }
    const base = Math.min(...heights, top) - 1.4
    box(w, top - base, d, x, (top + base) / 2, z, concrete, partId)
  }
  const openingSpan = gateCount * bayWidth / 2
  for (const [left, right] of [[-damHalfWidth, -openingSpan], [openingSpan, damHalfWidth]]) {
    const buttress = new THREE.Mesh(taperBody(left, right), concrete)
    buttress.userData.damPartId = right > 0 ? 'dam-left' : 'dam-right'
    buttress.castShadow = true
    buttress.receiveShadow = true
    group.add(buttress)
  }
  box(damHalfWidth * 2 + 2, 2.3, 19, 0, deckHeight - 0.6, 0, crest, 'crest-deck')
  box(damHalfWidth * 2, 0.12, 0.44, 0, deckHeight + 0.62, 0, rail, 'crest-deck')
  for (const z of [-9.2, 9.2]) {
    box(damHalfWidth * 2, 0.34, 0.38, 0, deckHeight + 2.1, z, rail, 'crest-deck')
    for (let i = -22; i <= 22; i++) box(0.3, 1.65, 0.3, i * 5, deckHeight + 1.28, z, separator, 'crest-deck')
  }
  const sillStart = -10
  box(openingSpan * 2, sill, chuteStart - sillStart, 0, sill / 2, (sillStart + chuteStart) / 2, concrete)
  box(openingSpan * 2 + 12, 1.45, 56, 0, 1.23, 33, concrete, 'stilling-basin')
  for (const x of [-openingSpan - 4, openingSpan + 4]) {
    box(3.7, 4, 52, x, 2.1, 36, concrete, 'stilling-basin')
  }
  for (let index = 0; index <= gateCount; index++) {
    const x = (index - gateCount / 2) * bayWidth
    box(4.4, deckHeight - 2, 19.2, x, (deckHeight - 2) / 2, 0.3, concrete)
    box(5.3, 1.1, 2.9, x, sill + 0.4, 10.8, separator)
  }
  // A service house gives the crest a recognizable scale.
  box(31, 6.6, 10, 66, deckHeight + 3.9, 0, concrete, 'service-house')
  box(32.7, 0.9, 11.1, 66, deckHeight + 7.55, 0, metal, 'service-house')
  for (let i = 0; i < 7; i++) box(2.3, 2.1, 0.22, 53 + i * 4.1, deckHeight + 4.4, 5.1, blueGlass, 'service-house')

  // A bank-side intake and bridge share one selectable component.
  const intakeId = 'intake-tower'
  const intakeZ = -82
  const intakeShore = channel(intakeZ)
  const intakeBank = intakeShore.center - intakeShore.span
  const intakeX = intakeBank + 22
  const intakeTop = poolLevel + 6.5
  const towerBase = groundHeight(intakeX, intakeZ) - 3
  solid(new THREE.CylinderGeometry(4.8, 5.6, intakeTop - towerBase, 14), intakeX, (towerBase + intakeTop) / 2, intakeZ, concrete, intakeId)
  solid(new THREE.CylinderGeometry(5.8, 5.4, 1.2, 14), intakeX, intakeTop + .45, intakeZ, separator, intakeId)
  box(5.8, 3.7, 5.8, intakeX, intakeTop + 2.65, intakeZ, concrete, intakeId).userData.popupAnchor = true
  box(6.8, .65, 6.8, intakeX, intakeTop + 4.8, intakeZ, metal, intakeId)
  for (const x of [-1.6, 1.6]) box(1.8, 1.25, .2, intakeX + x, intakeTop + 3.1, intakeZ + 2.95, blueGlass, intakeId)
  const accessX = intakeBank - 13
  const accessY = Math.max(groundHeight(accessX, intakeZ) + .75, poolLevel + 1.1)
  const bridgeEnd = intakeX - 4.6
  const bridgeY = intakeTop + .63
  const bridgeSpan = bridgeEnd - accessX
  const bridgeRise = bridgeY - accessY
  const bridgeLength = Math.hypot(bridgeSpan, bridgeRise)
  const bridgeX = (accessX + bridgeEnd) / 2
  const bridgeMidY = (accessY + bridgeY) / 2
  const bridgeSlope = Math.atan2(bridgeRise, bridgeSpan)
  footing(5, 5, accessX, intakeZ, accessY + .4, intakeId)
  footing(1.7, 2.4, bridgeX, intakeZ, bridgeMidY, intakeId)
  box(bridgeLength, .75, 3.7, bridgeX, bridgeMidY, intakeZ, concrete, intakeId).rotation.z = bridgeSlope
  for (const side of [-1, 1]) {
    box(bridgeLength, .24, .22, bridgeX, bridgeMidY + 1.2, intakeZ + side * 1.73, rail, intakeId).rotation.z = bridgeSlope
    for (let i = 0; i <= 6; i++) {
      const x = accessX + bridgeSpan * i / 6
      box(.2, 1, .2, x, accessY + bridgeRise * i / 6 + .75, intakeZ + side * 1.73, separator, intakeId)
    }
  }

  const gaugeId = 'river-gauge-station'
  const gaugeZ = 95
  const gaugeShore = channel(gaugeZ)
  const gaugeBank = gaugeShore.center + gaugeShore.span
  const gaugeX = gaugeBank + 6
  const gaugeTop = Math.max(groundHeight(gaugeX + 5, gaugeZ) + .8, riverLevel + 2)
  footing(16, 11, gaugeX, gaugeZ, gaugeTop, gaugeId)
  box(12, 4.6, 8, gaugeX + .7, gaugeTop + 2.3, gaugeZ, concrete, gaugeId).userData.popupAnchor = true
  box(13.1, .75, 9.1, gaugeX + .7, gaugeTop + 4.85, gaugeZ, metal, gaugeId)
  for (const x of [-3.3, 0, 3.3]) box(1.65, 1.2, .2, gaugeX + .7 + x, gaugeTop + 2.9, gaugeZ + 4.05, blueGlass, gaugeId)
  const gaugeBottom = Math.min(groundHeight(gaugeBank - 2.35, gaugeZ + 3.5), riverLevel) - .65
  box(.28, gaugeTop + .9 - gaugeBottom, 1, gaugeBank - 2.35, (gaugeTop + .9 + gaugeBottom) / 2, gaugeZ + 3.5, separator, gaugeId)
  for (let i = 0; i < 7; i++) box(.32, .08, i % 2 === 0 ? .72 : .43, gaugeBank - 2.48, riverLevel + i * .34, gaugeZ + 3.5, black, gaugeId)

  const outletId = 'environmental-outlet'
  const outletZ = 61
  const outletShore = channel(outletZ)
  const outletX = outletShore.center - outletShore.span - .8
  const outletSill = riverLevel + .16
  footing(14, 9, outletX + 1.4, outletZ, outletSill, outletId)
  box(.6, 3.6, 7.8, outletX - 4.4, outletSill + 1.8, outletZ, black, outletId).userData.popupAnchor = true
  box(8, .7, 7.8, outletX - 1.4, outletSill + 3.8, outletZ, concrete, outletId)
  for (const side of [-1, 1]) {
    box(7.2, 3.7, .7, outletX - 1.4, outletSill + 1.85, outletZ + side * 3.65, concrete, outletId)
    box(6, 1.1, .55, outletX + 4.65, outletSill + .55, outletZ + side * 3.65, separator, outletId)
  }

  const gates = Array.from({ length: gateCount }, (_, index) => {
    const x = (index - (gateCount - 1) / 2) * bayWidth
    const chuteShape = new THREE.Shape().moveTo(chuteStart, 0).lineTo(chuteEnd, 0).lineTo(chuteStart, sill).closePath()
    const geometry = new THREE.ExtrudeGeometry(chuteShape, { depth: aperture, bevelEnabled: false })
    geometry.rotateY(-Math.PI / 2)
    geometry.translate(x + aperture / 2, 0, 0)
    const chute = new THREE.Mesh(geometry, concrete)
    chute.userData.damPartId = `chute-${index + 1}`
    chute.receiveShadow = true
    group.add(chute)
    for (const side of [-1, 1]) box(0.52, gateHeight + 2, 0.48, x + side * (aperture * 0.5 - 0.48), sill + gateHeight / 2, 8, rail)
    const gate = box(aperture - 0.9, gateHeight, 0.85, x, sill + gateHeight / 2, gateZ, metal, `gate-${index + 1}`)
    for (const y of [-gateHeight / 3, 0, gateHeight / 3]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(aperture - 0.7, 0.53, 0.36), black)
      rib.position.set(0, y, 0.6)
      gate.add(rib)
    }
    const spill = makeSpill(clock)
    spill.position.x = x
    group.add(spill)
    const spray = foam()
    spray.cloud.position.x = x
    group.add(spray.cloud)
    return { gate, spill, spray, value: 0, target: 0 }
  })
  return { group, gates }
}

const cameras: Record<'dam' | 'reservoir' | 'river', { position: THREE.Vector3; focus: THREE.Vector3 }> = {
  dam: { position: new THREE.Vector3(155, 148, 279), focus: new THREE.Vector3(0, 24, -84) },
  reservoir: { position: new THREE.Vector3(-216, 253, 198), focus: new THREE.Vector3(18, 24, -248) },
  river: { position: new THREE.Vector3(98, 78, 216), focus: new THREE.Vector3(0, 10, 25) },
}

function observationFloor(groundHeight: GroundHeight, x: number, z: number) {
  const waterLevel = channel(z).level
  const overDam = (1 - THREE.MathUtils.smoothstep(Math.abs(x), damHalfWidth, damHalfWidth + 22))
    * (1 - THREE.MathUtils.smoothstep(Math.abs(z), 13, 37))
  const structure = THREE.MathUtils.lerp(waterLevel, deckHeight + 9, overDam)
  return Math.max(groundHeight(x, z), structure) + 10
}

function liftAbove(height: number, floor: number, transition: number) {
  const deficit = floor - height
  if (deficit > transition) return floor
  const blend = Math.max(0, deficit + transition)
  return height + blend * blend / (4 * transition)
}

export function mountVirtualDam(
  host: HTMLElement,
  onLost: () => void,
  onPartSelect?: (part: DamPart | null) => void,
  onPartAnchor?: (anchor: DamPartAnchor | null) => void,
  dsm?: ReservoirTerrain,
) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(48, 1, 0.8, 3700)
  // Keep terrain clearance on the rendered camera, so it cannot change the
  // orbit radius or accumulate height in OrbitControls as the user rotates.
  const orbitCamera = camera.clone()
  const controls = new OrbitControls(orbitCamera, renderer.domElement)
  controls.cursor.set(0, 24, -115)
  controls.maxTargetRadius = dsm ? 300 : 370
  controls.minDistance = 76
  controls.maxDistance = dsm ? 620 : 730
  controls.minPolarAngle = .23
  controls.maxPolarAngle = Math.PI / 2 - .12
  controls.screenSpacePanning = false
  controls.rotateSpeed = .85
  controls.enableDamping = true
  controls.dampingFactor = 0.11
  const skyLight = new THREE.HemisphereLight(undefined, '#506253')
  const sun = new THREE.DirectionalLight()
  sun.position.set(-240, 390, 270)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = sun.shadow.camera.bottom = -155
  sun.shadow.camera.right = sun.shadow.camera.top = 155
  sun.shadow.camera.near = 80
  sun.shadow.camera.far = 870
  sun.shadow.normalBias = 0.31
  scene.add(skyLight, sun)
  const clock = { value: 0 }
  const profile = terrainProfile(dsm)
  const { bounds, channelAt } = profile
  const water = [waterBody(clock, bounds.upstream, -8, channelAt), waterBody(clock, 26, bounds.downstream, channelAt)]
  const { mesh: ground, sample: groundHeight } = terrain(profile, () => { for (const plane of water) plane.forceUpdate = true })
  const vegetation = trees(groundHeight, profile.heightAt)
  configureReflections(water)
  scene.add(ground, vegetation, ...water)
  const weather = mountDamWeather(scene, camera, skyLight, sun, clock, () => {
    for (const plane of water) plane.forceUpdate = true
  }, dsm ? 1.42 : 1)
  const { group, gates } = buildDam(scene, clock, groundHeight)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', '虚拟水库与四孔闸门放水演示')
  canvas.tabIndex = 0
  controls.listenToKeyEvents(canvas)
  canvas.addEventListener('webglcontextlost', onLost)
  host.append(canvas)
  const parts = mountDamPartPicking(canvas, camera, group, [ground, vegetation], onPartSelect, onPartAnchor)

  let frame = 0
  let last: number | undefined
  let sized = false
  let visible = true
  let activeCamera: DamCamera = 'dam'
  const lookAt = new THREE.Vector3()
  function updateCamera() {
    controls.update()
    lookAt.copy(controls.target)
    lookAt.y = liftAbove(lookAt.y, groundHeight(lookAt.x, lookAt.z) + 4, 7)
    camera.position.copy(orbitCamera.position)
    camera.position.y += lookAt.y - controls.target.y
    const floor = observationFloor(groundHeight, camera.position.x, camera.position.z)
    camera.position.y = liftAbove(camera.position.y, floor, 14)
    camera.lookAt(lookAt)
  }
  function preset(id: DamCamera) {
    activeCamera = id
    const baseKey = id === 'dam' || id === 'reservoir' || id === 'river' ? id : id === 'basin' ? 'reservoir' : 'dam'
    const { position, focus } = cameras[baseKey]
    placeCamera(position, focus)
  }
  function placeCamera(position: THREE.Vector3, focus: THREE.Vector3) {
    // Clear drag inertia before applying a preset.
    controls.enableDamping = false
    controls.update()
    orbitCamera.position.copy(position)
    controls.target.copy(focus)
    updateCamera()
    controls.enableDamping = true
  }
  const partFocus = new THREE.Vector3()
  const partEye = new THREE.Vector3()
  function focusPart(partId: string, id: DamCamera) {
    parts.selectPart(partId)
    if (!parts.getAnchorPoint(partFocus)) return
    activeCamera = id
    const baseKey = id === 'dam' || id === 'reservoir' || id === 'river' ? id : 'dam'
    const { position, focus } = cameras[baseKey]
    partEye.copy(position).sub(focus).setLength(id === 'river' ? 208 : 268).add(partFocus)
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
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  const visibility = new IntersectionObserver((entries) => {
    const latest = entries[entries.length - 1]
    if (latest) visible = latest.isIntersecting || latest.intersectionRatio > 0
  })
  visibility.observe(canvas)
  resize()
  function update(timestamp: number) {
    const dt = last === undefined ? 0 : Math.min((timestamp - last) / 1000, 0.05)
    last = timestamp
    if (!document.hidden && visible && sized && !renderer.getContext().isContextLost()) {
      clock.value += dt
      updateCamera()
      for (const state of gates) {
        // Each mesh owns a single gate's actuator state, easing for readability.
        const { gate, spill, spray } = state
        const next = Math.abs(state.value - state.target) < 0.002
          ? state.target : THREE.MathUtils.damp(state.value, state.target, 5, dt)
        if (next !== state.value) {
          renderer.shadowMap.needsUpdate = true
          if (next === state.target) for (const plane of water) plane.forceUpdate = true
        }
        state.value = next
        gate.position.y = sill + gateHeight / 2 + gateHeight * 0.72 * next
        spill.visible = next > 0.018
        spill.material.uniforms.openness.value = next
        spray.update(clock.value, next)
      }
      renderer.render(scene, camera)
      parts.updateAnchor()
    }
    frame = requestAnimationFrame(update)
  }
  frame = requestAnimationFrame(update)

  return {
    preset,
    focusPart,
    selectPart: parts.selectPart,
    setWeather: weather.setWeather,
    setGate(index: number, open: boolean) {
      if (gates[index]) gates[index].target = open ? 1 : 0
    },
    dispose() {
      parts.dispose()
      weather.dispose()
      cancelAnimationFrame(frame)
      observer.disconnect()
      visibility.disconnect()
      controls.dispose()
      canvas.removeEventListener('webglcontextlost', onLost)
      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      const textures = new Set<THREE.Texture>()
      scene.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose()
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return
        geometries.add(object.geometry)
        const slots: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of slots) {
          materials.add(material)
          if ((material instanceof THREE.MeshStandardMaterial || material instanceof THREE.PointsMaterial) && material.map) textures.add(material.map)
        }
      })
      for (const geometry of geometries) geometry.dispose()
      for (const plane of water) {
        materials.delete(plane.material as THREE.Material)
        plane.dispose()
      }
      for (const material of materials) material.dispose()
      for (const texture of textures) texture.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
