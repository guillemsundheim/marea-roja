// Carga de GLB, sueltos (desarrollo) o comprimidos (version publicada, ver pack.js).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { need, traer } from './need.js';
import { unpack } from './pack.js';

export async function loadGLB(url) {
  const data = await need(async () => (await traer(url)).arrayBuffer());
  return new GLTFLoader().parseAsync(await unpack(data), '');
}
