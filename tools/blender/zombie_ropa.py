"""Ropa con letras en cada lengua: repinta solo los rotulos del socorrista y del heladero sobre la textura ya publicada.
  blender -b --factory-startup -P zombie_ropa.py -- <socorrista|heladero> <carpeta de salida> [en ca eu gl]
Parte de <tipo>_color.webp (español) y de la malla de zombies.bin, asi que no hace falta reconstruir el personaje. Los textos salen de
dev/carteles/<lengua>.js (camiseta, helados); si coinciden con el español no se escribe nada. Primero pinta el español y lo compara con
la textura: si no encaja (error medio > 0.05) se detiene. Si cambian los ficheros que salen, ajustar src/world/zombies/ropa.js."""
import sys, os, re, json, time
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D)
import numpy as np, bpy
from zombie_sdf import *
import zombie_tipos as T

ROOT = os.path.join(D, '..', '..'); Z_ = os.path.join(ROOT, 'public', 'models', 'zombies'); A = sys.argv[sys.argv.index('--') + 1:]; name, out, langs = A[0], A[1], A[2:] or ['en', 'ca', 'eu', 'gl']
KEY = dict(socorrista='camiseta', heladero='helados')[name]; t0 = time.time(); log = lambda *a: print('[ropa]', name, *a, f'({time.time() - t0:.0f} s)', flush=True)


def word(l): return re.search(r'\b%s: "([^"]+)"' % KEY, open(os.path.join(ROOT, 'dev', 'carteles', l + '.js'), encoding='utf8').read())[1].upper()


def load(f):
    b = bpy.data.images.load(os.path.join(Z_, f)); b.colorspace_settings.name = 'Non-Color'; w, h = b.size; a = np.empty(w * h * 4, F); b.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1, :, :3].copy()


def save(im, f, q=90):
    N = len(im); b = bpy.data.images.new(f, N, N); b.colorspace_settings.name = 'Non-Color'; b.pixels.foreach_set(np.concatenate([im[::-1], np.ones((N, N, 1), F)], 2).astype(F).ravel()); b.file_format = 'WEBP'; b.save(filepath=os.path.join(out, f), quality=q); return os.path.getsize(os.path.join(out, f))


todo = {l: word(l) for l in langs}; es = word('es'); assert es == T.ROTULO[name], 'el español de dev/carteles no es el de zombie_tipos.py'
for l, t in todo.items(): assert set(t) <= set(T.GLY), f'{l}: faltan letras en GLY para {t}'
np.random.seed(0); z = getattr(T, name)(); m = z.m if name == 'socorrista' else z.accB[0]
for q in [z.m] + [a[0] for a in (z.accA, z.accB) if a]: q.disp = {**T.BASE_DISP, **z.disp}
# malla publicada -> posicion de cada texel
js = json.load(open(os.path.join(Z_, 'zombies.json'))); t = next(x for x in js['types'] if x['name'] == name); L = t['lods'][0]; bin_ = open(os.path.join(Z_, 'zombies.bin'), 'rb').read(); n = L['verts']; at = lambda k, d, c, N=n: np.frombuffer(bin_, d, N * c, L[k]).reshape(N, c)
P = at('p', np.float32, 3) / F(t['scale']); Nv = at('n', np.int8, 3) / F(127); U = at('u', np.uint16, 2) / F(65535); I = at('i', np.uint16, 3, L['tris']).astype(int); J = at('j', np.uint8, 4)[:, 0]
base, mask = load(name + '_color.webp'), load(name + '_mask.webp'); N = len(base); TT, BW, _ = raster(U, I, N); msk = TT >= 0; f = I[np.maximum(TT, 0)]; p3 = (P[f] * BW[..., None]).sum(2).astype(F); nn = (Nv[f] * BW[..., None]).sum(2).astype(F); nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-9)
if name == 'socorrista': zone = msk & (J[f[..., 0]] < 17) & (np.abs(p3[..., 0]) < .165) & (np.abs(p3[..., 1] - 1.24) < .12)  # delante 1.19, detras 1.29
else: q = (p3 - V(0, 1.015, .315)) @ rot(x=7); zone = msk & (J[f[..., 0]] == 18) & (np.abs(q[..., 0]) < .15) & (np.abs(q[..., 1]) < .04) & (q[..., 2] > .08)
ys, xs = np.where(zone); o = spatial(p3[ys, xs]); ys, xs = ys[o], xs[o]; p = project(m, p3[ys, xs], nn[ys, xs]); log('texeles', len(p))
g, _ = m.grad(p, .0012); _, M, G = m.ev(p); ce = F(.0045); cav = (m.ev(p + g * ce)[0] + m.ev(p - g * ce)[0]) / ce; occ = mask[ys, xs, 1]


def paint(w):
    T.ROTULO[name] = w; S = 16384; return np.concatenate(list(POOL.map(lambda i: T.paint(z, p[i:i + S], g[i:i + S], M[i:i + S], G[i:i + S], cav[i:i + S], occ[i:i + S])[0], range(0, len(p), S)))).astype(F)


c0 = paint(es); e = np.abs(c0 - base[ys, xs]).mean(); blank = paint(' '); ink = np.abs(c0 - blank).max(1) > .05; e1 = np.abs(c0 - base[ys, xs])[ink].mean(); e2 = np.abs(blank - base[ys, xs])[ink].mean()
log(f'español contra publicada: error medio {e:.4f}, en las letras {e1:.4f} (sin letras seria {e2:.4f})'); assert e < .05 and e1 < e2 / 3, 'no encaja con la textura publicada'
os.makedirs(out, exist_ok=True)
for l, w in todo.items():
    if w == es: log(l, w, 'igual que en español'); continue
    c = paint(w); d = np.abs(c - c0).max(1) > .01; im = base.copy(); im[ys[d], xs[d]] = c[d]; ch = np.zeros((N, N), bool); ch[ys[d], xs[d]] = True
    near = ch.copy()
    for _ in range(12): near |= np.roll(near, 1, 0) | np.roll(near, -1, 0) | np.roll(near, 1, 1) | np.roll(near, -1, 1)
    edge = near & ~msk; im[edge] = dilate(im * msk[..., None], msk, 12)[edge]; log(l, w, 'texeles cambiados', int(d.sum()), 'bytes', save(im, f'{name}_color_{l}.webp'))
