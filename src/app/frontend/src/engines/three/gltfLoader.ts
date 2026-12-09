import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { resolveAssetHref } from '@/config/assetBase'

export interface ManagedGltfLoader {
  readonly loader: GLTFLoader
  dispose(): void
}

/**
 * Creates a GLTFLoader preconfigured with the offline local Apache-2.0 Draco WASM
 * decoder stored under `static-assets/draco/` (zero external CDN requests).
 */
export function createDracoGltfLoader(): ManagedGltfLoader {
  const draco = new DRACOLoader()
  draco.setDecoderPath(resolveAssetHref('draco/'))
  draco.setDecoderConfig({ type: 'wasm' })

  const loader = new GLTFLoader()
  loader.setDRACOLoader(draco)
  loader.setCrossOrigin('anonymous')

  return {
    loader,
    dispose() {
      draco.dispose()
    },
  }
}
