# Flipbooks volumetricos de FX: simulacion Mantaflow + Cycles con 6 luces ortogonales (light groups) => "6-way lighting".
# blender -b --factory-startup -P fx_flipbooks.py -- <puff|explosion|flame> <bake|render|atlas> <dir_trabajo> [--frames a:b] [--res N] [--spp N] [--out dir]
import bpy, sys, os, math, argparse, numpy as np
ap = argparse.ArgumentParser(); ap.add_argument('kind'); ap.add_argument('stage'); ap.add_argument('work')
ap.add_argument('--frames', default='0:64'); ap.add_argument('--res', type=int, default=0); ap.add_argument('--spp', type=int, default=160)
ap.add_argument('--px', type=int, default=256); ap.add_argument('--out', default='')
o = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
W = os.path.join(o.work, o.kind); os.makedirs(W, exist_ok=True)
K = {
    # paso = fotogramas de simulacion por celda del atlas
    'puff': dict(res=116, end=104, first=7, step=2.6, n=36, dom=(4, 4, 4), z=2.0, view=3.7, cz=2.05, dens=5.0),
    'explosion': dict(res=128, end=110, first=2, step=1, n=64, dom=(4.4, 4.4, 4.8), z=2.4, view=4.3, cz=2.2, dens=16.0),
    'flame': dict(res=92, end=160, first=40, step=2, n=32, dom=(2.4, 2.4, 3.6), z=1.8, view=2.9, cz=1.42, dens=4.0),
}[o.kind]
NAMES = ['R', 'L', 'T', 'B', 'K', 'F']  # derecha, izquierda, arriba, abajo, detras (contraluz), frente


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = K['end']; sc.render.fps = 30
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, K['z'])); dom = bpy.context.object; dom.scale = K['dom']; dom.name = 'dom'
    m = dom.modifiers.new('Fluid', 'FLUID'); m.fluid_type = 'DOMAIN'; d = m.domain_settings
    d.domain_type = 'GAS'; d.resolution_max = o.res or K['res']; d.use_adaptive_domain = False
    d.cache_directory = os.path.join(W, 'cache'); d.cache_type = 'ALL'; d.cache_frame_start = 1; d.cache_frame_end = K['end']
    d.cache_data_format = 'OPENVDB'; d.use_noise = True; d.noise_scale = 2; d.noise_strength = 1.6; d.noise_pos_scale = 2.0
    for a in ('use_collision_border_front', 'use_collision_border_back', 'use_collision_border_left', 'use_collision_border_right', 'use_collision_border_top'): setattr(d, a, False)
    d.use_collision_border_bottom = o.kind == 'explosion'
    d.cfl_condition = 3; d.timesteps_max = 4

    def emitter(loc, r, **kw):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=r, location=loc); e = bpy.context.object
        t = bpy.data.textures.new('n', 'CLOUDS'); t.noise_scale = r * 0.55; t.noise_depth = 3
        dm = e.modifiers.new('D', 'DISPLACE'); dm.texture = t; dm.strength = r * 1.1; dm.mid_level = 0.5
        fm = e.modifiers.new('Fluid', 'FLUID'); fm.fluid_type = 'FLOW'; f = fm.flow_settings
        f.flow_type = kw.get('type', 'SMOKE'); f.flow_behavior = 'INFLOW'; f.surface_distance = 0.4; f.volume_density = 1.0 if o.kind == 'puff' else 0
        f.density = kw.get('density', 1); f.temperature = kw.get('temp', 0.3); f.fuel_amount = kw.get('fuel', 1)
        f.use_initial_velocity = True; f.velocity_normal = kw.get('vn', 1); f.velocity_coord = kw.get('v', (0, 0, 0)); f.velocity_random = kw.get('vr', 0.6)
        if 'off' in kw:
            f.use_inflow = True; f.keyframe_insert('use_inflow', frame=1); f.use_inflow = False; f.keyframe_insert('use_inflow', frame=kw['off'])
        return e
    if o.kind == 'puff':
        d.alpha = 0.03; d.beta = 0.10; d.vorticity = 0.55; d.use_dissolve_smoke = True; d.dissolve_speed = 120; d.use_dissolve_smoke_log = True
        rs = np.random.default_rng(4)
        for i in range(9):  # muchos chorros pequenos hacia fuera: volutas en vez de una patata
            a = i * 2.399963 + rs.uniform(-.3, .3); zz = 1 - 2 * (i + .5) / 9; rr = math.sqrt(1 - zz * zz); u = np.array([rr * math.cos(a), rr * math.sin(a) * .8, zz])
            p = u * rs.uniform(.18, .4); sp = rs.uniform(3.0, 6.0)
            emitter((p[0], p[1], 2.0 + p[2]), rs.uniform(.14, .26), density=1.0, temp=rs.uniform(.1, .7), vn=1.0, vr=2.0, v=tuple(u * sp), off=int(rs.integers(5, 10)))
    elif o.kind == 'explosion':
        d.alpha = 0.4; d.beta = 1.6; d.vorticity = 0.3; d.burning_rate = 0.75; d.flame_smoke = 1.2; d.flame_vorticity = 0.6; d.flame_ignition = 1.5; d.flame_max_temp = 3.0
        d.use_dissolve_smoke = True; d.dissolve_speed = 170; d.use_dissolve_smoke_log = True
        emitter((0, 0, 0.75), 0.46, type='BOTH', density=0.6, temp=2.0, fuel=1.6, vn=5.5, vr=2.5, v=(0, 0, 2.4), off=6)
        emitter((0.5, 0.2, 0.55), 0.26, type='BOTH', density=0.6, temp=2.0, fuel=1.5, vn=4, vr=2.5, v=(3.2, 0.5, 2.5), off=5)
        emitter((-0.5, -0.2, 0.55), 0.26, type='BOTH', density=0.6, temp=2.0, fuel=1.5, vn=4, vr=2.5, v=(-2.8, -0.5, 3.2), off=6)
        emitter((0.1, 0.4, 0.95), 0.22, type='BOTH', density=0.6, temp=2.0, fuel=1.5, vn=4, vr=2.5, v=(0.4, 1.6, 4.0), off=7)
    else:
        d.alpha = 0.6; d.beta = 3.2; d.vorticity = 0.35; d.burning_rate = 0.42; d.flame_smoke = 0.35; d.flame_vorticity = 0.9; d.flame_max_temp = 3.0; d.flame_ignition = 1.4
        d.use_dissolve_smoke = True; d.dissolve_speed = 35; d.use_dissolve_smoke_log = True
        for x, y, r, v in ((0, 0, .26, 1.6), (.34, .06, .17, 1.2), (-.33, -.05, .18, 1.3), (.12, .3, .14, 1.0), (-.14, -.28, .14, 1.0)): emitter((x, y, .28), r, type='FIRE', fuel=1.1, temp=1.6, vn=0.5, vr=2.2, v=(0, 0, v))
    return dom


if o.stage == 'bake':
    dom = build(); bpy.context.view_layer.objects.active = dom; dom.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(W, 'sim.blend'))
    import time; t = time.time(); r = bpy.ops.fluid.bake_all(); print('BAKE', r, time.time() - t)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(W, 'sim.blend'))

if o.stage == 'render':
    bpy.ops.wm.open_mainfile(filepath=os.path.join(W, 'sim.blend')); sc = bpy.context.scene; dom = bpy.data.objects['dom']
    for ob in sc.objects:
        if ob is not dom: ob.hide_render = True
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'GPU'
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for dv in pr.devices: dv.use = dv.type == 'OPTIX'
    cy.samples = o.spp; cy.use_denoising = False; cy.volume_bounces = 5; cy.max_bounces = 6; cy.use_adaptive_sampling = False; cy.pixel_filter_type = 'BLACKMAN_HARRIS'
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = o.px; sc.view_settings.view_transform = 'Raw'
    # material: humo blanco casi puro (el albedo real se aplica en el shader del juego) + llama en su propia capa de emision
    mt = bpy.data.materials.new('vol'); dom.data.materials.clear(); dom.data.materials.append(mt); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); sca = nt.nodes.new('ShaderNodeVolumeScatter'); sca.inputs['Color'].default_value = (0.94, 0.94, 0.94, 1); sca.inputs['Anisotropy'].default_value = 0.25
    absn = nt.nodes.new('ShaderNodeVolumeAbsorption'); absn.inputs['Color'].default_value = (0.0, 0.0, 0.0, 1)
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'density'
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = K['dens']; nt.links.new(mu.outputs[0], sca.inputs['Density'])
    # erosion con ruido fractal: rompe la masa en volutas finas (mas cuanto mas vieja)
    tc = nt.nodes.new('ShaderNodeTexCoord'); ns = nt.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = {'puff': 2.6, 'explosion': 2.4, 'flame': 4.0}[o.kind]; ns.inputs['Detail'].default_value = 7; ns.inputs['Roughness'].default_value = 0.62; ns.inputs['Distortion'].default_value = 0.6
    mp = nt.nodes.new('ShaderNodeMapping'); nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], ns.inputs['Vector'])
    er = nt.nodes.new('ShaderNodeMapRange'); er.interpolation_type = 'SMOOTHSTEP'; nt.links.new(ns.outputs[0], er.inputs[0]); er.inputs[3].default_value = 0.04; er.inputs[4].default_value = 1.0
    m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; pd = nt.nodes.new('ShaderNodeMath'); pd.operation = 'POWER'; pd.inputs[1].default_value = 1.35; nt.links.new(at.outputs['Fac'], pd.inputs[0])
    nt.links.new(pd.outputs[0], m2.inputs[0]); nt.links.new(er.outputs[0], m2.inputs[1]); nt.links.new(m2.outputs[0], mu.inputs[0])
    last = sca.outputs[0]
    if o.kind != 'puff':
        # emision: el fuego se ve por las grietas del humo y se va encerrando en ellas al enfriarse (umbral animado)
        def math_(op, x, y):
            m = nt.nodes.new('ShaderNodeMath'); m.operation = op
            for k, v in enumerate((x, y)):
                if hasattr(v, 'links'): nt.links.new(v, m.inputs[k])
                else: m.inputs[k].default_value = v
            return m.outputs[0]
        fl = nt.nodes.new('ShaderNodeAttribute'); fl.attribute_name = 'flame'
        n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 2.8; n2.inputs['Detail'].default_value = 8; n2.inputs['Roughness'].default_value = 0.6; n2.inputs['Distortion'].default_value = 1.1; nt.links.new(mp.outputs[0], n2.inputs['Vector'])
        fm = nt.nodes.new('ShaderNodeMapRange'); fm.interpolation_type = 'SMOOTHSTEP'; nt.links.new(n2.outputs[0], fm.inputs[0]); cool = nt.nodes.new('ShaderNodeValue')
        if o.kind == 'explosion': heat = math_('ADD', math_('MULTIPLY', fl.outputs['Fac'], 0.25), math_('MULTIPLY', math_('MULTIPLY', math_('POWER', fm.outputs[0], 2.0), math_('POWER', at.outputs['Fac'], 0.8)), cool.outputs[0]))
        else: heat = math_('MULTIPLY', math_('POWER', fl.outputs['Fac'], 1.8), math_('ADD', 0.10, math_('MULTIPLY', math_('POWER', fm.outputs[0], 2.0), 1.1)))
        em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(math_('MULTIPLY', heat, 6.0), em.inputs['Strength'])
        ad = nt.nodes.new('ShaderNodeAddShader'); nt.links.new(last, ad.inputs[0]); nt.links.new(em.outputs[0], ad.inputs[1]); last = ad.outputs[0]
    nt.links.new(last, out.inputs['Volume'])
    vl = sc.view_layers[0]; vl.use_pass_emit = True
    dirs = {'R': (1, 0, 0), 'L': (-1, 0, 0), 'T': (0, 0, 1), 'B': (0, 0, -1), 'K': (0, 1, 0), 'F': (0, -1, 0)}
    from mathutils import Vector
    for n in NAMES:
        g = vl.lightgroups.add(); g.name = n
        li = bpy.data.lights.new(n, 'SUN'); li.energy = math.pi; li.angle = 0.5; ob = bpy.data.objects.new(n, li); sc.collection.objects.link(ob)
        ob.rotation_euler = Vector(dirs[n]).to_track_quat('Z', 'Y').to_euler(); ob.lightgroup = n
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = K['view']; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
    co.location = (0, -10, K['cz']); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co
    ims = sc.render.image_settings
    try: ims.media_type = 'MULTI_LAYER_IMAGE'
    except Exception as e: print(e)
    ims.file_format = 'OPEN_EXR_MULTILAYER'; ims.color_depth = '16'
    for i in range(*map(int, o.frames.split(':'))):
        f = K['first'] + i * K['step'] + (max(0, i - 20) if o.kind == 'explosion' else 0); age = i / (K['n'] - 1); er.inputs[1].default_value = {'puff': 0.22, 'explosion': 0.12, 'flame': 0.2}[o.kind] + 0.26 * age; er.inputs[2].default_value = er.inputs[1].default_value + 0.3
        if o.kind == 'flame': fm.inputs[1].default_value = 0.36; fm.inputs[2].default_value = 0.66; mp.inputs['Location'].default_value = (0, 0, -3.2 * age)
        if o.kind == 'explosion': fm.inputs[1].default_value = 0.12 + 0.62 * min(1, age / 0.62); fm.inputs[2].default_value = fm.inputs[1].default_value + 0.26; cool.outputs[0].default_value = 1.6 * math.exp(-age * 2.2)
        if o.kind != 'flame': mp.inputs['Location'].default_value = (0.1 * age, 0.05 * age, -(0.35 if o.kind == 'puff' else 1.3) * age)
        sc.frame_set(int(f)); sc.render.filepath = os.path.join(W, f'f{i:02d}.exr'); bpy.ops.render.render(write_still=True)

if o.stage == 'atlas':  # EXR -> webp opacos: _a = luz R,L,T  _b = luz B,K,F  _c = alfa, emision (raiz)
    import OpenImageIO as oiio

    def load(f):
        out = {}; i = oiio.ImageInput.open(f); s = 0
        while i.seek_subimage(s, 0):
            sp = i.spec(); d = np.asarray(i.read_image(s, 0, 0, sp.nchannels, oiio.FLOAT)).reshape(sp.height, sp.width, -1)
            for k, c in enumerate(sp.channelnames): out[c.split('.', 1)[1]] = d[..., k]
            s += 1
        return out

    def down(a): h, w = a.shape; return a.reshape(h // 2, 2, w // 2, 2).mean((1, 3))

    def blur(a, s):
        n = int(s * 3) + 1; k = np.exp(-0.5 * (np.arange(-n, n + 1) / s) ** 2); k /= k.sum(); a = np.pad(a, n, mode='edge')
        a = np.apply_along_axis(lambda m: np.convolve(m, k, 'valid'), 0, a); return np.apply_along_axis(lambda m: np.convolve(m, k, 'valid'), 1, a)

    def save(name, im, q):
        im = np.ascontiguousarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)); p = os.path.join(o.out, name); w = oiio.ImageOutput.create(p); sp = oiio.ImageSpec(im.shape[1], im.shape[0], 3, 'uint8')
        sp.attribute('Compression', f'webp:{q}'); w.open(p, sp); w.write_image(im); w.close(); print('ATLAS', name, im.shape, os.path.getsize(p) // 1024, 'KB')
    N, cols = K['n'], {'puff': 6, 'explosion': 8, 'flame': 8}[o.kind]; A, B, C, emx = [], [], [], 0; P = o.px // 2
    e = np.minimum(np.arange(P), np.arange(P)[::-1]); edge = np.clip(np.minimum(e[:, None], e[None]) / 14.0, 0, 1); edge = edge * edge * (3 - 2 * edge)
    for i in range(N + (8 if o.kind == 'flame' else 0)):
        d = load(os.path.join(W, f'f{i:02d}.exr')); al = down(d['Combined.A']); LS = 2.6 if o.kind == "puff" else 1.3; ab = blur(al, LS) + 1e-3
        L = [blur(down(d[f"Combined_{n}.G"]), LS) / ab for n in NAMES]; em = blur(down(d['Emission.G']), .7) * edge; emx = max(emx, float(np.quantile(em, .9995)))
        A.append(np.stack(L[:3], -1)); B.append(np.stack(L[3:], -1)); C.append(np.stack([blur(al, .55) * edge, em, 0 * al], -1))
    if o.kind == 'flame':
        for i in range(8): C[i] = C[i + 32] * (1 - i / 8) + C[i] * i / 8
        C = C[:32]
    mx = 1.0 if o.kind == 'flame' else float(np.quantile(np.stack(A + B)[np.stack(C + C if o.kind != 'flame' else (C + C[:8]) * 2)[..., 0] > .1], .999)); print('luz max', mx, 'emision max', emx, 'n', N)
    for c in C: c[..., 1] = np.sqrt(np.clip(c[..., 1] / max(emx, 1e-6), 0, 1))
    if o.kind == 'flame':  # erosion creciente con la altura: la columna acaba en lenguas y no en un corte recto
        h = np.linspace(1, 0, P)[:, None]; w = np.abs(np.linspace(-1, 1, P))[None] / .42; er_ = .66 * h ** 1.25 + .30 * w ** 2 * (.35 + h) + .5 * np.clip((h - .8) / .2, 0, 1)
        for c in C: c[..., 1] = np.clip((c[..., 1] - er_) * 1.55, 0, 1) ** .8 * np.clip(h / .10, 0, 1)
    g = lambda c: np.concatenate([np.concatenate(c[i:i + cols], 1) for i in range(0, N, cols)], 0)
    if o.kind == 'flame': save('llama.webp', g([np.stack([c[..., 1], c[..., 0], c[..., 0] * 0], -1) for c in C]), 88)
    else:
        nm = {'puff': 'humo', 'explosion': 'explosion'}[o.kind]; save(nm + '_a.webp', g(A) / mx, 84); save(nm + '_b.webp', g(B) / mx, 84); save(nm + '_c.webp', g(C), 90)
