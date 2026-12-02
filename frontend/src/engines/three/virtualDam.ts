import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mountDamPartPicking } from './damPartPicking'
import { virtualGateCount, type DamPart } from './virtualDamParts'
import { configureReflections, reflectiveWater } from './reflectiveWater'
import { chuteEnd, chuteStart, downstreamLevel as riverLevel, gateSill as sill, gateZ, spillSection } from './spillProfile'

export const gateCount = virtualGateCount
export type DamCamera = 'dam' | 'reservoir' | 'river'

const deckHeight = 36
const poolLevel = 27
const gateHeight = 14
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
    return {
      center: 34 * Math.sin(-z / 110) + 17 * Math.sin(-z / 42) * THREE.MathUtils.smoothstep(-z, 15, 120),
      span: 84 + 30 * Math.sin(-z / 112) + 16 * Math.sin(-z / 47) * THREE.MathUtils.smoothstep(-z, 10, 95),
      level: poolLevel,
    }
  }
  return { center: 25 * Math.sin(z / 133), span: 59 - 12 * Math.sin(z / 110), level: riverLevel }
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

const terrainWidth = 1070
const terrainLength = 1470
const terrainCols = 208
const terrainRows = 256
const terrainStartZ = -1000

function terrain() {
  const geometry = new THREE.PlaneGeometry(terrainWidth, terrainLength, terrainCols, terrainRows)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, 0, terrainStartZ + terrainLength / 2)
  const coords = geometry.attributes.position
  const colors: number[] = []
  const verdant = new THREE.Color('#355645')
  const scrub = new THREE.Color('#62694b')
  const stone = new THREE.Color('#7a7566')
  const shore = new THREE.Color('#a08c68')
  const color = new THREE.Color()
  for (let i = 0; i < coords.count; i++) {
    const x = coords.getX(i)
    const z = coords.getZ(i)
    const level = channel(z).level
    const y = landHeight(x, z)
    coords.setY(i, y)
    const tilt = Math.hypot(landHeight(x + 2, z) - landHeight(x - 2, z), landHeight(x, z + 2) - landHeight(x, z - 2)) / 4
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
  const textureRoot = `${import.meta.env.BASE_URL}textures/virtual-terrain/`
  const phase = { value: 0 }
  let loaded = 0
  function groundPhoto(file: string) {
    const texture = loader.load(textureRoot + file, () => {
      loaded += 1
      if (loaded === 2) phase.value = 1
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
  return mesh
}

function trees(surface: THREE.PlaneGeometry) {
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
  const maxTrees = 1550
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
  function surfaceHeight(x: number, z: number) {
    const column = ((x + terrainWidth / 2) / terrainWidth) * terrainCols
    const row = ((z - terrainStartZ) / terrainLength) * terrainRows
    const c = Math.floor(column), r = Math.floor(row)
    const u = column - c, v = row - r
    const cell = r * (terrainCols + 1) + c
    const heights = surface.attributes.position
    const a = heights.getY(cell), b = heights.getY(cell + terrainCols + 1)
    const d = heights.getY(cell + 1), e = heights.getY(cell + terrainCols + 2)
    return u + v < 1 ? a + u * (d - a) + v * (b - a) : e + (1 - u) * (b - e) + (1 - v) * (d - e)
  }
  for (let i = 0; i < 18500 && count < maxTrees; i++) {
    const z = -730 + rand() * 1070
    const x = (rand() - 0.5) * 850
    const level = channel(z).level
    const y = surfaceHeight(x, z)
    if (y < level + 6 || (Math.abs(z) < 35 && Math.abs(x) < damHalfWidth + 4)) continue
    const grade = Math.hypot(landHeight(x+2,z)-landHeight(x-2,z),landHeight(x,z+2)-landHeight(x,z-2)) / 4
    const cluster = noise(x / 51, z / 41) * .8 + noise(x / 20, z / 23) * .2
    if (grade > 1.1 || rand() > THREE.MathUtils.smoothstep(cluster, -.22, .58)) continue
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
  stems.count = count
  forest.count = count * 3
  return grove
}

function waterBody(clock: { value: number }, from: number, to: number) {
  const positions: number[] = []
  const faces: number[] = []
  const rows = 92
  for (let row = 0; row <= rows; row++) {
    const z = THREE.MathUtils.lerp(from, to, row / rows)
    const { center, span } = channel(z)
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
  const faces: number[] = []
  const rows = 48
  const columns = 12
  for (let row = 0; row <= rows; row++) {
    const t = row / rows
    const { y, z, spread } = spillSection(t)
    const half = aperture / 2 * spread
    for (let column = 0; column <= columns; column++) {
      const u = column / columns
      positions.push(half * (2 * u - 1), y, z)
      uv.push(u, t)
      const i = row * (columns + 1) + column
      if (row < rows && column < columns) faces.push(i, i + columns + 1, i + 1, i + columns + 1, i + columns + 2, i + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { time: clock, openness: { value: 0 } },
    vertexShader: `
      uniform float time;
      varying vec2 flow;
      varying vec3 world;
      void main() {
        flow = uv;
        vec3 surface = position;
        float pulse = sin(1.3 * surface.z - 8. * time + .64 * surface.x) + .6 * cos(surface.z * 2.5 - 11. * time);
        surface.y += pulse * .045 * sin(3.14159 * flow.y);
        world = (modelMatrix * vec4(surface, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float openness;
      varying vec2 flow;
      varying vec3 world;
      ${turbulenceGLSL}
      void main() {
        float arrival = 1. - smoothstep(openness + .015, openness + .12, flow.y * .89);
        float plunge = smoothstep(.36,.64,flow.y);
        vec2 p = vec2(world.x*.36,world.z*.28-time*3.65);
        vec2 warp = vec2(turb(p*.73+vec2(2.,-3.)),patchNoise(p*.67+7.));
        float churn = turb(p+warp*vec2(1.85,1.34));
        float bubbles = patchNoise(vec2(world.x*1.6,world.z*1.32-time*11.)+warp*2.);
        float air = smoothstep(.52,.80,churn + (bubbles-.5)*.20 + plunge*.15);
        float widening = .26+plunge*.09+.07*warp.y;
        float fadeEdge = 1. - smoothstep(widening,.5,abs(flow.x-.5)+.047*(churn-.45));
        float merge = 1. - smoothstep(.64,1.,flow.y + (warp.y-.5)*.16);
        vec3 normal = normalize(vec3((bubbles-.5)*.17,1.,mix(.5,.06,plunge)));
        vec3 eye = normalize(cameraPosition-world);
        float rim = pow(1.-clamp(dot(normal,eye),0.,1.),4.);
        vec3 body = mix(vec3(.095,.218,.231),vec3(.16,.317,.321),churn);
        vec3 tone = mix(body,vec3(.72,.87,.85),air*.83 + rim*.09);
        float alpha = (.54 + air*.34) * arrival * fadeEdge * merge;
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
  const positions = new Float32Array(92 * 3)
  const attr = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', attr)
  const bitmap = document.createElement('canvas')
  bitmap.width = bitmap.height = 32
  const ctx = bitmap.getContext('2d')!
  const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
  glow.addColorStop(0, '#fff9')
  glow.addColorStop(.34, '#fff5')
  glow.addColorStop(1, '#fff0')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 32, 32)
  const material = new THREE.PointsMaterial({ color: '#d9fbf5', map: new THREE.CanvasTexture(bitmap),
    size: 1.28, transparent: true, opacity: 0.48, depthWrite: false })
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
        vec2 p = vec2(world.x*.23,world.z*.27-time*1.7);
        float billow = turb(p+vec2(patchNoise(p*.45),patchNoise(p*.68+4.))*1.5);
        float froth = smoothstep(.43,.76,billow+.095*patchNoise(p*4.3));
        float radius = .16+.29*smoothstep(.0,.88,t);
        float regionFade = 1.-smoothstep(radius*.58,radius,abs(region.x-.51)+.058*(billow-.5));
        float head = smoothstep(0.,.10,t+(billow-.5)*.055);
        float tail = 1.-smoothstep(.31,.94,t+(billow-.5)*.22);
        float alpha = froth*regionFade*head*tail*amount*.48;
        gl_FragColor = vec4(vec3(.68,.82,.80),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(36, 46), wakeMaterial)
  wake.userData.partPickThrough = true
  wake.rotation.x = -Math.PI / 2
  wake.position.set(0, riverLevel + .13, 61)
  cloud.add(wake)
  return {
    cloud,
    update(time: number, amount: number) {
      cloud.visible = amount > .18
      if (!cloud.visible) return
      const energy = THREE.MathUtils.smoothstep(amount, .18, .86)
      material.opacity = energy * .54
      wakeMaterial.uniforms.time.value = time
      wakeMaterial.uniforms.amount.value = energy
      seeds.forEach(([start, wide, up], i) => {
        const t = (start + time * (.43 + up * .23)) % 1
        const drift = Math.sin(t*2.6+wide*11.2) * t*2.4
        attr.setXYZ(i, (wide - .5) * (14 + 14*t) + drift, riverLevel + .18 + up * 1.55 * Math.sin(Math.PI*t), 38 + t * (13 + up * 14))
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

function buildDam(scene: THREE.Scene, clock: { value: number }) {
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
  const intakeWater = new THREE.ShaderMaterial({
    uniforms: { time: clock },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec3 world;
      ${turbulenceGLSL}
      void main() {
        vec2 p = vec2(world.x*.36,world.y*.48+time*.61);
        float scour = turb(p+vec2(turb(p*.65),patchNoise(p*.87+9.))*1.36);
        float lip = 1.-smoothstep(18.16,20.2+scour*.6,world.y);
        vec3 tone = mix(vec3(.016,.050,.058),vec3(.075,.153,.164),scour);
        tone += vec3(.09,.16,.158)*lip*(.45+scour*.74);
        gl_FragColor = vec4(tone,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  function box(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, partId?: string) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (partId) mesh.userData.damPartId = partId
    group.add(mesh)
    return mesh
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
  box(openingSpan * 2, sill, 19, 0, sill / 2, -0.5, concrete)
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
    // An open aperture looks into the headwater. The shaded inlet surface
    // reaches the sill, and sits behind the raised gate rather than masking it.
    const inlet = box(aperture - 0.7, poolLevel - sill, 15.3, x, (sill + poolLevel) / 2, -0.8, intakeWater)
    inlet.castShadow = false
    inlet.userData.partPickThrough = true
    for (const side of [-1, 1]) box(0.52, gateHeight + 2, 0.48, x + side * (aperture * 0.5 - 0.48), sill + gateHeight / 2, 8, rail)
    const gate = box(aperture - 0.9, gateHeight, 0.85, x, sill + gateHeight / 2, gateZ, metal, `gate-${index + 1}`)
    for (const y of [-4.6, 0, 4.6]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(aperture - 0.7, 0.53, 0.36), black)
      rib.position.set(0, y, 0.6)
      gate.add(rib)
    }
    const spill = makeSpill(clock)
    spill.userData.partPickThrough = true
    spill.position.x = x
    group.add(spill)
    const spray = foam()
    spray.cloud.position.x = x
    group.add(spray.cloud)
    return { gate, spill, spray, value: 0, target: 0 }
  })
  return { group, gates }
}

const cameras: Record<DamCamera, { position: THREE.Vector3; focus: THREE.Vector3; azimuthRange: number; polarRange: number }> = {
  dam: { position: new THREE.Vector3(155, 148, 279), focus: new THREE.Vector3(0, 24, -84), azimuthRange: .19, polarRange: .10 },
  reservoir: { position: new THREE.Vector3(-216, 253, 198), focus: new THREE.Vector3(18, 24, -248), azimuthRange: .12, polarRange: .07 },
  river: { position: new THREE.Vector3(98, 78, 216), focus: new THREE.Vector3(0, 10, 25), azimuthRange: .13, polarRange: .10 },
}

export function mountVirtualDam(host: HTMLElement, onLost: () => void, onPartSelect?: (part: DamPart | null) => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#8eb6c5')
  scene.fog = new THREE.FogExp2('#a4c1c8', 0.00114)
  const camera = new THREE.PerspectiveCamera(48, 1, 0.8, 2400)
  const controls = new OrbitControls(camera, renderer.domElement)
  // Keep the viewer inside the authored camera envelope. A free target
  // (including cursor zoom) can move it outside the terrain mesh.
  controls.enablePan = false
  controls.zoomToCursor = false
  controls.rotateSpeed = .65
  controls.zoomSpeed = .55
  controls.enableDamping = true
  controls.dampingFactor = 0.11
  scene.add(new THREE.HemisphereLight('#f2f7ff', '#506253', 2))
  const sun = new THREE.DirectionalLight('#fff2dc', 2.3)
  sun.position.set(-240, 390, 270)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = sun.shadow.camera.bottom = -155
  sun.shadow.camera.right = sun.shadow.camera.top = 155
  sun.shadow.camera.near = 80
  sun.shadow.camera.far = 870
  sun.shadow.normalBias = 0.31
  scene.add(sun)
  const ground = terrain()
  const vegetation = trees(ground.geometry)
  scene.add(ground, vegetation)
  const clock = { value: 0 }
  const water = [waterBody(clock, -994, -8), waterBody(clock, 26, 468)]
  configureReflections(water)
  scene.add(...water)
  const { group, gates } = buildDam(scene, clock)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', '虚拟水库与四孔闸门放水演示')
  canvas.addEventListener('webglcontextlost', onLost)
  host.append(canvas)
  const parts = mountDamPartPicking(canvas, camera, group, [ground, vegetation], onPartSelect)

  let frame = 0
  let last: number | undefined
  let sized = false
  let visible = true
  let activeCamera: DamCamera = 'dam'
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  function preset(id: DamCamera) {
    activeCamera = id
    const { position, focus, azimuthRange, polarRange } = cameras[id]
    const bounds = new THREE.Spherical().setFromVector3(position.clone().sub(focus))
    controls.minAzimuthAngle = bounds.theta - azimuthRange
    controls.maxAzimuthAngle = bounds.theta + azimuthRange
    controls.minPolarAngle = bounds.phi - polarRange
    controls.maxPolarAngle = bounds.phi + polarRange
    controls.minDistance = bounds.radius * .90
    controls.maxDistance = bounds.radius * 1.12
    // Clear drag inertia before applying a preset and its new limits.
    controls.enableDamping = false
    controls.update()
    camera.position.copy(position)
    controls.target.copy(focus)
    controls.update()
    controls.enableDamping = true
  }
  function resize() {
    const { clientWidth, clientHeight } = host
    if (!clientWidth || !clientHeight) return
    camera.aspect = clientWidth / clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(clientWidth, clientHeight)
    if (!sized) {
      preset(activeCamera)
      sized = true
    }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting })
  visibility.observe(canvas)
  resize()
  function update(timestamp: number) {
    const dt = last === undefined ? 0 : Math.min((timestamp - last) / 1000, 0.05)
    last = timestamp
    if (!document.hidden && visible && sized && !renderer.getContext().isContextLost()) {
      if (!motion.matches) clock.value += dt
      controls.update()
      for (const state of gates) {
        // Each mesh owns a single gate's actuator state, easing for readability.
        const { gate, spill, spray } = state
        const next = motion.matches || Math.abs(state.value - state.target) < 0.002
          ? state.target : THREE.MathUtils.damp(state.value, state.target, 5, dt)
        if (next !== state.value) {
          renderer.shadowMap.needsUpdate = true
          if (next === state.target) for (const plane of water) plane.forceUpdate = true
        }
        state.value = next
        gate.position.y = sill + gateHeight / 2 + gateHeight * 0.72 * next
        spill.visible = next > 0.018
        spill.scale.x = 0.45 + next * 0.55
        spill.material.uniforms.openness.value = next
        spray.update(clock.value, next)
      }
      renderer.render(scene, camera)
    }
    frame = requestAnimationFrame(update)
  }
  frame = requestAnimationFrame(update)

  return {
    preset,
    selectPart: parts.selectPart,
    setGate(index: number, open: boolean) {
      if (gates[index]) gates[index].target = open ? 1 : 0
    },
    dispose() {
      parts.dispose()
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
