// Carga de GLB, sueltos (desarrollo) o comprimidos (version publicada, ver pack.js).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unpack } from './pack.js';

export async function loadGLB(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new GLTFLoader().parseAsync(await unpack(await r.arrayBuffer()), '');
}
