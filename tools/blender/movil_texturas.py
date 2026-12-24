"""Variantes a mitad de tamaño para telefonos: cada textura de public/ deja una copia en la subcarpeta movil/ de su sitio.
  blender -b --factory-startup -P movil_texturas.py [-- [--out carpeta] nombre nombre...]      (sin nombres, todas; ~40 s)
Hay que repetirlo despues de cambiar un original. Solo las pide el juego en el movil (src/core/device.js: MOVIL) y, si falta alguna,
usa el original. El color se promedia en lineal, igual que los mips de la GPU; normales, mascaras y datos, tal cual. Los carteles
(signs, deco) llevan un filtro mas afilado para que los textos se sigan leyendo."""
import sys, os, glob, time
import numpy as np, bpy

F = np.float32; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public'); t0 = time.time()
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; OUT = ROOT
if '--out' in A: i = A.index('--out'); OUT = A[i + 1]; del A[i:i + 2]
# carpeta -> [(empieza o acaba asi, es color sRGB, calidad webp)]; la primera regla que encaja
RULES = {
    'textures/terrain': [('_col', 1, 86), ('_nrm', 0, 88), ('', 0, 86)],
    'textures/fx': [('', 0, 86)],
    'models/props': [('mat_a', 1, 86), ('fol_c', 1, 86), ('signs', 2, 88), ('deco', 2, 86), ('', 0, 88)],
    'models/zombies': [('_color', 1, 86), ('', 0, 86)],
}
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)


def half(a, sharp):
    """Mitad por ejes: media de 2 texeles, o [-1 9 9 -1]/16 si es un cartel."""
    for ax in (0, 1):
        a = np.moveaxis(a, ax, 0); m = (a[0::2] + a[1::2]) * 0.5
        if sharp: p = np.pad(a, [(1, 1)] + [(0, 0)] * (a.ndim - 1), 'edge'); m = m * 1.125 - (p[0:-3:2] + p[3::2]) * 0.0625
        a = np.moveaxis(m, 0, ax)
    return a


total = [0, 0]
for d, rules in RULES.items():
    for f in sorted(glob.glob(os.path.join(ROOT, d, '*.webp'))):
        n = os.path.basename(f)[:-5]
        if A and n not in A: continue
        _, kind, q = next(r for r in rules if r[0] in n)
        b = bpy.data.images.load(f); b.colorspace_settings.name = 'Non-Color'; b.alpha_mode = 'CHANNEL_PACKED'; w, h = b.size; a = np.empty(w * h * 4, F); b.pixels.foreach_get(a); a = a.reshape(h, w, 4)
        alpha = bool(a[..., 3].min() < 0.999); c = half(lin(a[..., :3]) if kind else a[..., :3], kind == 2); o = np.ones((h // 2, w // 2, 4), F)
        o[..., :3] = np.clip(srgb(np.clip(c, 0, 1)) if kind else c, 0, 1)
        if alpha: o[..., 3] = half(a[..., 3:], False)[..., 0]
        g = os.path.join(OUT, d, 'movil'); os.makedirs(g, exist_ok=True); g = os.path.join(g, n + '.webp')
        r = bpy.data.images.new(n + '.m', w // 2, h // 2, alpha=alpha); r.colorspace_settings.name = 'Non-Color'; r.alpha_mode = 'CHANNEL_PACKED'
        r.pixels.foreach_set(o.astype(F).ravel()); r.file_format = 'WEBP'; r.save(filepath=g, quality=q); s = os.path.getsize(g); total[0] += os.path.getsize(f); total[1] += s
        print(f'{d}/movil/{n}.webp {w // 2}x{h // 2}{" alfa" if alpha else ""} {os.path.getsize(f) // 1024} -> {s // 1024} KB', flush=True)
        bpy.data.images.remove(b); bpy.data.images.remove(r)
print(f'total {total[0] / 1e6:.1f} -> {total[1] / 1e6:.1f} MB en {time.time() - t0:.0f} s')
