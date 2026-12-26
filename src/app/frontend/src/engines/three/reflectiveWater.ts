import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

/** A planar reflector with small directional ripples, coloured scattering and distance haze. */
export function reflectiveWater(
  geometry: THREE.BufferGeometry,
  height: number,
  clock: { value: number },
  downstream: boolean,
) {
  const plane = new Reflector(geometry, {
    textureWidth: 768,
    textureHeight: 448,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        tDiffuse: { value: null },
        color: { value: new THREE.Color() },
        textureMatrix: { value: new THREE.Matrix4() },
        time: { value: 0 },
        velocity: { value: downstream ? 1.3 : 0.44 },
      },
      vertexShader: `
        #include <fog_pars_vertex>
        uniform mat4 textureMatrix;
        varying vec3 world;
        varying vec4 reflected;
        void main() {
          world = (modelMatrix * vec4(position, 1.)).xyz;
          reflected = textureMatrix * vec4(position, 1.);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        #include <fog_pars_fragment>
        uniform sampler2D tDiffuse;
        uniform float time;
        uniform float velocity;
        varying vec3 world;
        varying vec4 reflected;
        void main() {
          vec2 p = world.xz;
          float t = time * velocity;
          float phase = sin(dot(p,vec2(.044,.071)) + .48*t)
            + .42*sin(dot(p,vec2(-.105,.032)) - .22*t);
          vec2 ripple = vec2(0.);
          ripple += .021*vec2(.64,.77)*cos(dot(p,vec2(.55,.65))-1.5*t+phase);
          ripple += .019*vec2(-.89,.46)*sin(dot(p,vec2(-1.12,.59))-2.1*t+.5*phase);
          ripple += .013*vec2(.32,.95)*cos(dot(p,vec2(.91,2.71))-3.8*t+phase);
          ripple += .008*vec2(.91,-.41)*sin(dot(p,vec2(4.41,-1.98))-5.5*t);
          vec3 normal = normalize(vec3(ripple.x,1.,ripple.y));
          vec3 direction = normalize(cameraPosition-world);
          float incidence = max(0.,dot(normal,direction));
          float fresnel = .08+.92*pow(1.-incidence,4.);
          vec2 uv = reflected.xy/reflected.w;
          vec2 reflectionUV = clamp(uv+ripple*.17,vec2(.005),vec2(.995));
          vec2 footprint = vec2(.0018,.0024);
          vec3 mirror = texture2D(tDiffuse,reflectionUV).rgb*.48
            + texture2D(tDiffuse,reflectionUV+vec2(footprint.x,0.)).rgb*.13
            + texture2D(tDiffuse,reflectionUV-vec2(footprint.x,0.)).rgb*.13
            + texture2D(tDiffuse,reflectionUV+vec2(0.,footprint.y)).rgb*.13
            + texture2D(tDiffuse,reflectionUV-vec2(0.,footprint.y)).rgb*.13;
          float edge = smoothstep(0.,.075,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
          mirror = mix(vec3(.29,.46,.55),mirror,edge);
          vec3 water = mix(vec3(.012,.062,.057),vec3(.035,.138,.122),.52+.19*phase);
          float highlight = pow(max(0.,dot(reflect(normalize(vec3(.47,-.79,.38)),normal),direction)),120.);
          vec3 beauty = mix(water,mirror,.20+fresnel*.71)+highlight*.21;
          gl_FragColor = vec4(beauty,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
    },
  })
  plane.rotation.x = -Math.PI / 2
  plane.position.y = height
  const material = plane.material as THREE.ShaderMaterial
  material.fog = true
  material.uniforms.time = clock
  return plane
}

/** Refresh the reflection on camera changes and after a gate moves, with no nested reflection passes. */
export function configureReflections(
  planes: readonly Reflector[],
  options?: {
    readonly extraHidden?: readonly (() => THREE.Object3D | undefined)[]
    readonly onUpdated?: (plane: Reflector) => void
    readonly shouldSkip?: () => boolean
  },
) {
  for (const plane of planes) {
    const original = plane.onBeforeRender.bind(plane)
    const world = new THREE.Matrix4()
    const projection = new THREE.Matrix4()
    let last = -Infinity
    plane.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
      if (options?.shouldSkip?.()) return
      const now = performance.now()
      const changed = !world.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix)
      if (!plane.forceUpdate && (!changed || now - last < 70)) return
      const visible = planes.map((other) => other.visible)
      const hiddenExtras: { obj: THREE.Object3D; vis: boolean }[] = []
      for (const other of planes) if (other !== plane) other.visible = false
      if (options?.extraHidden) {
        for (const getter of options.extraHidden) {
          const obj = getter()
          if (obj) {
            hiddenExtras.push({ obj, vis: obj.visible })
            obj.visible = false
          }
        }
      }
      try {
        original(renderer, scene, camera, geometry, material, group)
        options?.onUpdated?.(plane)
      } finally {
        planes.forEach((other, i) => { other.visible = visible[i] })
        for (const entry of hiddenExtras) entry.obj.visible = entry.vis
      }
      world.copy(camera.matrixWorld)
      projection.copy(camera.projectionMatrix)
      last = now
    }
    plane.forceUpdate = true
  }
}
