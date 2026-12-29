"""Construye los zombis. Uso:
  blender -b --factory-startup -P zombie_build.py -- <tipo> preview <carpeta>     vista rapida de la escultura
  blender -b --factory-startup -P zombie_build.py -- <tipo> build <carpeta_models> [tam_textura]
  blender -b --factory-startup -P zombie_build.py -- pack <carpeta_models>        junta los .npz en zombies.bin/json
Con ZTRAMOS=<carpeta> el build guarda cada paso y se corta con codigo 3 a los ~30 s: se repite la orden hasta que salga con 0
(borra la carpeta si cambias la escultura o la pintura).
Tras rehacer el socorrista o el heladero (build + pack) hay que pasar zombie_ropa.py: sus texturas de cada lengua dependen de esta malla."""
import sys, os, time, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
from zombie_sdf import *
import zombie_tipos as T, zombie_montserrat as TM, zombie_nuria as TN, zombie_tarragona as TT

ARG = sys.argv[sys.argv.index('--') + 1:]
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'accA', 'accB', 'jaw']
B = {n: i for i, n in enumerate(BONES)}
t00 = time.time(); log = lambda *a: print(f'[{time.time() - t00:6.1f}]', *a, flush=True)


TRAMOS = os.environ.get('ZTRAMOS')
if TRAMOS:
    os.makedirs(TRAMOS, exist_ok=True)
    import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)


def memo(name, f):
    """Resultado de f() (tupla de arrays), guardado en disco si se trabaja por tramos."""
    if not TRAMOS: return f()
    q = os.path.join(TRAMOS, name + '.npz')
    if os.path.exists(q): d = np.load(q); return tuple(d[k] for k in d.files)
    v = f(); np.savez(q + '.tmp.npz', *v); os.replace(q + '.tmp.npz', q); log('guardado', name)
    if time.time() - t00 > 30: log('sigue'); sys.stdout.flush(); os._exit(3)
    return v


def trozos(name, n, f, S=90000):
    """f(rebanada) por bloques de S elementos, cada uno con su memo; devuelve las columnas unidas."""
    if not TRAMOS: S = max(n, 1)
    R = [memo('%s_%d' % (name, i), lambda i=i: f(slice(i, i + S))) for i in range(0, n, S)]
    return tuple(np.concatenate([x[k] for x in R]) for k in range(len(R[0])))


def models(z):
    out = [z.m] + [a[0] for a in (z.accA, z.accB) if a]
    for m in out: m.disp = {**T.BASE_DISP, **z.disp}
    return out


def ordered(f, p, *a, **k):
    """Aplica una evaluacion con los puntos en orden espacial."""
    o = spatial(p); r = f(p[o], *[x[o] for x in a], **k); inv = np.empty(len(o), np.int64); inv[o] = np.arange(len(o))
    return tuple(x[inv] for x in r) if isinstance(r, tuple) else r[inv]


def shade(z, m, p, occ=None, e=.0012):
    g, _ = m.grad(p, e); D, M, G = m.ev(p); ce = .0045; cav = (m.ev(p + g * F(ce))[0] + m.ev(p - g * F(ce))[0]) / ce
    if occ is None: occ = np.ones(len(p), F)
    S = 16384; R = list(POOL.map(lambda i: T.paint(z, p[i:i + S], g[i:i + S], M[i:i + S], G[i:i + S], cav[i:i + S], occ[i:i + S]), range(0, len(p), S)))
    c, r, k = [np.concatenate([x[i] for x in R]) for i in range(3)]
    return g, c.astype(F), r.astype(F), k.astype(F), M, G


# ---------------------------------------------------------------- vista previa
def to_mesh(name, P, faces):
    me = bpy.data.meshes.new(name); me.from_pydata(P.tolist() if len(P) < 1 else [], [], []); n, k = len(P), faces.shape[1]
    me.vertices.add(n); me.vertices.foreach_set('co', P.astype(F).ravel()); me.loops.add(len(faces) * k); me.loops.foreach_set('vertex_index', faces.ravel().astype(np.int32))
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, len(faces) * k, k, dtype=np.int32)); me.update(calc_edges=True); me.validate()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob


def preview(z, out):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    mat = bpy.data.materials.new('v'); mat.use_nodes = True; nt = mat.node_tree; bs = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'col'; nt.links.new(a.outputs['Color'], bs.inputs['Base Color']); r = nt.nodes.new('ShaderNodeAttribute'); r.attribute_name = 'rough'; nt.links.new(r.outputs['Fac'], bs.inputs['Roughness'])
    for i, m in enumerate(models(z)):
        p, q = mesh(m, .0042); p, = (ordered(lambda x: x, p),) if 0 else (p,); g, c, rr, k, M, G = ordered(lambda x: shade(z, m, x), p); log('malla', i, len(p), len(q))
        P = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1); ob = to_mesh('m%d' % i, P, q); ob.data.materials.append(mat); lin = np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
        at = ob.data.attributes.new('col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([lin, np.ones((len(p), 1))], 1).astype(F).ravel()); ob.data.attributes.new('rough', 'FLOAT', 'POINT').data.foreach_set('value', rr); ob.data.shade_smooth()
    render(out, z.name, z.C)


def render(out, name, C, views=('f', 'b', 'h')):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
    try: pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
    except Exception as e: log(e)
    sc.cycles.samples = 40; sc.cycles.use_denoising = True; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .55, .75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    for e, s, col, rt in ((3.6, .03, (1, .80, .55), (58, 0, 48)), (1.6, .2, (.7, .8, 1), (60, 0, 215))): L = bpy.data.lights.new('s', 'SUN'); L.energy = e; L.angle = s; L.color = col; o = bpy.data.objects.new('s', L); o.rotation_euler = np.radians(rt); bpy.context.collection.objects.link(o)
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co; sc.render.film_transparent = False; sc.view_settings.view_transform = 'AgX'; from mathutils import Vector
    V3 = dict(f=((1.5, -3.6, 1.35), (0, 0, .93), 620, 900, 58), b=((-1.7, 3.5, 1.5), (0, 0, .93), 620, 900, 58), h=((.42, -1.05, C[1] + .05), (0, -.03, C[1] - .06), 900, 900, 75))
    for k in views:
        a, t, x, y, f = V3[k]; co.location = a; co.rotation_euler = (Vector(t) - Vector(a)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = f; sc.render.resolution_x, sc.render.resolution_y = x, y; sc.render.filepath = os.path.join(out, f'{name}_{k}.png'); bpy.ops.render.render(write_still=True)
    log('render')


# ---------------------------------------------------------------- malla de juego
def decimate(ob, target, weight=None):
    """Colapso de aristas hasta `target` triangulos; `weight` 0..1 = zonas que conservan mas detalle."""
    if weight is not None:
        vg = ob.vertex_groups.new(name='w'); q = np.round(weight * 20).astype(int)
        for v in np.unique(q): vg.add(np.where(q == v)[0].tolist(), v / 20, 'REPLACE')
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    for _ in range(8):
        n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        if n <= target * 1.04: break
        mo = ob.modifiers.new('d', 'DECIMATE'); mo.ratio = target / n; mo.use_collapse_triangulate = True
        if weight is not None: mo.vertex_group = 'w'; mo.vertex_group_factor = 1.0; mo.invert_vertex_group = True
        bpy.ops.object.modifier_apply(modifier=mo.name)


def arrays(ob):
    """(posiciones, triangulos, uv por esquina) del objeto triangulado."""
    me = ob.data; me.calc_loop_triangles(); P = np.empty(len(me.vertices) * 3, F); me.vertices.foreach_get('co', P); n = len(me.loop_triangles)
    t = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); l = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', l)
    uv = np.zeros(len(me.loops) * 2, F)
    if me.uv_layers: me.uv_layers.active.data.foreach_get('uv', uv)
    return P.reshape(-1, 3), t.reshape(-1, 3), uv.reshape(-1, 2)[l].reshape(-1, 3, 2)


def recorta(ob, label):
    """Caras que el despliegue angular ha encogido a casi nada (el fondo de un tubo: cola de bufanda, punta de esqui): isla propia, partida en dos mitades. Devuelve cuantas."""
    P, tri, uv = arrays(ob); cr = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); A = np.linalg.norm(cr, axis=1) + 1e-12; d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; r = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / A
    e2f, nb = {}, [[] for _ in tri]
    for k, t in enumerate(tri.tolist()):
        for u, v in ((0, 1), (1, 2), (2, 0)): e2f.setdefault((min(t[u], t[v]), max(t[u], t[v])), []).append(k)
    for fs in e2f.values():
        if len(fs) == 2 and label[fs[0]] == label[fs[1]]: nb[fs[0]].append(fs[1]); nb[fs[1]].append(fs[0])
    def grupos(ok):
        libre = ok.copy()
        for k in np.where(ok)[0]:
            if not libre[k]: continue
            st, g = [k], []; libre[k] = False
            while st:
                f = st.pop(); g.append(f)
                for y in nb[f]:
                    if libre[y]: libre[y] = False; st.append(y)
            yield np.array(g)
    mal = np.zeros(len(tri), bool)
    for g in grupos(np.ones(len(tri), bool)): o = np.argsort(r[g]); c = np.cumsum(A[g][o]); mal[g] = r[g] < r[g][o][np.searchsorted(c, c[-1] * .7)] / 8
    n = 0
    for g in list(grupos(mal)):
        if A[g].sum() < 4e-4: continue
        q = P[tri[g]].mean(1); w = A[g][:, None]; q = q - (q * w).sum(0) / w.sum(); ax = np.linalg.eigh(q.T @ (q * w))[1][:, 0]; m = int(label.max()) + 1; label[g] = m + (cr[g] @ ax > 0); n += len(g)
    return n


def unwrap(ob, label, scale, abre=False):
    """Costuras en los limites de `label` (por cara) y despliegue angular; `scale` = densidad relativa por cara."""
    import bmesh
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    for e in bm.edges: fs = e.link_faces; e.seam = bool(len(fs) != 2 or label[fs[0].index] != label[fs[1].index])
    bm.to_mesh(me); bm.free(); me.uv_layers.new(name='uv'); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
    for _ in range(4 if abre else 0):
        k = recorta(ob, label); log('caras recortadas', k)
        if not k: break
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        for e in bm.edges: fs = e.link_faces; e.seam = bool(len(fs) != 2 or label[fs[0].index] != label[fs[1].index])
        bm.to_mesh(me); bm.free(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
    # densidad de texel uniforme (medida por isla) y proyeccion plana de las islas degeneradas
    P, tri, uv = arrays(ob); n = len(tri); comp = np.arange(n); e2f = {}
    for k, t in enumerate(tri.tolist()):
        for u, v in ((0, 1), (1, 2), (2, 0)): e2f.setdefault((min(t[u], t[v]), max(t[u], t[v])), []).append(k)
    ed = np.array([fs for fs in e2f.values() if len(fs) == 2 and label[fs[0]] == label[fs[1]]])
    while True:
        m = np.minimum(comp[ed[:, 0]], comp[ed[:, 1]]); c2 = comp.copy(); np.minimum.at(c2, ed[:, 0], m); np.minimum.at(c2, ed[:, 1], m)
        if (c2 == comp).all(): break
        comp = c2
    cr = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); A3 = np.linalg.norm(cr, axis=1) + 1e-12; bad = 0
    for c in np.unique(comp):
        f = np.where(comp == c)[0]; d1, d2 = uv[f, 1] - uv[f, 0], uv[f, 2] - uv[f, 0]; au = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; r = np.abs(au) / A3[f]; med = np.median(r)
        flip = A3[f][(au * np.sign(au.sum() or 1) < 0) | (r < med / 9) | (r > med * 9)].sum() / A3[f].sum()
        if len(f) < 5 or not np.isfinite(med) or med < 1e-9 or (flip > .25 and len(f) < 60):
            nn = cr[f].sum(0); nn = nn / max(1e-12, np.linalg.norm(nn)); ax = np.eye(3)[np.argmin(np.abs(nn))]; t1 = np.cross(nn, ax); t1 /= max(1e-9, np.linalg.norm(t1)); t2 = np.cross(nn, t1); q = P[tri[f]]; uv[f] = np.stack([q @ t1, q @ t2], -1); sc = 1.
        else: sc = np.sqrt(A3[f].sum() / np.abs(au).sum()); bad += flip > .1
        uv[f] = (uv[f] - uv[f].reshape(-1, 2).mean(0)) * sc * scale[f[0]] + (c % 97, c // 97)
    # islas que se pisan a si mismas (pliegues): se parten por eje dominante y se proyectan en plano
    nxt, split = int(comp.max()) + 1, 0; nb = [[] for _ in range(n)]
    for i, j in ed.tolist(): nb[i].append(j); nb[j].append(i)
    fnn = cr / (A3[:, None])
    for c in np.unique(comp):
        f = np.where(comp == c)[0]; q = uv[f].reshape(-1, 2); lo = q.min(0); sz = max(1e-9, (q.max(0) - lo).max()); T_, _, ov = raster((q - lo) / sz * .98 + .01, np.arange(len(q)).reshape(-1, 3), 200)
        if ov < 12 or ov < .004 * (T_ >= 0).sum(): continue
        split += 1; ins = set(f.tolist()); sn = {i: fnn[i] for i in ins}
        for _ in range(4): sn = {i: (lambda v: v / max(1e-9, np.linalg.norm(v)))(sn[i] * A3[i] + sum((sn[j] * A3[j] for j in nb[i] if j in ins), np.zeros(3))) for i in ins}
        ax6 = {i: int(np.abs(v).argmax()) * 2 + int(v[np.abs(v).argmax()] > 0) for i, v in sn.items()}
        for _ in range(3):
            for i in ins:
                near = [ax6[j] for j in nb[i] if j in ins]
                if near and near.count(ax6[i]) == 0: ax6[i] = max(set(near), key=near.count)
        left = set(ins)
        while left:
            st = [left.pop()]; g_ = [st[0]]
            while st:
                i = st.pop()
                for j in nb[i]:
                    if j in left and ax6[j] == ax6[i]: left.discard(j); st.append(j); g_.append(j)
            g_ = np.array(g_); nn = cr[g_].sum(0); nn = nn / max(1e-12, np.linalg.norm(nn)); ax = np.eye(3)[np.argmin(np.abs(nn))]; t1 = np.cross(nn, ax); t1 /= max(1e-9, np.linalg.norm(t1)); t2 = np.cross(nn, t1); q = P[tri[g_]]; w = np.stack([q @ t1, q @ t2], -1); comp[g_] = nxt; uv[g_] = (w - w.reshape(-1, 2).mean(0)) * scale[g_[0]] + (nxt % 97, nxt // 97); nxt += 1
    log('islas partidas', split)
    log('islas uv', len(np.unique(comp)), 'deformadas', bad); me.uv_layers.active.data.foreach_set('uv', uv.astype(F).ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0035, rotate=True, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')


def weights(z, p, G, acc):
    """Pesos analiticos por zona. acc: -1 cuerpo, 0/1 accesorio."""
    N = len(p); W = np.zeros((N, 20), F); J = z.J; y = p[:, 1]; ax = np.abs(p[:, 0]); st = sstep
    if acc >= 0: W[:, B['accA'] + acc] = 1; return W
    tor = np.isin(G, (T.TORSO, T.SKIRT)); a, b, c, d = st(1.00, 1.12, y), st(1.17, 1.30, y), st(1.44, 1.52, y), st(1.55, 1.62, y)
    W[tor, 0] = (1 - a)[tor]; W[tor, 1] = (a * (1 - b))[tor]; W[tor, 2] = (b * (1 - c))[tor]; W[tor, 3] = (c * (1 - d))[tor]; W[tor, 4] = d[tor]
    lg = tor & (y < .98); k = st(.98, .84, y) * (.85 if (G == T.SKIRT).any() else .5) * lg; sL = st(-.05, .05, p[:, 0]); sk = (G == T.SKIRT) * st(.62, .48, y) * .35 * lg
    for s, t, sh in ((sL, 'thighL', 'shinL'), (1 - sL, 'thighR', 'shinR')): W[:, B[t]] += k * s * (1 - sk); W[:, B[sh]] += k * s * sk
    W[:, 0] *= (1 - k)
    W[G == T.HEAD, B['head']] = 1; jw = G == T.JAW; W[jw, B['jaw']] = 1
    for tag, ht, L, sg in ((T.ARML, T.HANDL, 'L', 1), (T.ARMR, T.HANDR, 'R', -1)):
        m = np.isin(G, (tag, ht)); q = p * V(sg, 1, 1); t = (q - J['uarm']) @ J['adir']; s0, s1, s2 = st(-.02, .05, t), st(.25, .32, t), st(.52, .57, t); h = G == ht; s1 = np.where(h, 1, s1); s2 = np.where(h & (t > .5), 1, s2)
        for bn, w in (('chest', 1 - s0), ('uarm' + L, s0 * (1 - s1)), ('farm' + L, s1 * (1 - s2)), ('hand' + L, s1 * s2)): W[m, B[bn]] = w[m]
    for tag, bn in ((TN.PALL, 'handL'), (TN.PALR, 'handR')): W[G == tag, B[bn]] = 1  # bastones: rigidos con la mano aunque lleguen a la espalda
    for tag, L in ((T.LEGL, 'L'), (T.LEGR, 'R')):
        m = G == tag; s0, s1, s2 = st(.99, .88, y), st(.55, .46, y), st(.115, .07, y) * st(-.05, .0, p[:, 2] + .06)
        for bn, w in (('hips', 1 - s0), ('thigh' + L, s0 * (1 - s1)), ('shin' + L, s1 * (1 - s2)), ('foot' + L, s1 * s2)): W[m, B[bn]] = w[m]
    return W


def smooth_w(W, quads, it, fixed):
    e = np.concatenate([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]]); a = np.concatenate([e[:, 0], e[:, 1]]); b = np.concatenate([e[:, 1], e[:, 0]]); n = len(W); deg = np.maximum(np.bincount(a, minlength=n), 1)
    for _ in range(it): S = np.stack([np.bincount(a, W[b, j], n) for j in range(W.shape[1])], 1) / deg[:, None]; W = np.where(fixed[:, None], W, W * .4 + S * .6).astype(F)
    return W


def build(z, out, N):
    from mathutils.kdtree import KDTree
    bpy.ops.wm.read_factory_settings(use_empty=True); ms = models(z); P, tri, uv, W, G, M, part, Nv = memo('geo', lambda: geometry(z, ms))
    # vertices unicos (posicion, uv)
    key = np.concatenate([tri.reshape(-1, 1).astype(np.int64), np.round(uv.reshape(-1, 2) * 16384).astype(np.int64)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); vi = tri.reshape(-1)[first]; U = uv.reshape(-1, 2)[first]; I0 = inv.reshape(-1, 3); log('vertices', len(vi), 'tri', len(I0))
    # ---- horneado
    TT, BW, over = memo('raster', lambda: raster(U, I0, N)); msk = TT >= 0; t = TT[msk]; w = BW[msk]; f = I0[t]; log('texeles', msk.mean().round(3), 'solapados', over)
    p3 = (P[vi][f] * w[..., None]).sum(1).astype(F); nn = (Nv[vi][f] * w[..., None]).sum(1).astype(F); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); pt = part[vi][f[:, 0]]; col = np.zeros((len(t), 3), F); rough = np.zeros(len(t), F); K = np.zeros(len(t), F); gn = np.zeros((len(t), 3), F); occ = np.ones(len(t), F)
    for i, m in enumerate(ms):
        s = np.where(pt == i)[0]; s = s[spatial(p3[s])]; q, = trozos('proy%d' % i, len(s), lambda c: (project(m, p3[s][c], nn[s][c]),)); log('proyectado', i)
        a4, = trozos('ao%d' % i, len(q[::7]), lambda c: (ordered(lambda x, g: ao(m, x, g), q[::7][c], ordered(lambda x: m.grad(x, .004, False)[0], q[::7][c])),), 15000); o4 = np.repeat(a4, 7)[:len(s)]; img = np.zeros((N, N, 1), F); mk = np.zeros((N, N), F); ys, xs = np.where(msk); img[ys[s], xs[s], 0] = o4; mk[ys[s], xs[s]] = 1
        for ax in (0, 1): img, mk = [sum(np.roll(a, d, ax) for d in range(-3, 4)) for a in (img, mk)]
        occ[s] = (img[..., 0] / np.maximum(mk, 1))[ys[s], xs[s]]; log('ao', i)
        g, c, r, k, _, _ = trozos('pintura%d' % i, len(s), lambda c: shade(z, m, q[c], occ[s][c])); col[s], rough[s], K[s], gn[s] = c, r, k, g; log('pintado', i)
    Tt, Bb = cot_frame(P[vi], U, I0); Tt, Bb = Tt[t], Bb[t]; Tt = Tt - nn * (Tt * nn).sum(1, keepdims=True); Bb = Bb - nn * (Bb * nn).sum(1, keepdims=True); sc = 1 / np.sqrt(np.maximum(np.maximum((Tt * Tt).sum(1), (Bb * Bb).sum(1)), 1e-12)); Tt *= sc[:, None]; Bb *= sc[:, None]
    Mx = np.stack([Tt, Bb, nn], 2).astype(np.float64); Mx += np.eye(3) * 1e-6; ts = np.linalg.solve(Mx, gn[..., None].astype(np.float64))[..., 0]; ts[~np.isfinite(ts).all(1)] = (0, 0, 1); ts[:, 2] = np.maximum(ts[:, 2], .15); ts /= np.maximum(np.linalg.norm(ts, axis=1, keepdims=True), 1e-9)
    def save(name, val, q):
        im = np.zeros((N, N, 3), F); im[msk] = val; im = dilate(im, msk, 12); e = im.sum(-1) == 0; im[e] = val.mean(0); n_, q = z.salida[name] if z.salida else (N, q); k = N // n_
        if k > 1: im = im[:n_ * k, :n_ * k].reshape(n_, k, n_, k, 3).mean((1, 3))
        b = bpy.data.images.new(name, n_, n_); b.colorspace_settings.name = 'Non-Color'; b.pixels.foreach_set(np.concatenate([im[::-1], np.ones((n_, n_, 1), F)], 2).astype(F).ravel())
        b.file_format = 'WEBP'; b.filepath_raw = os.path.join(out, f'{z.name}_{name}.webp'); s = bpy.context.scene.render.image_settings; b.save(filepath=b.filepath_raw, quality=q); log(name, os.path.getsize(b.filepath_raw) // 1024, 'KB')
    save('color', col, 88); save('normal', ts.astype(F) * .5 + .5, 93); save('mask', np.stack([rough, occ, K], 1), 84)
    # ---- LODs: sin textura, con el color horneado promediado en los vertices
    lod = [(vi, U, I0, P, Nv, W, M, part, None)]; sel = np.random.RandomState(1).permutation(len(t))[:70000]; kc = KDTree(len(sel)); [kc.insert(v, k) for k, v in enumerate(p3[sel].tolist())]; kc.balance(); lin = np.concatenate([col[sel] ** 2.2 * occ[sel][:, None] ** .5, rough[sel][:, None], K[sel][:, None]], 1)
    kd = KDTree(len(P)); [kd.insert(v, k) for k, v in enumerate(P.tolist())]; kd.balance()
    T1, T2 = z.lods or ((1400, 300, 260), (270, 80, 60))
    for hv, off, tgts in ((.015, .002, T1), (.030, .008, T2)):
        pp, tt, nr, nn2, base = [], [], [], [], 0
        for i, m in enumerate(ms):
            p, q = memo('lod%d_%d' % (hv * 1000, i), lambda: mesh(m, hv, off)); o2 = to_mesh('l', p, q); tg = tgts[i] + (tgts[2] if len(ms) == 2 and i == 1 else 0); decimate(o2, tg, None); p2, t2, _ = arrays(o2); g, _ = m.grad(p2, .008, False)
            pp.append(p2); tt.append(t2 + base); base += len(p2); nn2.append(g); own = np.where(part == i)[0]; k2 = KDTree(len(own)); [k2.insert(v, k) for k, v in enumerate(P[own].tolist())]; k2.balance(); nr.append(own[[k2.find(v)[1] for v in p2.tolist()]])
        p2, t2, nr, n2 = np.concatenate(pp), np.concatenate(tt), np.concatenate(nr), np.concatenate(nn2); f2 = np.cross(p2[t2[:, 1]] - p2[t2[:, 0]], p2[t2[:, 2]] - p2[t2[:, 0]]); a2 = np.zeros_like(p2); [np.add.at(a2, t2[:, k], f2) for k in range(3)]; a2 /= np.maximum(np.linalg.norm(a2, axis=1, keepdims=True), 1e-12)
        n2 = n2 * .7 + a2; n2 /= np.maximum(np.linalg.norm(n2, axis=1, keepdims=True), 1e-9); cc = np.stack([lin[[h[1] for h in kc.find_n(v, 26 if hv < .02 else 80)]].mean(0) for v in p2.tolist()]); cc[:, :3] = np.clip(cc[:, :3], 0, 1) ** (1 / 2.2)
        lod.append((np.arange(len(p2)), np.zeros((len(p2), 2), F), t2, p2, n2, W[nr], M[nr], part[nr], cc)); log('lod', len(t2), len(p2))
    res = {}
    for i, (v, u, idx, p, n, w, mm, pa, cc) in enumerate(lod):
        ww = w[v]; o = np.argsort(-ww, 1)[:, :4]; vv = np.take_along_axis(ww, o, 1); vv = np.where(vv < .02, 0, vv); vv /= np.maximum(vv.sum(1, keepdims=True), 1e-9); vb = np.round(vv * 255).astype(int); vb[:, 0] += 255 - vb.sum(1)
        res.update({f'p{i}': (p[v] * z.scale).astype(F), f'n{i}': np.round(n[v] * 127).astype(np.int8), f'u{i}': np.round(u * 65535).astype(np.uint16), f'j{i}': o.astype(np.uint8), f'w{i}': vb.astype(np.uint8), f'e{i}': ((mm[v] == T.EYE) * 255).astype(np.uint8), f'i{i}': idx.astype(np.uint16)})
        if cc is not None: res[f'c{i}'] = np.round(np.clip(cc[:, :4], 0, 1) * 255).astype(np.uint8); res[f'k{i}'] = np.round(np.clip(cc[:, 4], 0, 1) * 255).astype(np.uint8)
    J = z.J; S = z.scale; mj = lambda v: v * V(-1, 1, 1); hd = z.C
    jt = [J['hips'], J['spine'], J['chest'], J['neck'], J['head'], J['uarm'], J['farm'], J['hand'], mj(J['uarm']), mj(J['farm']), mj(J['hand']), J['thigh'], J['shin'], J['foot'], mj(J['thigh']), mj(J['shin']), mj(J['foot'])]
    bbs = []
    for k, a in enumerate((z.accA, z.accB)):
        if a: q = P[part == [x for x in range(1, 3) if (([0, 1] if z.accA else [1])[x - 1:x] == [k])][0]]; jt.append((q.min(0) + q.max(0)) / 2); bbs.append({**dict(parent=a[1], half=((q.max(0) - q.min(0)) / 2 * S).round(4).tolist()), **(a[2] if len(a) > 2 else {})})
        else: jt.append(J['chest']); bbs.append(None)
    jt.append(J['jaw']); meta = dict(name=z.name, scale=S, joints=np.round(np.array(jt) * S, 4).tolist(), acc=bbs, head=(hd * S).round(4).tolist()); np.savez(os.path.join(out, z.name + '.npz'), meta=json.dumps(meta), **res); log('guardado')


def geometry(z, ms):
    """Malla ligera unida y desplegada -> P, tri, uv, W, G, M, part, Nv."""
    from mathutils.kdtree import KDTree
    parts = []; budget = z.malla or dict(turista=(5600, 620, 500), flotador=(5200, 1500, 700), socorrista=(6000, 700), pamela=(6100, 800, 700), surfista=(7600, 700), heladero=(5400, 420, 1100)).get(z.name)
    for i, m in enumerate(ms):
        p, q = memo('malla%d' % i, lambda: mesh(m, .0045 * getattr(z, 'gra', (1, 1, 1))[i])); D, M, G = ordered(lambda x: m.ev(x), p); log('malla', i, len(p)); has = [bool(z.accA), bool(z.accB)]; acc = -1 if i == 0 else [k for k in (0, 1) if has[k]][i - 1]
        W = weights(z, p, G, acc)
        if i == 0: W = smooth_w(W, q, 14, np.isin(M, (T.TEETH, T.EYE)))
        ob = to_mesh('p%d' % i, p, q); hn = z.hs; im = np.ones(len(p), F) * .30
        if i == 0: hd = np.isin(G, (T.HEAD, T.JAW)); im[hd] = .62; im[hd & (p[:, 2] > z.C[2] + .03)] = .90; im[np.isin(G, (T.HANDL, T.HANDR))] = .75; im[np.isin(M, (T.FLESH, T.BONE)) & ~hd] = .6; im[(G == T.LEGL) | (G == T.LEGR)] = .22; im[z.keep(p, M, G)] = .8
        decimate(ob, budget[i], im if i == 0 else None); P, tri, _ = arrays(ob); kd = KDTree(len(p)); [kd.insert(v, k) for k, v in enumerate(p.tolist())]; kd.balance(); near = np.array([kd.find(v)[1] for v in P.tolist()])
        fn_ = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); fn_ /= np.maximum(np.linalg.norm(fn_, axis=1, keepdims=True), 1e-9); fc = P[tri].mean(1); fg = G[near][tri[:, 0]].astype(int); fm = M[near][tri]; J = z.J
        # etiquetas de isla: zona x mitad (delante/detras, palma/dorso)
        half = np.zeros(len(tri), int)
        if i == 0:
            side = lambda c: fc[:, 2] > c
            half = side(-.012).astype(int); arm = np.isin(fg, (T.ARML, T.ARMR)); hnd = np.isin(fg, (T.HANDL, T.HANDR)); q3 = fc * np.where(fc[:, :1] > 0, 1, -1) * V(1, 0, 0) + fc * V(0, 1, 1)
            half[hnd] = (((q3 - J['hand']) @ J['apalm'] - .020 * np.clip(((q3 - J['hand']) @ J['adir'] - .10) / .08, 0, 1.5)) > .004)[hnd]; hd = np.isin(fg, (T.HEAD, T.JAW)); half[hd] = side(z.C[2] - .012)[hd]; fg[hd] = T.HEAD
            fg[np.isin(fg, (T.SKIRT,))] = T.TORSO; foot = np.isin(fg, (T.LEGL, T.LEGR)) & (fc[:, 1] < .075); fg[foot] += 20; half[foot] = (fn_[:, 1] > -.2)[foot]; mo = (fm == T.MOUTH).all(1); fg[mo] = 40; half[mo] = 0; ey = (fm == T.EYE).all(1); fg[ey] = 41; half[ey] = 0
            lab = fg * 10 + half; lab[:] = lab
        else: k = np.abs(fn_).argmax(1); lab = k * 2 + (fn_[np.arange(len(fn_)), k] > 0)
        # las motas de etiqueta se absorben por mayoria
        e2f = {}
        for k, t in enumerate(tri.tolist()):
            for u, v in ((0, 1), (1, 2), (2, 0)): e2f.setdefault((min(t[u], t[v]), max(t[u], t[v])), []).append(k)
        nb = [[] for _ in tri]
        for fs in e2f.values():
            if len(fs) == 2: nb[fs[0]].append(fs[1]); nb[fs[1]].append(fs[0])
        for _ in range(6):
            for k, x in enumerate(nb):
                ls = [lab[y] for y in x]
                if len(ls) == 3 and ls.count(lab[k]) <= 1:
                    best = max(set(ls), key=ls.count)
                    if ls.count(best) >= 2: lab[k] = best
        seen = np.zeros(len(tri), bool)
        for k in range(len(tri)):     # islas diminutas -> a la vecina
            if seen[k]: continue
            st_, comp, border = [k], [], []; seen[k] = True
            while st_:
                f = st_.pop(); comp.append(f)
                for y in nb[f]:
                    if lab[y] != lab[k]: border.append(lab[y])
                    elif not seen[y]: seen[y] = True; st_.append(y)
            if len(comp) < 14 and border: lab[comp] = max(set(border), key=border.count)
        sc_ = np.ones(len(tri), F)
        if i == 0:
            h = np.isin(lab // 10, (T.HEAD, 40, 41)); sc_[h] = 1.75; sc_[h & (lab // 10 == T.HEAD) & (lab % 10 == 0)] = 1.0; sc_[lab // 10 == 40] = .8; sc_[np.isin(lab // 10, (T.HANDL, T.HANDR))] = 1.12; sc_[np.isin(lab // 10, (T.LEGL, T.LEGR, T.LEGL + 20, T.LEGR + 20))] = .85; sc_[np.isin(lab // 10, (TN.PALL, TN.PALR))] = .5
        else: sc_[:] = (z.uvs or dict(flotador=(.72, 1.0), pamela=(.72, .72), surfista=(1, .62), socorrista=(.75, 1)).get(z.name, (.9, .9)))[acc]
        parts.append(dict(ob=ob, lab=lab, sc=sc_, W=W[near], G=G[near], M=M[near], n=len(P), i=i)); log('pieza', i, len(tri), 'islas', len(np.unique(lab)))
    bpy.ops.object.select_all(action='DESELECT'); [p['ob'].select_set(True) for p in parts]; bpy.context.view_layer.objects.active = parts[0]['ob']
    for k, p in enumerate(parts): p['ob'].data.attributes.new('src', 'INT', 'POINT').data.foreach_set('value', np.arange(p['n'], dtype=np.int32) + k * 100000)
    bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.vertex_groups.clear(); unwrap(ob, np.concatenate([p['lab'] + 1000 * k for k, p in enumerate(parts)]), np.concatenate([p['sc'] for p in parts]), getattr(z, 'abre', False))
    P, tri, uv = arrays(ob); src = np.empty(len(P), np.int32); ob.data.attributes['src'].data.foreach_get('value', src); cat = lambda k: np.concatenate([parts[a][k][b] for a, b in [(s // 100000, s % 100000) for s in [src]]]) if 0 else np.stack([parts[s // 100000][k][s % 100000] for s in src])
    W, G, M = cat('W'), cat('G'), cat('M'); part = src // 100000; uv = np.clip(uv, 0, 1); uv[..., 1] = 1 - uv[..., 1]
    # normales de vertice: gradiente suave del SDF (sin detalle fino)
    Nv = np.zeros_like(P)
    for i, m in enumerate(ms): s = part == i; g, _ = ordered(lambda x: m.grad(x, .006, False), P[s]); Nv[s] = g
    fnv = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); An = np.zeros_like(P); [np.add.at(An, tri[:, k], fnv) for k in range(3)]; An /= np.maximum(np.linalg.norm(An, axis=1, keepdims=True), 1e-12)
    Nv = Nv + An * .5; Nv /= np.maximum(np.linalg.norm(Nv, axis=1, keepdims=True), 1e-9); bad = (Nv * An).sum(1) < .35; Nv[bad] = An[bad]
    return P, tri, uv, W, G, M, part, Nv


def en_tira(tri, nv):
    """Orden de triangulos en tira (cada uno pegado al anterior) y vertices por primer uso: los indices y los atributos comprimen a menos de la mitad."""
    edge = {}; [edge.setdefault((min(a, b), max(a, b)), []).append(k) for k, t in enumerate(tri.tolist()) for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))]
    near = [set() for _ in tri]; [near[a].add(b) for l in edge.values() for a in l for b in l if a != b]; done = np.zeros(len(tri), bool); order, stack = [], []
    for s in range(len(tri)):
        if done[s]: continue
        k = s
        while k is not None:
            done[k] = True; order.append(k); stack.append(k); k = None
            while stack and k is None: c = [j for j in near[stack[-1]] if not done[j]]; k = min(c, key=lambda j: sum(not done[q] for q in near[j])) if c else (stack.pop(), None)[1]
    new, out, seen = np.full(nv, -1), [], []
    for t in tri[order].tolist():
        r = max(range(3), key=lambda r: (new[t[(r + 2) % 3]] < 0, new[t[(r + 1) % 3]] < 0, -abs(new[t[r]]))); t = t[r:] + t[:r] # el vertice nuevo, al final
        for v in t:
            if new[v] < 0: new[v] = len(seen); seen.append(v)
        out.append([new[v] for v in t])
    return np.array(out, np.uint16), np.array(seen)


def aprima(P, N, C, G, tri, meta):
    """Baja una malla a `meta` triangulos fundiendo cada vertice con un vecino (error cuadratico mas salto de color). El diezmado de Blender se planta en las
    chapas de dos caras que comparten vertices (escudos, faldas, el carro): cuatro caras por arista. Devuelve triangulos sobre los mismos vertices."""
    import heapq
    T_ = {k: tuple(t) for k, t in enumerate(tri.tolist())}; vt = [set() for _ in P]; Qd = np.zeros((len(P), 4, 4)); C = C.astype(float)[:, :3] / 255
    def nor(a, b, c): return np.cross(P[b] - P[a], P[c] - P[a])
    for k, (a, b, c) in T_.items():
        n = nor(a, b, c); A = np.linalg.norm(n); [vt[v].add(k) for v in (a, b, c)]
        if A > 1e-12: n = n / A; q = np.append(n, -n @ P[a]); Qd[[a, b, c]] += np.outer(q, q) * A
    vecins = lambda v: {u for k in vt[v] for u in T_[k]} - {v}
    def cost(v, u): h = np.append(P[u], 1.); return float(h @ (Qd[v] + Qd[u]) @ h) + 2e-5 * float(((C[v] - C[u]) ** 2).sum()) + 1e-7 * float(((P[v] - P[u]) ** 2).sum()) + (1e-3 if G[v] != G[u] else 0)
    ver = np.zeros(len(P), int); cua = [(cost(v, u), v, u, 0, 0) for v in range(len(P)) for u in vecins(v)]; heapq.heapify(cua)
    while len(T_) > meta and cua:
        _, v, u, a, b = heapq.heappop(cua)
        if ver[v] != a or ver[u] != b or not vt[v] or not vt[u]: continue
        mal = False
        for k in vt[v]:
            t = T_[k]
            if u in t: continue
            n0, n1 = nor(*t), nor(*[u if x == v else x for x in t]); l = np.linalg.norm(n0) * np.linalg.norm(n1)
            if l < 1e-14 or n0 @ n1 < .25 * l: mal = True; break
        if mal: continue
        for k in list(vt[v]):
            t = T_[k]; [vt[x].discard(k) for x in t]
            if u in t: del T_[k]; continue
            T_[k] = t = tuple(u if x == v else x for x in t); [vt[x].add(k) for x in t]
        Qd[u] += Qd[v]; ver[u] += 1; ver[v] += 1
        for x in vecins(u): heapq.heappush(cua, (cost(u, x), u, x, ver[u], ver[x])); heapq.heappush(cua, (cost(x, u), x, u, ver[x], ver[u]))
    return np.array(list(T_.values()))


def repinta(out, name, d, i, tri, n=30000):
    """Color, rugosidad y tinte de los vertices de un nivel sin textura, por minimos cuadrados: que lo interpolado en cada triangulo se parezca a lo pintado en la malla
    buena. Promediar alrededor de cada vertice no vale en las chapas con ribete: los pocos vertices que quedan caen todos en el borde y el escudo rojo sale amarillo."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    def foto(k): im = bpy.data.images.load(os.path.join(out, f'{name}_{k}.webp')); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, F); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)[::-1, :, :3]
    rs = np.random.RandomState(2); P0, T0, U0 = d['p0'].astype(float), d['i0'].astype(int), d['u0'] / 65535.; P1 = d[f'p{i}'].astype(float); fn = np.cross(P0[T0[:, 1]] - P0[T0[:, 0]], P0[T0[:, 2]] - P0[T0[:, 0]]); A = np.linalg.norm(fn, axis=1); f = rs.choice(len(T0), n, p=A / A.sum())
    w = rs.rand(n, 2); g = w.sum(1) > 1; w[g] = 1 - w[g]; w = np.stack([1 - w.sum(1), w[:, 0], w[:, 1]], 1); q = (P0[T0[f]] * w[..., None]).sum(1); uv = (U0[T0[f]] * w[..., None]).sum(1); nq = fn[f] / np.maximum(A[f], 1e-12)[:, None]
    pren = lambda a: a[np.clip((uv[:, 1] * a.shape[0]).astype(int), 0, a.shape[0] - 1), np.clip((uv[:, 0] * a.shape[1]).astype(int), 0, a.shape[1] - 1)]; C, Mk = pren(foto('color')), pren(foto('mask')); Y = np.concatenate([C ** 2.2 * Mk[:, 1:2] ** .5, Mk[:, :1], Mk[:, 2:]], 1)
    bvh = BVHTree.FromPolygons(P1.tolist(), tri.tolist()); X = np.zeros((len(P1), len(P1))); B_ = np.zeros((len(P1), 5))
    for a, na, y in zip(q.tolist(), nq.tolist(), Y):
        c = [(h[3] + (0 if h[1].dot(Vector(na)) > .2 else .05), h[2], h[0]) for h in bvh.find_nearest_range(a, .06)] or [(0, h[2], h[0]) for h in [bvh.find_nearest(a)]]; _, k, loc = min(c, key=lambda h: h[0]); t = tri[k]; e0, e1, e2 = P1[t[1]] - P1[t[0]], P1[t[2]] - P1[t[0]], np.array(loc) - P1[t[0]]
        d00, d01, d11, d20, d21 = e0 @ e0, e0 @ e1, e1 @ e1, e2 @ e0, e2 @ e1; D = max(d00 * d11 - d01 * d01, 1e-14); v = np.clip((d11 * d20 - d01 * d21) / D, 0, 1); u = np.clip((d00 * d21 - d01 * d20) / D, 0, 1 - v); b = np.array([1 - v - u, v, u]); X[np.ix_(t, t)] += np.outer(b, b); B_[t] += b[:, None] * y
    abans = np.concatenate([(d[f'c{i}'][:, :3] / 255.) ** 2.2, d[f'c{i}'][:, 3:] / 255., d[f'k{i}'][:, None] / 255.], 1); l = .35; Z_ = np.clip(np.linalg.solve(X + np.eye(len(P1)) * l, B_ + abans * l), 0, 1); Z_[:, :3] **= 1 / 2.2
    return np.round(Z_[:, :4] * 255).astype(np.uint8), np.round(Z_[:, 4] * 255).astype(np.uint8)


def pack(out, dst, types=T.TYPES, apretar=False, sostre=0):
    """Un .bin con todas las mallas y un .json con el indice. apretar: redondeo de medio milimetro y orden en tira, para que ocupe menos comprimido. sostre: triangulos que puede tener como mucho el segundo nivel (y se repintan los de lejos)."""
    blob = bytearray(); js = dict(bones=BONES, types=[])
    for t in types:
        f = os.path.join(out, t.__name__ + '.npz')
        if not os.path.exists(f): continue
        d = np.load(f); m = json.loads(str(d['meta'])); m['lods'] = []
        for i in range(3):
            L = dict(verts=len(d[f'p{i}']), tris=len(d[f'i{i}'])); tri = d[f'i{i}'].astype(int)
            if sostre and i == 1 and len(tri) > sostre * 1.1: tri = aprima(d['p1'].astype(float), d['n1'], d['c1'], d['k1'], tri, sostre); L['tris'] = len(tri)
            nou = dict(zip('ck', repinta(out, t.__name__, d, i, tri))) if sostre and i else {}
            tira, vs = en_tira(tri, L['verts']) if apretar else (None, None); L['verts'] = len(vs) if apretar else L['verts']
            for k in ('pnujwei' if i == 0 else 'pnjweick'):
                a = nou.get(k, d[f'{k}{i}'])
                if apretar: a = tira if k == 'i' else a[vs]
                if apretar and k == 'p': a = (np.round(a * 1024) / 1024).astype(np.float32)
                if apretar and k == 'n': a = np.clip(np.round(a / 4.) * 4, -127, 127).astype(np.int8)
                if apretar and k == 'u': a = (np.minimum(a.astype(int) + 4, 65535) // 8 * 8).astype(np.uint16) # un octavo de texel
                while len(blob) % 4: blob.append(0)
                L[k] = len(blob); blob += a.tobytes()
            m['lods'].append(L)
        js['types'].append(m); print(m['name'], [l['tris'] for l in m['lods']])
    open(os.path.join(dst, 'zombies.bin'), 'wb').write(blob); json.dump(js, open(os.path.join(dst, 'zombies.json'), 'w'), separators=(',', ':')); print('bin', len(blob) // 1024, 'KB')


if __name__ == '__main__':
    if ARG[0] != 'pack':
        np.random.seed(0); z = next(t for t in T.TYPES + TM.MONTANA + TN.NIEVE_T + TT.ROMANS if t.__name__ == ARG[0])(); log('modelo', ARG[0])
        if ARG[1] == 'preview': os.makedirs(ARG[2], exist_ok=True); preview(z, ARG[2])
        else: os.makedirs(ARG[2], exist_ok=True); build(z, ARG[2], int(ARG[3]) if len(ARG) > 3 else 1024)
    elif len(ARG) > 3 and ARG[3] == 'montserrat': pack(ARG[1], ARG[2], TM.MONTANA, True)
    elif len(ARG) > 3 and ARG[3] == 'nuria': pack(ARG[1], ARG[2], TN.NIEVE_T, True)
    elif len(ARG) > 3 and ARG[3] == 'tarragona': pack(ARG[1], ARG[2], TT.ROMANS, True, 1900)
    else: pack(ARG[1], ARG[2])
