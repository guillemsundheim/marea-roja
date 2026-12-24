// Coche provisional de cajas teseladas: misma interfaz que createCarModel. Solo se ve si el modelo real falla.
export function createBoxModel(ctx, def) {
  const T = ctx.THREE, root = new T.Group(), { length: L, width: W, height: H } = def, parts = {}, deformables = [], glass = [];
  const paint = new T.MeshStandardMaterial({ color: def.color, metalness: 0.4, roughness: 0.35 });
  const trim = new T.MeshStandardMaterial({ color: def.color2, metalness: 0.5, roughness: 0.4 });
  const dark = new T.MeshStandardMaterial({ color: '#15161a', roughness: 0.9 });
  const glassM = new T.MeshStandardMaterial({ color: '#0c1418', roughness: 0.08, metalness: 0.6 });
  const red = new T.MeshStandardMaterial({ color: '#400', emissive: '#ff1a08', emissiveIntensity: 0.15 });
  const deck = H * 0.6, y0 = 0.24;
  const box = (name, w, h, l, x, y, z, mat, seg = 0.14, dst = parts) => {
    const g = new T.BoxGeometry(w, h, l, Math.max(1, Math.round(w / seg)), Math.max(1, Math.round(h / seg)), Math.max(1, Math.round(l / seg)));
    const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.name = name; root.add(m);
    if (dst === glass) glass.push(m); else { dst[name] = m; deformables.push(m); }
    return m;
  };
  box('body', W * 0.96, deck - y0 - 0.06, L * 0.94, 0, (deck + y0) / 2 - 0.03, 0, paint);
  box('hood', W * 0.8, 0.07, L * 0.3, 0, deck, L * 0.29, trim);
  box('trunk', W * 0.8, 0.07, L * 0.17, 0, deck, -L * 0.38, trim);
  box('door_L', 0.06, deck - y0 - 0.12, L * 0.24, W * 0.49, (deck + y0) / 2, 0, paint);
  box('door_R', 0.06, deck - y0 - 0.12, L * 0.24, -W * 0.49, (deck + y0) / 2, 0, paint);
  box('bumper_F', W * 0.98, 0.2, 0.16, 0, y0 + 0.16, L * 0.485, trim);
  box('bumper_R', W * 0.98, 0.2, 0.16, 0, y0 + 0.16, -L * 0.485, trim);
  box('cabin', W * 0.7, H - deck, L * 0.36, 0, (H + deck) / 2, -L * 0.07, paint);
  box('glass_F', W * 0.64, (H - deck) * 0.7, 0.04, 0, (H + deck) / 2, L * 0.115, glassM, 9, glass);
  box('glass_R', W * 0.64, (H - deck) * 0.7, 0.04, 0, (H + deck) / 2, -L * 0.255, glassM, 9, glass);
  box('glass_L', 0.04, (H - deck) * 0.7, L * 0.3, W * 0.355, (H + deck) / 2, -L * 0.07, glassM, 9, glass);
  box('glass_Ri', 0.04, (H - deck) * 0.7, L * 0.3, -W * 0.355, (H + deck) / 2, -L * 0.07, glassM, 9, glass);
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(0.3, 0.12, 0.05), red); m.position.set(s * W * 0.36, deck - 0.12, -L * 0.475); root.add(m); }
  const wheels = [0, 1, 2, 3].map((i) => {
    const f = i < 2, r = f ? def.radiusF : def.radiusR, w = f ? def.widthF : def.widthR, o = new T.Group();
    const g = new T.CylinderGeometry(r, r, w, 28); g.rotateZ(Math.PI / 2);
    const t = new T.Mesh(g, dark); t.castShadow = true;
    const hub = new T.Mesh(new T.BoxGeometry(w * 1.04, r * 1.2, r * 0.2), trim), hub2 = hub.clone(); hub2.rotation.x = Math.PI / 2; o.add(t, hub, hub2);
    o.position.set((i % 2 ? -1 : 1) * def.track / 2, r, def.axleOffset + (f ? 0.5 : -0.5) * def.wheelbase); root.add(o); return o;
  });
  const at = (x, y, z, ry = 0) => { const o = new T.Object3D(); o.position.set(x, y, z); o.rotation.y = ry; root.add(o); return o; };
  const c0 = new T.Color();
  return {
    root, parts, wheels, glass, deformables, isBox: true,
    exhausts: [at(W * 0.3, y0, -L / 2, Math.PI), at(-W * 0.3, y0, -L / 2, Math.PI)], engine: at(0, deck + 0.05, L * 0.3),
    headlights: [at(W * 0.35, deck - 0.15, L / 2), at(-W * 0.35, deck - 0.15, L / 2)],
    setBrake(v) { red.emissiveIntensity = 0.15 + v * 4; }, setHeadlights() {}, setDirt() {},
    setScorch(v) { paint.color.set(def.color).lerp(c0.set('#0d0b0a'), v); trim.color.set(def.color2).lerp(c0, v); paint.roughness = 0.35 + 0.6 * v; },
    setPaint(a, b) { paint.color.set(a); if (b) trim.color.set(b); },
  };
}
