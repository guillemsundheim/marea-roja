"""Publico de las gradas: los bañistas zombi (niveles 1 y 2 de zombies.bin, con color por vertice) puestos en una postura fija.
El vaiven y los saltos los hace el shader (assets.js) con el peso de viento: 0 en los pies, 1 en las manos."""
import os, json
from props_lib import *
DIR_Z = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'zombies'); JS = json.load(open(os.path.join(DIR_Z, 'zombies.json'))); BIN = open(os.path.join(DIR_Z, 'zombies.bin'), 'rb').read()
BONES = JS['bones'] if isinstance(JS['bones'][0], str) else 'hips spine chest neck head uarmL farmL handL uarmR farmR handR thighL shinL footL thighR shinR footR accA accB jaw'.split()
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 2, 2, 4]; D2 = math.pi / 180
def aim(d0, d1):
    """Giro minimo que lleva la direccion d0 a d1."""
    a, b = nrm(A(*d0)), nrm(A(*d1)); v = np.cross(a, b); c = a @ b; K = A([0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)
def person(kind, pose, scale=1.):
    t = next(q for q in JS['types'] if q['name'] == kind)
    def f(m):
        l = t['lods'][1 + m.lod]; n = l['verts']; g = lambda k, dt, c: np.frombuffer(BIN, dt, n * c, l[k]).reshape(n, c)
        P = g('p', '<f4', 3).astype(float); N = g('n', 'i1', 3) / 127.; C = g('c', 'u1', 4) / 255.; Jn = g('j', 'u1', 4).astype(int); Wt = g('w', 'u1', 4) / 255.; F = np.frombuffer(BIN, '<u2', l['tris'] * 3, l['i']).reshape(-1, 3)
        J = np.array(t['joints'], float); par = list(PARENT)
        for i, a in enumerate(t['acc']):
            if a: par[17 + i] = BONES.index(a['parent'])
        G = [np.eye(3)] * 20; O = J.copy(); order = [0, 1, 2, 3, 4, 19, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]
        for b in order:
            p = par[b]; name = BONES[b]
            if p >= 0: O[b] = O[p] + G[p] @ (J[b] - J[p])
            R = G[p] if p >= 0 else np.eye(3); v = pose.get(name)
            if v is None: G[b] = R
            elif name[:4] in ('uarm', 'farm', 'thig', 'shin'):  # miembros: direccion en el mundo
                kid = {'uarmL': 6, 'farmL': 7, 'uarmR': 9, 'farmR': 10, 'thighL': 12, 'shinL': 13, 'thighR': 15, 'shinR': 16}[name]; G[b] = aim(J[kid] - J[b], v)
            else: G[b] = R @ rotm(*[x * D2 for x in v])
        if 'at' in pose: O = O + A(*pose['at'])
        w = Wt / np.maximum(Wt.sum(1, keepdims=True), 1e-6); Q = np.zeros_like(P); M_ = np.zeros_like(N); GA_, OA = np.array(G), np.array(O)
        for k in range(4): b = Jn[:, k]; Q += w[:, k:k + 1] * (np.einsum('nij,nj->ni', GA_[b], P - J[b]) + OA[b]); M_ += w[:, k:k + 1] * np.einsum('nij,nj->ni', GA_[b], N)
        sway = np.array([{'uarm': .5, 'farm': .8, 'hand': 1.}.get(BONES[b][:4], .25 if b in (3, 4, 19) else .12 if b in (1, 2) else 0) for b in range(20)]); s_ = t['scale'] * scale
        m.raw('U', Q * s_, M_, np.stack([Q[:, 0], Q[:, 1]], 1), F, 'matte', col=C[:, :3] ** 2.2 * (.55 + .45 * C[:, 3:4]), wind=(w * sway[Jn]).sum(1), ao=False)
    return f
up = lambda x, z=.1: (x, 1, z)
SIT = dict(at=(0, -.52, -.05), thighL=(.28, -.12, 1), thighR=(-.28, -.12, 1), shinL=(.06, -1, .12), shinR=(-.10, -1, .22), footL=(-10, 0, 0), footR=(-10, 0, 0))
MODELS = dict(
    crowd_a=(person('turista', dict(uarmL=up(.55), farmL=up(.1), uarmR=up(-.5), farmR=up(-.25), chest=(-8, 0, 0), head=(-16, 0, 6), jaw=(20, 0, 0))), 2),
    crowd_b=(person('flotador', dict(uarmL=(.5, -.6, .7), farmL=(-.1, .8, .6), uarmR=up(-.35), farmR=up(.15, .3), spine=(4, 8, 5), head=(-8, 14, -8), jaw=(16, 0, 0))), 2),
    crowd_c=(person('socorrista', dict(uarmL=(.3, -.05, 1), farmL=(.05, .12, 1), uarmR=(-.6, .3, .5), farmR=(-.2, 1, .2), chest=(10, -6, 0), head=(-14, 0, -10), jaw=(22, 0, 0))), 2),
    crowd_d=(person('pamela', dict(SIT, uarmL=(.35, -.7, .6), farmL=(-.25, .2, 1), uarmR=up(-.6), farmR=up(.2), spine=(4, 0, 5), head=(-6, -12, 6), jaw=(12, 0, 0))), 2),
    crowd_e=(person('surfista', dict(uarmL=up(.8), farmL=up(-.2), uarmR=(-.7, .5, .3), farmR=up(-.1), chest=(-4, 10, 0), head=(-12, -10, 0), jaw=(18, 0, 0))), 2),
    crowd_f=(person('heladero', dict(SIT, uarmL=(.4, -.8, .4), farmL=(-.1, -.1, 1), uarmR=(-.4, -.8, .4), farmR=(.1, .15, 1), spine=(10, 0, -4), chest=(8, 0, 0), head=(-14, 10, -14), jaw=(8, 0, 0))), 2))
AO = {}
