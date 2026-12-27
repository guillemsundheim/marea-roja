"""Publico de las gradas en un mapa nevado: los mismos cuerpos y posturas que props_crowd.py, abrigados. Sin accesorios de verano; anorak y gorro
llevan el tinte de cada espectador, y pantalon, botas, guantes y bufanda van fijos. blender -b --factory-startup -P tools/blender/props_build.py -- crowd_neu"""
import props_crowd as pc
from props_lib import *
B = {n: i for i, n in enumerate(pc.BONES)}; ACC = (B['accA'], B['accB'])
def abrigat(kind, pose, pant, bufanda, visera=False):
    cos = pc.person(kind, pose); t = next(q for q in pc.JS['types'] if q['name'] == kind)
    def f(m):
        cos(m); part = m.parts[-1]; l = t['lods'][1 + m.lod]; n = l['verts']; g = lambda k, dt, c: np.frombuffer(pc.BIN, dt, n * c, l[k]).reshape(n, c)
        P = g('p', '<f4', 3).astype(float); C = g('c', 'u1', 4) / 255.; J = g('j', 'u1', 4).astype(int); W = g('w', 'u1', 4).astype(float); b = J[np.arange(n), W.argmax(1)]; y = P[:, 1]; hj = t['joints'][B['head']]; nj = t['joints'][B['neck']][1]; o = (.55 + .45 * C[:, 3])[:, None]
        col, D = part[4], part[5]; es = lambda *k: np.isin(b, [B[x] for x in k])
        def pinta(q, c, tint=0): col[q] = (np.asarray(c, float) * o)[q]; D[q, 1] = tint * 255
        tronc = es('hips', 'spine', 'chest', 'uarmL', 'uarmR', 'farmL', 'farmR'); pinta(tronc, (.86, .86, .86), 1); pinta(es('hips') & (y < t['joints'][B['hips']][1] - .02) | es('thighL', 'thighR', 'shinL', 'shinR'), pant); pinta(es('footL', 'footR'), (.035, .035, .04)); pinta(es('handL', 'handR'), (.05, .05, .06))
        pinta(es('neck', 'chest') & (y > nj - .045) & (y < nj + .055), bufanda); pinta(es('spine') & (np.abs(y - t['joints'][B['spine']][1] - .03) < .022), (.25, .25, .27), 1)
        cap = es('head') & (y - hj[1] > .125 - .32 * np.maximum(0, P[:, 2] - hj[2]) * (0 if visera else -1)); pinta(cap, (.92, .92, .92), 1); vora = cap & (y - hj[1] < .165 + .32 * np.maximum(0, P[:, 2] - hj[2])); pinta(vora, bufanda)
        k = ~np.isin(b, ACC)[part[6]].any(1); part[6] = part[6][k]; dalt = np.where(es('head'), y, -9).argmax(); m.ball(part[1][dalt] + A(0, .025, 0), .055, m.q(7, 5), m.q(5, 3), 'terry', col=bufanda, wind=.25)
    return f
up, SIT = pc.up, pc.SIT
MODELS = dict(
    crowd_a=(abrigat('turista', dict(uarmL=up(.55), farmL=up(.1), uarmR=up(-.5), farmR=up(-.25), chest=(-8, 0, 0), head=(-16, 0, 6), jaw=(20, 0, 0)), (.045, .055, .085), (.80, .62, .10)), 2),
    crowd_c=(abrigat('socorrista', dict(uarmL=(.3, -.05, 1), farmL=(.05, .12, 1), uarmR=(-.6, .3, .5), farmR=(-.2, 1, .2), chest=(10, -6, 0), head=(-14, 0, -10), jaw=(22, 0, 0)), (.12, .11, .10), (.75, .75, .78)), 2),
    crowd_d=(abrigat('turista', dict(SIT, uarmL=(.35, -.7, .6), farmL=(-.25, .2, 1), uarmR=up(-.6), farmR=up(.2), spine=(4, 0, 5), head=(-6, -12, 6), jaw=(12, 0, 0)), (.05, .05, .055), (.60, .05, .04)), 2),
    crowd_f=(abrigat('heladero', dict(SIT, uarmL=(.4, -.8, .4), farmL=(-.1, -.1, 1), uarmR=(-.4, -.8, .4), farmR=(.1, .15, 1), spine=(10, 0, -4), chest=(8, 0, 0), head=(-14, 10, -14), jaw=(8, 0, 0)), (.09, .10, .13), (.05, .22, .42)), 2))
AO = {}
