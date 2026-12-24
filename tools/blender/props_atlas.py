"""Guarda los atlas dibujados por dev/props_atlas.html (python normal; necesita Vite en 8321).
Uso: props_atlas.py [fol_c fol_a signs deco] [es en ca eu gl] [--out carpeta]
Con lenguas y sin nombres hace signs y deco. El español es signs.webp; los demas, signs_en.webp... (los textos, en dev/carteles)."""
import subprocess, sys, os, json, base64
from concurrent.futures import ThreadPoolExecutor
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); out = os.path.join(root, 'public', 'models', 'props')
args = sys.argv[1:]
if '--out' in args: i = args.index('--out'); out = args[i + 1]; del args[i:i + 2]
langs = [a for a in args if a in ('es', 'en', 'ca', 'eu', 'gl')]; names = [a for a in args if a not in langs] or (['signs', 'deco'] if langs else ['fol_c', 'fol_a', 'signs', 'deco'])


def bake(l):
    r = subprocess.run([sys.executable, os.path.join(root, 'tools', 'shot.py'), f'dev/props_atlas.html?lang={l}', '--size', '2048x2048', '-a', 'wait:window.ok@40'] + sum([['-a', f"eval:await dump('{n}')"] for n in names], []) + ['-a', 'eval:apretado'], capture_output=True, text=True, encoding='utf8')
    vals = [json.loads(x[7:]) for x in r.stdout.splitlines() if x.startswith('[eval] ')]; log = [x[:300] for x in r.stdout.splitlines() if not x.startswith('[eval]')] + [r.stderr[-500:]]
    if len(vals) != len(names) + 1: return '\n'.join([l + ' ERROR'] + log)
    for n, v in zip(names, vals):
        b = base64.b64decode(v); f = n + ('' if l == 'es' or n.startswith('fol') else '_' + l) + '.webp'; open(os.path.join(out, f), 'wb').write(b); log.append(f'{f} {len(b)}')
    return '\n'.join(log + [f'{l} apretados: {vals[-1]}'])


with ThreadPoolExecutor(2) as ex:
    for t in ex.map(bake, langs or ['es']): print(t)
