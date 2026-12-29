// Circo romano: la boveda por la que pasa la calzada, la cabecera en ruinas y la torre del Pretori.
import { MOVIL } from '../../core/device.js';
import * as THREE from 'three';
import * as volta from './obra_tarragona_circ_volta.js';
import * as cap from './obra_tarragona_circ_cap.js';
import * as pretori from './obra_tarragona_circ_pretori.js';

export function build(M) { volta.build(M); cap.build(M); pretori.build(M); }
/** En el movil la obra no da sombra: una tapa sencilla sobre la boveda, para que el sol solo entre por los derrumbes. */
export function malles(mats, mesh) {
  pretori.malles(mats, mesh);
  if (MOVIL) { const { pos, idx } = volta.ombra(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), true, false).name = 'ombra_volta'; }
}
export const update = pretori.update;
