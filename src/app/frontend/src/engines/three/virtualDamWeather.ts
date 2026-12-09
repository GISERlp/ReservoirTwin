import * as THREE from 'three'

export type DamWeather = 'sunny' | 'overcast' | 'rain' | 'fog'

const weatherProfiles = {
  sunny: { sky: '#a4c1c8', density: .00114, sunlight: 2.3, ambient: 2, sun: '#fff2dc', skylight: '#f2f7ff' },
  overcast: { sky: '#a4b3be', density: .00153, sunlight: .86, ambient: 2.1, sun: '#e2e7ec', skylight: '#e0e8ef' },
  rain: { sky: '#8295a2', density: .00205, sunlight: .63, ambient: 1.86, sun: '#d1dde8', skylight: '#c5d8e8' },
  fog: { sky: '#c4d0d2', density: .0042, sunlight: .9, ambient: 2.12, sun: '#e7edf0', skylight: '#ebf0f1' },
} satisfies Record<DamWeather, object>

const rainLayer = 1

/** Draw the precipitation in one depth-tested pass for the main camera. */
function makeRain(clock: { value: number }) {
  const drops = 6500
  const coordinates = new Float32Array(drops * 6)
  const strokes = new Float32Array(drops * 4)
  for (let drop = 0; drop < drops; drop++) {
    const x = Math.random() * 150
    const y = Math.random() * 110
    const z = Math.random() * 150
    const seed = Math.random()
    coordinates.set([x, y, z, x, y, z], drop * 6)
    strokes.set([0, seed, 1, seed], drop * 4)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(coordinates, 3))
  geometry.setAttribute('stroke', new THREE.BufferAttribute(strokes, 2))
  const material = new THREE.ShaderMaterial({
    uniforms: { time: clock },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time;
      attribute vec2 stroke;
      varying float coverage;

      void main() {
        vec3 area = vec3(150.,110.,150.);
        vec3 fall = vec3(10.+stroke.y*5.,-54.-stroke.y*26.,4.);
        vec3 wrapped = mod(position + fall*time - cameraPosition + area*.5, area) - area*.5;
        vec3 world = cameraPosition + wrapped - normalize(fall)*stroke.x*(2.1+stroke.y*3.4);
        vec4 view = viewMatrix * vec4(world,1.);
        float dist = length(wrapped);
        float nearFade = smoothstep(2.5,9.,-view.z);
        float farFade = 1. - smoothstep(42.,86.,dist);
        float volumeEdge = 1. - smoothstep(46.,54.,abs(wrapped.y));
        coverage = nearFade*farFade*volumeEdge*(.32+.68*stroke.y)*(1. - stroke.x*.62);
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying float coverage;
      void main() {
        gl_FragColor = vec4(.83,.90,.96,coverage*.76);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const rain = new THREE.LineSegments(geometry, material)
  rain.name = 'Virtual scene rain'
  rain.layers.set(rainLayer)
  rain.visible = false
  rain.frustumCulled = false
  rain.renderOrder = 14
  return rain
}

export function mountDamWeather(
  scene: THREE.Scene,
  camera: THREE.Camera,
  skyLight: THREE.HemisphereLight,
  sun: THREE.DirectionalLight,
  clock: { value: number },
  refreshReflections: () => void,
  fogScale = 1,
) {
  const sky = new THREE.Color()
  const fog = new THREE.FogExp2(0)
  const rain = makeRain(clock)
  scene.background = sky
  scene.fog = fog
  scene.add(rain)
  camera.layers.enable(rainLayer)
  let active: DamWeather | undefined

  function setWeather(id: DamWeather) {
    if (active === id) return
    const profile = weatherProfiles[id]
    active = id
    sky.set(profile.sky)
    fog.color.copy(sky)
    fog.density = profile.density * fogScale
    skyLight.intensity = profile.ambient
    skyLight.color.set(profile.skylight)
    sun.intensity = profile.sunlight
    sun.color.set(profile.sun)
    rain.visible = id === 'rain'
    refreshReflections()
  }

  setWeather('sunny')
  return {
    setWeather,
    dispose() {
      camera.layers.disable(rainLayer)
      rain.removeFromParent()
      rain.geometry.dispose()
      rain.material.dispose()
    },
  }
}
