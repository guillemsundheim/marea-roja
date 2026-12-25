"""Hitos: faro y velero. Los de Sitges, en props_sitges_*.py."""
from props_lib import *
from props_vegetation import UP, curve, shade
from props_beach import WHITE, TAU, rowboat
from props_buildings import wq
RED, YEL, TEAL, IRON = hexc('#c4202b'), hexc('#f0b021'), hexc('#158a94'), hexc('#23292b')
def lighthouse(m):  # 21 m
    n = m.q(28, 12); prof = [(0, y) for y in np.linspace(-1.5, 15.5, 12)]
    for i in range(11): r0, y0 = prof[i]; r1, y1 = prof[i + 1]; r0, r1 = [2.6 - 1.05 * (max(0, y) / 15.5) ** .85 for y in (y0, y1)]; m.lathe([(r0, y0), (r1, y1)], n, 'concrete', col=(1.45, 1.42, 1.36) if (i // 2) % 2 == 0 else shade(RED, 1.35))
    m.lathe([(1.5, 15.4), (2.3, 15.7), (2.3, 15.9), (0, 15.9)], n, 'concrete', col=WHITE); m.torus((0, 16.9, 0), 2.2, .04, n, 5, 'paintmetal', col=IRON); m.torus((0, 16.4, 0), 2.2, .025, n, 4, 'paintmetal', col=IRON)
    for i in range(m.q(24, 10)): a = i * TAU / m.q(24, 10); m.rod((math.sin(a) * 2.2, 15.9, math.cos(a) * 2.2), (math.sin(a) * 2.2, 16.9, math.cos(a) * 2.2), .02, 4, 'paintmetal', caps=False, col=IRON)
    m.lathe([(1.3, 15.9), (1.3, 16.7), (1.35, 16.75), (0, 16.75)], n, 'paintmetal', col=WHITE); m.lathe([(.45, 16.7), (.6, 17.3), (.6, 18.1), (.45, 18.7), (0, 18.7)], 12, 'gloss', col=hexc('#ffe2a8'), em=9)
    for i in range(8): a = i * TAU / 8; m.rod((math.sin(a) * 1.3, 16.7, math.cos(a) * 1.3), (math.sin(a) * 1.3, 19, math.cos(a) * 1.3), .045, 4, 'paintmetal', col=IRON)
    m.lathe([(1.55, 18.95), (1.55, 19.1), (1.1, 19.9), (.25, 20.5), (.18, 20.9), (0, 21)], n, 'paintmetal', col=RED); m.rod((0, 20.9, 0), (0, 22.6, 0), .03, 4, 'steel')
    m.box((0, 1.1, 2.5), (1.1, 2.2, .3), 'planks', col=TEAL); [m.box((0, y, 2.6 - 1.05 * (y / 15.5) ** .85 - .02), (.55, .9, .12), 'gloss', ch=.02, col=hexc('#26343a')) for y in (4.5, 8, 11.5)]
    # casa del farero
    m.box((6, 1.6, 0), (7, 4.2, 5), 'stucco', col=WHITE, ch=.02); s = .7
    for sg in (1, -1): q = ((2.2, 3.6, sg * 2.9), (9.8, 3.6, sg * 2.9), (9.8, 5.2, 0), (2.2, 5.2, 0)); m.quad(*(q if sg > 0 else q[::-1]), uv=((0, 0), (4.4, 0), (4.4, 1.9), (0, 1.9)) if sg > 0 else ((0, 1.9), (4.4, 1.9), (4.4, 0), (0, 0)), layer='teja', double=True)
    for x in (2.5, 9.5): m.raw('U', [(x, 3.5, -2.5), (x, 3.5, 2.5), (x, 5.15, 0)], [(np.sign(x - 6), 0, 0)] * 3, [(0, 0)] * 3, [[0, 1, 2]] if x < 6 else [[0, 2, 1]], 'stucco')
    for x in (4, 6, 8): m.box((x, 1.9, 2.5), (.9, 1.2, .06), 'gloss', ch=.01, col=hexc('#ffcf8a') if x == 6 else hexc('#26343a'), em=1.2 if x == 6 else 0); [m.box((x + sg * .68, 1.9, 2.53), (.42, 1.25, .05), 'louver', col=TEAL) for sg in (-1, 1)]
def sailboat(m):  # fondeado; flotacion en y=0
    with m.at(0, -.55, 0): rowboat(m, 8.5, 2.7, 1.35, layer='gloss')
    m.box((0, .95, -.3), (1.6, .55, 3.4), 'gloss', ch=.12, col=WHITE); m.rod((0, .8, .6), (0, 11.5, .3), .06, 6, 'steel'); m.rod((0, 1.9, .5), (0, 1.75, -3.6), .05, 6, 'steel'); m.tube([(0, 1.98, .3), (0, 1.9, -1.6), (0, 1.86, -3.4)], [.09, .17, .08], 7, 'canvas', col=TEAL)
    for z in (4.2, -4.1): m.rod((0, .9, z), (0, 11.3, .3), .008, 3, 'steel', caps=False)
    for s in (-1, 1): m.rod((s * 1.2, .8, .2), (0, 10.5, .3), .008, 3, 'steel', caps=False)
MODELS = dict(lighthouse=(lighthouse, 2), sailboat=(sailboat, 2))
AO = {k: dict(ao_dist=3., rays=20) for k in MODELS}
