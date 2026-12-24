import { THREE as T } from './reference/engine.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import probeUrl from './assets/studio/instrument-room.hdr?inline';

function buildPmrem(renderer: any, buffer: ArrayBuffer, warmth: [number, number, number], name: string) {
  const hdr = new HDRLoader().parse(buffer);
  // Preserve full linear HDR dynamic range (bright window cards vs dark wooden
  // study shadow), applying only a restrained warm-daylight color balance.
  for (let i = 0; i < hdr.data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const linear = T.DataUtils.fromHalfFloat(hdr.data[i + c]);
      hdr.data[i + c] = T.DataUtils.toHalfFloat(Math.min(65000, Math.max(0, linear * warmth[c])));
    }
  }
  const probe = new T.DataTexture(hdr.data, hdr.width, hdr.height, T.RGBAFormat, hdr.type);
  probe.mapping = T.EquirectangularReflectionMapping;
  probe.colorSpace = T.LinearSRGBColorSpace;
  probe.flipY = true;
  probe.minFilter = T.LinearFilter;
  probe.magFilter = T.LinearFilter;
  probe.needsUpdate = true;
  const generator = new T.PMREMGenerator(renderer);
  try {
    const target = generator.fromEquirectangular(probe);
    target.texture.name = name;
    return target;
  } finally {
    generator.dispose();
    probe.dispose();
  }
}

/** High-contrast 18th-century reading-room IBL shared by all instrument finishes.
 * Starts synchronously from the inline probe and upgrades to the full local
 * Poly Haven CC0 reading_room HDR once decoded, with zero external requests. */
export function createInstrumentStudio(renderer: any, onUpgrade?: (texture: any) => void) {
  let disposed = false;
  const binary = atob(probeUrl.slice(probeUrl.indexOf(',') + 1));
  const fallbackBytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  let current = buildPmrem(renderer, fallbackBytes.buffer, [1.05, 0.99, 0.91], 'Studio fallback IBL');

  const studio = {
    get texture() { return current.texture; },
    ready: Promise.resolve(),
    dispose() {
      disposed = true;
      current.dispose();
    },
  };

  if (typeof fetch !== 'undefined') {
    studio.ready = (async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}studio/reading-room.hdr`);
        if (!res.ok || disposed) return;
        const buffer = await res.arrayBuffer();
        if (disposed) return;
        const next = buildPmrem(renderer, buffer, [1.04, 0.99, 0.92], 'Poly Haven reading_room IBL');
        const previous = current;
        current = next;
        previous.dispose();
        onUpgrade?.(current.texture);
      } catch {
        /* Retain the inline fallback probe if offline/test environment omits public/studio. */
      }
    })();
  }

  return studio;
}
