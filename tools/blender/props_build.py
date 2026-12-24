"""Construye los GLB de props. blender -b --factory-startup -P tools/blender/props_build.py -- vegetation beach street buildings landmarks crowd"""
import sys, os, time
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import importlib, traceback
from props_lib import M, write_glb
for g in [a for a in sys.argv[sys.argv.index('--') + 1:]]:
    mod = importlib.import_module('props_' + g); t0 = time.time(); out = []
    for name, (fn, lods) in mod.MODELS.items():
        for l in range(lods):
            try:
                m = M(name, l); fn(m); ao = mod.AO.get(name, {}); m.finish(rays=ao.get('rays', 40 if l == 0 else 20), **{k: v for k, v in ao.items() if k != 'rays'}); m.name = f'{name}@{l}'; out.append(m)
            except Exception: print('ERROR', name, l); traceback.print_exc()
    p = os.path.join(here, '..', '..', 'public', 'models', 'props', g + '.glb'); write_glb(p, out)
    print(g, round(time.time() - t0, 1), 's', os.path.getsize(p) // 1024, 'KB', ' '.join(f'{m.name}:{m.tris}' for m in out))
