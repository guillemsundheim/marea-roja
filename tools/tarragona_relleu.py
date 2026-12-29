# Relleu real de Tarragona per al joc: MDT de 2 m de l'IGN (CC BY 4.0), ja mostrejat cada 10 m als eixos del joc -> src/core/mapas/tarragona_relleu.js (cada 20 m)
#   python tools/tarragona_relleu.py real10.json src/core/mapas
# Entrada: { x0, z0, pas: 10, nx, nz, h: cotes reals en m }. Eixos: origen al centre de l'arena, +X rumb 62 graus, +Z rumb 152 (mar).
import base64, json, sys
R = json.load(open(sys.argv[1])); nx, nz, p = R['nx'], R['nz'], R['pas']; h = [R['h'][j * nx:(j + 1) * nx] for j in range(nz)]
def suau(a):  # 1-2-1 en les dues direccions: treu l'esglao dels metres sencers
    n, m = len(a), len(a[0]); g = lambda j, i: a[min(max(j, 0), n - 1)][min(max(i, 0), m - 1)]
    return [[(4 * g(j, i) + 2 * (g(j, i - 1) + g(j, i + 1) + g(j - 1, i) + g(j + 1, i)) + g(j - 1, i - 1) + g(j - 1, i + 1) + g(j + 1, i - 1) + g(j + 1, i + 1)) / 16 for i in range(m)] for j in range(n)]
h = suau(suau(h)); joc = lambda y: y if y <= 4 else 4 + (y - 4) * 0.7  # al joc els desnivells van al 70 %
U, B, st = 0.05, -10, 2; q = [[round((joc(h[j][i]) - B) / U) for i in range(0, nx, st)] for j in range(0, nz, st)]; b = bytearray()
for f in q:
    a = 0
    for v in f: b += ((v - a) & 0xffff).to_bytes(2, 'little'); a = v
s = base64.b64encode(bytes(b)).decode()
open(sys.argv[2] + '/tarragona_relleu.js', 'w', newline='\r\n').write('// Relieve real de Tarragona cada 20 m, en los ejes del juego y con los desniveles al 70 %%. Fuente: MDT02 del Instituto Geografico Nacional (CC BY 4.0 ign.es).\n// Generado por tools/tarragona_relleu.py; enteros de 16 bits en diferencias por filas (core/mapas/relleu.js).\nexport default { x0: %d, z0: %d, pas: %d, nx: %d, nz: %d, u: %g, base: %g, d: \'%s\' };\n' % (R['x0'], R['z0'], p * st, len(q[0]), len(q), U, B, s)); print(len(s) // 1024, 'KB', len(q[0]), len(q))
