// Postales de los mapas, como recortadas a cuter en cartulina. Todo con poligonos: ni descargas ni letras.
import { COLORS as C } from './logo.js';

const f = (n) => Math.round(n * 10) / 10, poly = (p) => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z', path = (fill, d, o) => `<path fill="${fill}"${o ? ` opacity="${o}"` : ''} d="${d}"/>`;
const TEJA = '#d9582b', ARENISCA = '#c98d52', BRONCE = '#8c5a36', VERDE = '#4d6b34', PINO = '#2c4a2b', HONDO = '#167b82';

/** Sol de rayos sueltos, primo del que lleva el logotipo. */
function sol(x, y, r) {
  const at = (a, q) => [x + Math.cos(a) * q, y + Math.sin(a) * q]; let d = poly(Array.from({ length: 20 }, (_, i) => at((i / 20) * 6.283, r * (1 + 0.02 * Math.sin(i * 9)))));
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + 0.1; d += poly([at(a - 0.09, r * 1.1), at(a, r * (1.42 + 0.16 * Math.sin(i * 5.1))), at(a + 0.09, r * 1.1)]); }
  return path(C.sol, d);
}
/** Ventanas en rejilla y arcos, con el corte un poco torcido. */
const rejas = (x, y, nx, ny, dx, dy, w, h) => { let d = ''; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = x + i * dx + Math.sin(i * 7 + j * 3) * 0.5, b = y + j * dy; d += poly([[a, b], [a + w, b - 0.6], [a + w + 0.4, b + h], [a - 0.4, b + h + 0.5]]); } return d; };
const arco = (x, y, w, h) => poly([[x, y + h], [x, y + w * 0.5], [x + w * 0.2, y + w * 0.14], [x + w * 0.5, y], [x + w * 0.8, y + w * 0.14], [x + w, y + w * 0.5], [x + w, y + h]]);
const olas = (y, step, amp, seed) => { const p = [[0, 520]]; for (let i = 0, x = 0; x <= 400 + step; i++, x += step) p.push([x, y + (i % 2 ? -amp : amp) + Math.sin(i * 2.7 + seed) * amp * 0.4]); p.push([400, 520]); return poly(p); };

function sitges() {
  const casa = 'M150 336 150 206 154 166 200 162 203 196 214 187 226 182 238 184 250 192 262 197 264 118 260 112 262 104 270 100 270 76 280 64 288 44 296 64 306 76 306 100 314 104 316 112 312 118 314 214 392 226 394 336Z'; // silueta entera, para la sombra
  return `<rect width="400" height="520" fill="${C.rojo}"/>${sol(84, 118, 52)}
${path('#8c0f16', 'M0 300 34 286 70 292 112 268 160 276 400 262 400 420 0 420Z')}${path('#a50f17', 'M0 330 50 318 108 326 160 312 160 420 0 420Z')}
<g transform="translate(9 9)">${path(C.tinta, casa)}</g>
${path(TEJA, 'M308 212 394 224 398 236 308 226Z')}${path('#e39a4e', 'M308 224 394 234 394 338 308 338Z')}${path(C.crema, 'M150 338 150 206 154 166 200 162 203 196 214 187 226 182 238 184 250 192 262 197 312 206 312 338Z')}
${path(ARENISCA, 'M200 162 206 166 207 193 203 196ZM300 204 312 206 312 338 302 338Z')}
${path(C.crema, 'M264 206 264 118 288 114 288 208Z')}${path('#e0c08c', 'M288 114 312 118 312 210 288 208Z')}${path(ARENISCA, 'M301 116 312 118 313 210 302 209Z')}
${path(C.tinta, 'M258 113 288 107 318 113 316 119 288 114 260 119Z')}${path(C.crema, 'M268 108 270 76 280 64 288 46 296 64 306 76 308 108 288 105Z')}${path(ARENISCA, 'M288 46 296 64 306 76 308 108 296 106 294 78Z')}${path(C.tinta, 'M286 48 288 32 290 48Z')}
${path(C.tinta, arco(269, 126, 11, 32) + arco(286, 125, 10, 33) + arco(303, 128, 6, 30) + arco(275, 82, 8, 16) + arco(290, 82, 7, 16) + 'M264 166 312 166 312 170 264 170Z')}
${path(C.tinta, 'M162 164 164 136 170 130 177 118 184 130 190 136 192 163 187 163 186 140 180 137 180 163 174 163 174 137 168 140 167 164ZM176 119 177 106 185 103 185 109 179 111 178 119ZM160 140 194 138 194 142 160 144Z')}
${path(C.tinta, poly(Array.from({ length: 12 }, (_, i) => [177 + Math.cos(i * 0.5236) * 10.5, 186 + Math.sin(i * 0.5236) * 10.5])))}${path(C.crema, 'M176 178 178 178 178.5 185 184 188 183 190 176 187Z')}
${path(C.sol, poly(Array.from({ length: 12 }, (_, i) => [234 + Math.cos(i * 0.5236) * 17, 230 + Math.sin(i * 0.5236) * 17])))}${path(C.tinta, poly(Array.from({ length: 10 }, (_, i) => [234 + Math.cos(i * 0.628) * 11, 230 + Math.sin(i * 0.628) * 11])))}
${path(ARENISCA, 'M208 338 209 290 204 286 220 280 233 266 246 280 262 285 257 290 258 338Z')}${path(C.tinta, arco(221, 292, 24, 46) + arco(276, 300, 10, 38) + arco(172, 306, 9, 32) + rejas(166, 220, 1, 2, 1, 36, 8, 12) + arco(326, 254, 12, 26) + arco(352, 256, 11, 25) + arco(376, 258, 9, 24) + arco(334, 300, 18, 38) + rejas(362, 304, 1, 1, 1, 1, 12, 16))}
${path(ARENISCA, 'M112 336 400 334 400 426 112 426Z')}${path(BRONCE, 'M330 335 400 334 400 426 344 426Z')}${path(C.tinta, 'M112 350 330 348 330 351 112 353ZM124 372 200 371 200 374 124 375ZM214 392 334 390 334 393 214 395ZM350 366 400 365 400 368 350 369Z', 0.35)}
${path(C.crema, 'M190 334 246 334 156 432 74 432Z')}${path(C.tinta, [0, 1, 2, 3, 4, 5].map((i) => { const t = 0.1 + i * 0.155, a = 190 - 116 * t, b = 246 - 90 * t, y = 334 + 98 * t; return poly([[a, y], [b, y], [b - 4.6, y + 5], [a - 5.9, y + 5]]); }).join(''), 0.55)}${path(C.tinta, 'M246 330 252 334 161 433 154 433Z')}
${path(C.sol, 'M0 408 70 402 170 418 400 408 400 470 0 470Z')}${path(BRONCE, 'M262 424 282 398 304 408 322 388 350 402 372 384 400 396 400 448 254 446Z')}${path(C.tinta, 'M322 388 350 402 344 446 326 446ZM372 384 400 396 400 446 384 446ZM282 398 304 408 296 446 284 446Z', 0.45)}
${path(C.tinta, 'M39 424 43 372 48 372 49 424ZM45 372 20 366 6 380 14 358 34 356 18 340 40 344 47 360 54 340 74 340 58 356 80 360 84 382 70 368Z')}
${path(C.mar, olas(444, 25, 8, 1))}${path(HONDO, olas(474, 31, 8, 3))}${path(C.tinta, olas(504, 36, 7, 5))}${path(C.tinta, 'M262 492C268 462 286 446 322 438 310 456 312 474 320 490Z')}${path(C.crema, 'M250 494 332 491 340 496 244 499Z')}`;
}

/** Aguja de Montserrat: un dedo de roca con la cabeza redonda, claro del lado del sol y con los estratos marcados en el otro. */
function dedo(x, base, w, top, luz, sombra) {
  const L = [[-0.58, base], [-0.55, top + w * 1.6], [-0.5, top + w * 0.8], [-0.45, top + w * 0.44], [-0.35, top + w * 0.2], [-0.19, top + w * 0.05], [0.02, top], [0.22, top + w * 0.05], [0.37, top + w * 0.2], [0.46, top + w * 0.43], [0.5, top + w * 0.8], [0.54, top + w * 1.6], [0.6, base]].map(([a, y]) => [x + a * w, y]);
  const d = poly([[x + w * 0.02, base], [x - w * 0.1, top + w * 2.4], [x + w * 0.06, top + w * 1.7], [x - w * 0.04, top + w * 0.9], [x + w * 0.08, top + w * 0.4], ...L.slice(6)]); let v = '';
  for (let i = 0; i < 3; i++) { const y = top + w * (0.95 + i * 0.75); if (y < base - 20) v += poly([[x + w * 0.535, y], [x + w * 0.2, y + 3], [x + w * 0.535, y + 5]]); } return path(luz, poly(L)) + path(sombra, d) + path(luz, v, 0.6);
}

function montserrat() {
  const ROCA = '#e7b784', FONDO = '#2b8c86', MURO = '#e3cfa6', ACERO = '#8fb7b4';
  const nube = (y, seed, n, r) => { const p = [[-10, 520]]; for (let i = 0; i <= n; i++) { const x = (i / n) * 420 - 10, k = r * (0.75 + 0.4 * Math.sin(i * 2.3 + seed)); p.push([x - k * 0.9, y + k * 0.35], [x - k * 0.45, y - k * 0.55], [x + k * 0.2, y - k * 0.7], [x + k * 0.8, y - k * 0.05]); } p.push([410, 520]); return poly(p); };
  return `<rect width="400" height="520" fill="${C.mar}"/>${sol(306, 96, 46)}
${[[22, 60, 150], [66, 48, 118], [112, 64, 74], [160, 46, 100], [204, 58, 62], [250, 48, 116], [300, 54, 158], [350, 58, 176], [394, 50, 210]].map(([x, w, t]) => path(FONDO, poly([[x - w * 0.6, 340], [x - w * 0.52, t + w], [x - w * 0.42, t + w * 0.4], [x - w * 0.2, t + 6], [x + 2, t], [x + w * 0.26, t + 8], [x + w * 0.44, t + w * 0.5], [x + w * 0.6, 340]]))).join('')}
${dedo(18, 340, 46, 196, ROCA, C.tinta)}${dedo(136, 340, 44, 150, ROCA, C.tinta)}${dedo(62, 340, 52, 140, ROCA, C.tinta)}${dedo(98, 340, 40, 202, ROCA, C.tinta)}${dedo(182, 340, 56, 116, ROCA, C.tinta)}${dedo(230, 340, 46, 166, ROCA, C.tinta)}${dedo(320, 340, 46, 206, ROCA, C.tinta)}${dedo(276, 340, 52, 180, ROCA, C.tinta)}${dedo(372, 340, 60, 226, ROCA, C.tinta)}
${path(PINO, 'M0 330 20 306 38 316 56 298 78 312 100 300 122 314 150 304 400 304 400 330 384 310 400 380 0 390Z')}
<g transform="translate(6 7)">${path(C.tinta, 'M96 378 96 236 142 234 142 272 232 270 232 258 246 230 258 256 262 282 334 284 334 292 392 292 392 378Z')}</g>
${path(TEJA, 'M230 268 233 258 258 256 264 268ZM140 274 228 270 234 282 140 284ZM330 290 388 290 392 300 330 300Z')}
${path(C.crema, 'M236 258 238 244 254 244 256 258Z')}${path(C.tinta, `M236 244 246 214 256 244ZM240 246 244 246 244 257 240 257ZM248 246 252 246 252 257 248 257Z`)}
${path(C.crema, 'M94 380 94 236 90 234 90 228 134 226 134 380Z')}${path(ARENISCA, 'M120 227 138 228 138 380 121 380Z')}${path(MURO, 'M138 282 232 280 232 380 138 380Z')}${path(C.crema, 'M232 278 326 280 326 380 232 380Z')}${path(MURO, 'M326 298 394 298 394 380 326 380Z')}
${path(C.tinta, arco(97, 236, 6, 20) + arco(105, 235, 6, 21) + arco(113, 235, 6, 21) + rejas(98, 266, 2, 6, 11, 17, 5, 8) + rejas(145, 290, 6, 5, 14.6, 17, 6, 9) + rejas(334, 308, 4, 4, 15, 17, 6, 8) + rejas(244, 322, 5, 1, 17, 1, 8, 13) + rejas(248, 298, 5, 1, 17, 1, 3, 9))}
${path(ARENISCA, 'M262 280 266 280 266 380 262 380ZM292 280 296 280 296 380 292 380ZM232 350 326 350 326 354 232 354Z', 0.8)}${path(C.tinta, 'M88 226 136 224 137 229 89 231Z')}
${path(C.tinta, 'M0 392 90 380 400 376 400 392 90 396 0 410Z')}${path(C.sol, [110, 160, 210, 260, 310, 360].map((x) => poly([[x, 385.5 - (x - 110) * 0.015], [x + 26, 385 - (x - 110) * 0.015], [x + 26, 388 - (x - 110) * 0.015], [x, 388.5 - (x - 110) * 0.015]])).join(''))}
${path(VERDE, 'M0 408 90 395 400 391 400 520 0 520Z')}${path(ACERO, 'M176 394 400 391 400 396 176 399Z' + Array.from({ length: 9 }, (_, i) => poly([[188 + i * 26, 394], [192 + i * 26, 394], [193 + i * 26, 436], [187 + i * 26, 436]])).join('') + 'M188 412 400 409 400 412 188 415Z')}
${path(ROCA, 'M196 520 204 452 226 430 252 438 262 424 296 428 312 442 336 426 372 434 400 424 400 520Z')}${path(C.tinta, 'M226 430 252 438 240 470 250 520 232 520 222 470ZM296 428 312 442 306 478 318 520 296 520 288 470ZM372 434 400 424 400 520 384 520 376 474Z')}
${path(PINO, 'M0 430 22 412 40 420 60 408 84 420 104 410 128 424 150 414 176 430 200 424 214 446 190 470 200 520 0 520Z')}
<path fill="none" stroke="${C.crema}" stroke-width="3.6" d="M-10 470 410 330"/>
${path(C.crema, nube(500, 1, 7, 26))}${path('#cfe3dc', nube(516, 4, 9, 20))}
${path(C.tinta, 'M92 430 98 428 101 446 95 447Z')}${path(C.tinta, 'M66 452 74 444 128 442 138 450 140 486 132 498 74 500 64 490Z')}${path(C.sol, 'M62 448 70 440 124 438 134 446 136 482 128 494 70 496 60 486Z')}${path(C.tinta, 'M68 454 92 453 92 472 68 473ZM98 453 128 452 128 471 98 472Z')}${path(TEJA, 'M61 478 136 475 136 480 61 483Z')}`;
}

const ART = { sitges, montserrat }, hechas = {};
export const postal = (id) => (hechas[id] ??= `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[id]()}</svg>`);
