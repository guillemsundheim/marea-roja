// Obra de la vall de Nuria: hielo del lago y presa, via del cremallera, puente de piedra de la garganta, tunel con galeria, muros de nieve y
// recinto del santuario. Las medidas salen de track.LLOC; los choques, de las mismas lineas con las que se dibuja (listas de obra_nuria_comu.js).
import { MOVIL } from '../../core/device.js';
import * as THREE from 'three';
import { empalma } from '../../render/reflex.js';
import { GLAC, materialGlac, xocs } from './obra_nuria_comu.js';
import { embarcador, fisicaGel, gels, gorja, presa } from './obra_nuria_llac.js';
import { pont } from './obra_nuria_pont.js';
import { andana, claveguera, cordons, murs, recinte } from './obra_nuria_recinte.js';
import { ombraGaleria, tunel, via } from './obra_nuria_tunel.js';

/** Todo lo que se dibuja con el Mesher del terreno. */
export function build(M) { pont(M); tunel(M); via(M); presa(M); embarcador(M); murs(M); cordons(M); recinte(M); andana(M); claveguera(M); gorja(); }
/** Choques de lo construido. */
export function fisica(phys, R, GROUPS) { fisicaGel(phys, R, GROUPS); xocs(phys, R, GROUPS); }

let temps = null;
/** Lo que no va con el Mesher: hielo y agua (mats.gel), carambanos y, en el movil, la sombra de la galeria. mesh(geometria, material, da sombra). */
export function malles(mats, mesh) {
  const m = mats.gel, f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); empalma(s); temps = s.uniforms.uGelT; };
  gels().forEach((g, i) => { mesh(g, m, false).name = i ? 'gel' : 'gel.llac'; });
  const v = materialGlac(); mats.glac = v; for (const k in GLAC) { mesh(GLAC[k].geometry(), v, false).name = 'glac_' + k; delete GLAC[k]; }
  if (MOVIL) { const { pos, idx } = ombraGaleria(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); const o = mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), true, false); o.name = 'ombra_galeria'; }
}
/** El agua abierta se mueve. */
export function update(dt) { if (temps) temps.value = (temps.value + dt * 0.55) % 1000; }
