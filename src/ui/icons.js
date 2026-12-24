// Iconos recortados a cúter (caja 100×100, relleno par-impar). Sirven al HUD (SVG), al minimapa y a los bidones (canvas).
export const ICONS = {
  tiempo: 'M32 4 70 6 94 32 95 68 68 95 31 94 5 66 7 30ZM45 20 45 56 73 70 79 59 57 48 56 20Z',
  creditos: 'M6 30 14 6 38 13 50 6 63 13 87 6 95 30 68 74 50 98 31 73Z',
  nitro: 'M56 2 78 36 72 44 90 62 84 84 64 98 34 97 14 80 10 58 30 32 36 46 50 28ZM50 58 36 74 42 88 58 88 64 74Z',
  reparacion: 'M62 5 82 4 68 22 78 34 97 20 95 44 78 58 62 55 32 92 16 96 5 84 10 68 45 38 44 20Z',
  congelados: 'M36 2 64 3 78 18 77 68 60 70 59 97 42 98 41 70 23 68 22 17ZM36 18 35 54 43 54 44 18ZM56 18 57 54 65 54 64 18Z',
  gigante: 'M36 6 64 5 76 20 70 36 82 38 97 94 3 95 19 38 31 36 25 20ZM42 18 38 24 42 34 59 34 63 24 58 18Z',
  agarre: 'M30 3 41 10 59 10 70 3 80 12 80 24 91 32 98 48 91 58 93 72 82 82 70 82 62 94 46 97 38 88 24 88 14 78 16 64 5 54 4 38 14 30 14 16ZM40 32 31 48 38 66 56 70 69 58 68 40 56 30Z',
  lunar: 'M58 3 40 22 36 48 48 72 72 82 92 76 74 94 44 98 16 80 4 50 14 20 36 5Z',
  onda: 'M50 1 60 26 86 12 74 38 99 50 74 61 87 88 60 75 50 99 39 75 12 88 26 61 1 50 26 38 13 12 40 26ZM50 36 38 44 38 58 50 65 62 58 62 44Z',
  explosivos: 'M54 26 66 14 80 18 88 6 97 13 86 32 72 28 66 36 78 52 76 78 56 96 28 95 8 76 8 48 28 30ZM28 44 20 56 28 62 36 50Z',
  frenos: 'M4 40 26 16 96 20 96 52 76 74 66 74 64 90 54 90 53 74 4 72ZM16 46 16 60 66 63 67 49Z',
  resaca: 'M40 2 61 3 61 30 76 46 76 97 25 98 25 46 40 30ZM36 56 36 80 65 79 65 56Z',
  zombi: 'M22 8 48 2 78 9 93 34 86 60 74 66 76 80 66 78 63 94 52 84 44 97 36 80 24 84 27 66 12 58 7 32ZM24 32 36 40 24 50 32 55 42 45 50 53 56 46 47 39 55 30 48 25 40 33 30 26ZM66 32 60 42 68 50 79 44 78 34Z',
  coche: 'M34 14 67 14 82 40 96 48 95 78 84 79 83 92 68 92 67 80 33 80 32 92 17 92 16 79 5 78 4 48 18 40ZM39 24 31 41 69 41 61 24ZM17 54 18 65 33 63 31 54ZM69 54 67 63 82 65 83 54Z',
  bandera: 'M12 2 24 2 24 8 94 14 74 36 96 60 24 56 24 98 12 98Z',
  aleta: 'M4 84C18 40 44 12 90 4 70 28 70 56 88 84Z',
};
const cache = new Map();
export const iconPath = (id) => { if (!cache.has(id)) cache.set(id, new Path2D(ICONS[id])); return cache.get(id); };
/** Dibuja centrado en (x, y). */
export function drawIcon(g, id, x, y, size, color) {
  g.save(); g.translate(x - size / 2, y - size / 2); g.scale(size / 100, size / 100); g.fillStyle = color; g.fill(iconPath(id), 'evenodd'); g.restore();
}
export const svgIcon = (id, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${ICONS[id]}"/></svg>`;
