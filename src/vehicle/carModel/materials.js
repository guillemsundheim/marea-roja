// Materiales de los coches. Tres programas para todo: pintura (atlas + capas), "trim" (PBR por vertice) y luces.
// Datos por vertice (carlib.py): aCol = albedo^(1/2) + AO, aPbr = rugosidad, metal, desgaste, tipo; aDamage 0..1.
import * as THREE from 'three';
import { DEF } from '../../core/track.js';
import { makeNoise, makeTire } from './noise.js';

let shared;
const S = () => (shared ??= { noise: { value: makeNoise() }, tire: makeTire(), glass: null });

const VERT_PARS = /* glsl */`
attribute vec4 aCol; attribute vec4 aPbr; attribute float aDamage;
varying vec4 vCol; varying vec4 vPbr; varying float vDmg; varying vec3 vRest; varying vec2 vAt;
`;
const VERT_MAIN = /* glsl */`
vCol = vec4(aCol.rgb * aCol.rgb, aCol.a); vPbr = aPbr; vDmg = aDamage; vRest = position; vAt = uv;
`;
const FRAG_PARS = /* glsl */`
varying vec4 vCol; varying vec4 vPbr; varying float vDmg; varying vec3 vRest; varying vec2 vAt;
uniform sampler2D uNoise; uniform float uDirt, uScorch, uRust;
float gCC, gCCR, gAO; vec3 gWob;
#define DUST ${DEF.neu ? 'vec3(.78,.82,.88)' : 'vec3(.42,.30,.185)'}
#define MUD ${DEF.neu ? 'vec3(.34,.34,.345)' : 'vec3(.105,.070,.042)'}
#define RUST_A vec3(.21,.075,.026)
#define RUST_B vec3(.075,.028,.014)
`;
// oclusion por vertice con el mismo criterio que aomap_fragment, mas un toque en la luz directa
const AO = (cc) => /* glsl */`
{ float ao = gAO; reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(ao, material.diffuseContribution); reflectedLight.directDiffuse *= mix(1., ao, ${cc ? ".55" : ".30"}); reflectedLight.directSpecular *= smoothstep(.0, .35, ao);
  float nv = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectSpecular *= computeMultiBounceOcclusion(computeSpecularOcclusion(nv, ao, material.roughness), material.specularColorBlended);
  ${cc ? 'clearcoatSpecularIndirect *= computeSpecularOcclusion(nv, ao, .25);' : ''} }
`;

function hook(mat, key, uniforms, { pars = '', color, normal = '', light = '', reflect = '', emissive = '', opaque = '', cc = false }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS + pars)
      .replace('#include <map_fragment>', '')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + color)
      .replace('#include <clearcoat_normal_fragment_begin>', normal + '\n#include <clearcoat_normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emissive)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + light)
      .replace('#include <lights_fragment_end>', reflect + '\n#include <lights_fragment_end>')
      .replace('#include <aomap_fragment>', AO(cc))
      .replace('#include <opaque_fragment>', opaque + '\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'car-' + key;
  return mat;
}

/** Uniformes propios de cada coche. */
export function carUniforms(def, livery) {
  const s = livery.spec, col = (c) => ({ value: new THREE.Color(c) });
  return {
    uNoise: S().noise, uDirt: { value: 0.25 }, uScorch: { value: 0 }, uRust: { value: s.rust ?? 0.5 }, uLivery: { value: livery.texture }, uC1: col(def.color), uC2: col(def.color2),
    uX3: col(s.x3 ?? '#c01818'), uX4: col(s.x4 ?? '#e8b020'), uX5: col(s.x5 ?? '#1890a0'), uMetal: { value: s.metal ?? 0.3 }, uPearl: col(s.pearl ?? '#000'), uChip: { value: s.chip ?? 0.5 },
    uHead: { value: 0 }, uBrake: { value: 0 }, uTime: { value: 0 },
  };
}

export function paintMaterial(u) {
  const m = new THREE.MeshPhysicalMaterial({ name: 'car_paint', color: '#fff', roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1 });
  return hook(m, 'paint', u, {
    cc: true,
    pars: 'uniform sampler2D uLivery; uniform vec3 uC1, uC2, uX3, uX4, uX5, uPearl; uniform float uMetal, uChip;',
    color: /* glsl */`
    vec2 mt = vAt * 5.9; vec4 nA = texture2D(uNoise, mt * .62), nB = texture2D(uNoise, mt * 2.6 + .37), nC = texture2D(uNoise, mt * 7.3);
    // tintas de la decoracion
    vec3 k = texture2D(uLivery, vAt).rgb; float iw = min(k.r, min(k.g, k.b)); k -= iw; float i3 = min(k.r, k.b), i4 = min(k.r, k.g), i5 = min(k.g, k.b); float a2 = max(0., k.r - i3 - i4), ad = max(0., k.g - i4 - i5) + iw, al = max(0., k.b - i3 - i5);
    i3 += iw; float hy = vPbr.w * 2.5; float a1 = max(0., 1. - a2 - ad - al - i3 - i4 - i5);
    vec3 base = uC1 * a1 + uC2 * a2 + vec3(.012) * ad + vec3(.78,.76,.71) * al + uX3 * i3 + uX4 * i4 + uX5 * i5;
    base *= vCol.rgb; float flake = uMetal * (a1 + .35 * a2 + .5 * i5); float NVp = saturate(dot(normalize(vNormal), normalize(vViewPosition)));
    base = mix(base * .55, base, .45 + .55 * NVp) * mix(.42, .82, smoothstep(.12, .95, hy)); // color base profundo: al sol no se quema y deja sitio al barniz
     base += uPearl * pow(1. - NVp, 2.5) * a1;           // giro de color hacia el canto
    base *= .93 + .14 * nA.r;
    float met = flake, ro = mix(.45, .36, flake); gCC = 1.; gCCR = .035 + .10 * nA.g * nA.r;
    // aranazos finos del uso y zonas mates por la sal
    float dm = vDmg, scr = max(nB.b * smoothstep(.55, .8, nA.r), nC.b * smoothstep(.6, .9, nB.r) * .6);
    float hurt = smoothstep(.03, .55, dm + (nB.r - .5) * .35 * step(.02, dm));
    scr = max(scr, max(nB.b, nC.b) * smoothstep(.02, .30, dm)); gCC *= 1. - .8 * scr; ro = mix(ro, .6, scr * .5); base = mix(base, base * .6 + .12, scr * .45);
    // desconchones: imprimacion -> chapa -> oxido
    float low = smoothstep(.62, .20, hy); float edge = vPbr.z * (.55 + .45 * uChip) + low * .16 * uChip;
    float chip = edge * .95 + (nA.r - .5) * .75 + (nB.r - .5) * .55 + (nC.g - .5) * .22 + dm * .95 - .78;
    float primer = smoothstep(-.035, .0, chip), bare = smoothstep(.02, .055, chip), rst = smoothstep(.10, .30, chip * .8 + (nA.r - .5) * .6 + uRust * .28 - .10) * bare * uRust;
    float halo = smoothstep(-.16, .02, chip) * (1. - primer) * uRust;
    vec3 rustC = mix(RUST_B, RUST_A, nC.r) * (.7 + .8 * nB.g);
    base = mix(base, base * vec3(.62,.42,.30), halo * .55); base = mix(base, vec3(.20,.185,.17), primer); base = mix(base, vec3(.40,.39,.37) * (.7 + .5 * nC.g), bare); base = mix(base, rustC, rst);
    met = mix(met, 0., primer); met = mix(met, .95, bare); met = mix(met, .05, rst); ro = mix(ro, .7, primer); ro = mix(ro, .33 + .25 * nC.r, bare); ro = mix(ro, .92, rst); gCC *= 1. - primer; gCCR += .25 * halo;
    // chorretones de oxido
    float run = texture2D(uNoise, vec2(mt.x * 3.1, mt.y * .22)).r; base = mix(base, base * vec3(.60,.40,.28), smoothstep(.60, .85, run) * uRust * .35 * smoothstep(1.1, .4, hy) * (1. - bare));
    // chapa golpeada
    float crease = smoothstep(.25, .9, dm) * smoothstep(.35, .65, nB.r); base = mix(base, base * .35, crease * .7); gCC *= 1. - hurt * .55;
    // arena y salpicaduras
    vec3 Nw = inverseTransformDirection(normalize(vNormal), viewMatrix);
    float dust = uDirt * (.06 + .80 * smoothstep(.95, .15, hy) +   .20 * smoothstep(.55, .95, Nw.y)) * (.55 + .9 * nA.r) * (.8 + .4 * nB.g) * (1. + .6 * (1. - vCol.a));
    dust = saturate(dust * 1.05 - .05); float spl = smoothstep(.35, .7, nB.a) * smoothstep(.72, .22, hy + (nA.r - .5) * .25) * smoothstep(.05, .5, uDirt);
    base = mix(base, DUST, dust * .78); base = mix(base, MUD, spl * .85); ro = mix(ro, .92, max(dust, spl)); met *= 1. - max(dust * .8, spl); gCC *= 1. - max(dust * .92, spl); gCCR += dust * .4;
    // hollin
    float soot = saturate(uScorch * 1.5 * (.45 + .9 * nA.r) + smoothstep(.72, 1., dm) * .55 * nA.r); base = mix(base, vec3(.012,.011,.010), soot); ro = mix(ro, .9, soot); gCC *= 1. - soot; met *= 1. - soot;
    diffuseColor.rgb = base; roughnessFactor = ro; metalnessFactor = met; gAO = vCol.a;
    gWob = (vec3(nA.r, nB.r, nA.g) - .5) * (.018 + hurt * .16) + (vec3(nC.r, nC.g, nB.g) - .5) * (max(bare, dust * .5) * .12 + spl * .3);
    `,
    normal: /* glsl */`
    normal = normalize(normal + gWob); nonPerturbedNormal = normal;
    { vec3 fl = vec3(texture2D(uNoise, mt * 5.3).g, texture2D(uNoise, mt.yx * 6.1 + .3).g, texture2D(uNoise, mt * 4.7 + .6).g) - .5; normal = normalize(normal + fl * .34 * metalnessFactor * step(.01, gCC)); }
    `,
    light: /* glsl */`material.clearcoat *= gCC; material.clearcoatRoughness = min(1., material.clearcoatRoughness + gCCR - .035); material.clearcoatF0 = vec3(.10);`,
    // el barniz refleja un horizonte marcado: calzada oscura abajo, franja encendida a ras y cielo arriba. Es lo que dibuja la chapa a pleno sol
    reflect: /* glsl */`
    { vec3 Rw = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix); float hz = smoothstep(-.05, .03, Rw.y);
      clearcoatRadiance *= mix(.30, 1.15 + .9 * exp(-max(Rw.y, 0.) * 7.), hz); }`,
  });
}

export function trimMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ name: 'car_trim', color: '#fff', roughness: 1, metalness: 1 });
  return hook(m, 'trim', u, {
    color: /* glsl */`
    vec3 an = abs(normalize(cross(dFdx(vRest), dFdy(vRest)))); vec2 q = an.x > max(an.y, an.z) ? vRest.zy : an.y > an.z ? vRest.xz : vRest.xy;
    vec4 nA = texture2D(uNoise, q * .9), nB = texture2D(uNoise, q * 4.3 + .3);
    vec3 base = vCol.rgb * (.82 + .36 * nA.r); float ro = vPbr.x, met = vPbr.y; float raw = met * smoothstep(.25, .5, ro);   // raw: acero sin cromar
    ro = clamp(ro * (.75 + .5 * nA.r) + nB.b * .10 * met + (1. - met) * .06 * nB.g, .05, 1.);
    float w = vPbr.z; float worn = smoothstep(.62, .80, w * .70 + nA.r * .35 + nB.g * .22);
    base = mix(base, mix(base * 1.6 + .02, vec3(.62,.61,.59), met), worn * mix(.55, .85, raw)); ro = mix(ro, .30, worn * raw);
    float rst = smoothstep(.50, .78, nA.r * .75 + nB.r * .40 - w * .16 + (1. - vCol.a) * .18 + uRust * .16) * raw * (1. - worn) * uRust * 1.5;
    float pit = smoothstep(.66, .86, nB.r * .6 + nA.r * .5) * met * (1. - raw) * uRust * .55; rst = saturate(max(rst, pit));
    base = mix(base, mix(RUST_B, RUST_A, nB.r) * (.8 + .7 * nB.g), rst); met = mix(met, .12, rst); ro = mix(ro, .9, rst);
    vec3 Nw = inverseTransformDirection(normalize(vNormal), viewMatrix);
    float dust = saturate(uDirt * (.35 + .5 * smoothstep(.3, .9, Nw.y)) * (.4 + 1.1 * nA.r) * (1. + .8 * (1. - vCol.a)) + vDmg * .2);
    base = mix(base, DUST * .85, dust * .72); ro = mix(ro, .92, dust * .85); met *= 1. - dust * .7;
    float soot = saturate(uScorch * 1.5 * (.4 + nA.r) + smoothstep(.6, 1., vDmg) * .4); base = mix(base, vec3(.012), soot); ro = mix(ro, .92, soot); met *= 1. - soot;
    diffuseColor.rgb = base; roughnessFactor = ro; metalnessFactor = met; gAO = vCol.a;
    gWob = (vec3(nA.r, nB.r, nB.g) - .5) * (.03 + .10 * raw + .22 * rst);`,
    normal: 'normal = normalize(normal + gWob); nonPerturbedNormal = normal;',
  });
}

export function lightMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ name: 'car_light', color: '#fff', roughness: 0.08, metalness: 0 });
  return hook(m, 'light', u, {
    pars: 'uniform float uHead, uBrake;',
    color: /* glsl */`
    float ty = vPbr.w; bool head = ty < .2 || ty > .9; vec2 pc = vec2(cos(vAt.x * 6.2832), sin(vAt.x * 6.2832)) * (1. - vAt.y);
    float fl = head ? sin(pc.x * 46.) : sin(vRest.x * 420.) * sin(vRest.y * 420.); vec3 base = vCol.rgb; float r2 = dot(pc, pc);
    if (head) base = mix(mix(vec3(.85,.83,.78), vec3(.055,.06,.065), smoothstep(.02, .10, r2)), vec3(.62,.63,.64), smoothstep(.10, .55, r2) * smoothstep(1.02, .80, r2)) * (.85 + .15 * fl); else base *= .30 + .22 * fl;
    diffuseColor.rgb = mix(base, DUST, uDirt * .22); diffuseColor.rgb *= 1. - .9 * uScorch; roughnessFactor = .10 + .4 * uDirt; metalnessFactor = head ? .85 : 0.; gAO = vCol.a; gWob = vec3(fl * (head ? .16 : .07), 0., 0.);`,
    normal: 'normal = normalize(normal + gWob); nonPerturbedNormal = normal;',
    emissive: /* glsl */`
    { float ok = 1. - smoothstep(.35, .5, vDmg); if (head) totalEmissiveRadiance = vec3(1.,.90,.70) * uHead * (1.2 + 9. * exp(-r2 * 5.)) * ok; else if (ty < .5) totalEmissiveRadiance = vCol.rgb * (.30 + .75 * uHead + 4.6 * uBrake) * (.75 + .25 * fl) * ok; else totalEmissiveRadiance = vCol.rgb * uHead * 2.6 * ok; }`,
  });
}

/** Cristal barato: mezcla alfa normal, pero el reflejo conserva toda su fuerza. Compartido por todos los coches. */
export function glassMaterial() {
  const s = S(); if (s.glass) return s.glass;
  const m = new THREE.MeshStandardMaterial({ name: 'car_glass', color: '#fff', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false });
  m.userData.noShadow = true;
  return s.glass = hook(m, 'glass', { uNoise: s.noise, uDirt: { value: 0.3 }, uScorch: { value: 0 }, uRust: { value: 0 } }, {
    color: /* glsl */`
    vec2 q = abs(vNormal.x) > .8 ? vRest.zy : vRest.xy; vec4 nA = texture2D(uNoise, q * .8), nB = texture2D(uNoise, q * 3.1);
    float gr = saturate(uDirt * (.25 + 1.2 * smoothstep(.45, .8, nA.r)) + .25 * nB.a * uDirt); float crack = saturate(max(nA.b, nB.b * .8) * smoothstep(.05, .4, vDmg) * 1.6 + smoothstep(.5, 1., vDmg) * .4);
    diffuseColor.rgb = mix(vec3(.010,.016,.016), DUST, gr * .8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.65,.70,.70), crack); diffuseColor.a = .34 + gr * .30 + crack * .5; roughnessFactor = .03 + gr * .22 + crack * .4; gAO = 1.; gWob = (vec3(nA.r, nB.r, nA.g) - .5) * .02;`,
    normal: 'normal = normalize(normal + gWob); nonPerturbedNormal = normal;',
    opaque: /* glsl */`{ float a = diffuseColor.a; float sp = saturate(max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * 1.1); float A = max(a, 1. - (1. - a) * (1. - sp)); outgoingLight = (totalDiffuse * a + totalSpecular) / max(A, .05); diffuseColor.a = A; }`,
  });
}

export function tireMaterial(u) {
  const t = S().tire;
  const m = new THREE.MeshStandardMaterial({ name: 'car_tire', color: '#fff', roughness: 0.9, metalness: 0, normalMap: t.normalMap, normalScale: new THREE.Vector2(1, 1) });
  return hook(m, 'tire', { ...u, uTire: { value: t.map } }, {
    pars: 'uniform sampler2D uTire;',
    color: /* glsl */`
    vec4 nA = texture2D(uNoise, vAt * vec2(5., 1.7)), nB = texture2D(uNoise, vAt * vec2(19., 6.)); vec3 base = texture2D(uTire, vAt).rgb; float band = smoothstep(.27, .33, vAt.y) * smoothstep(.73, .67, vAt.y);
    float dust = saturate((.06 + uDirt * .62) * (.25 + 1.1 * nA.r) * mix(.62, 1.1, band)); base = mix(base * .55, base, .5 + .5 * nB.r); base = mix(base, DUST * .72, dust * .62);
    diffuseColor.rgb = base; roughnessFactor = mix(.74, .95, dust + band * .3); metalnessFactor = 0.; gAO = vCol.a; gWob = (vec3(nB.r, nB.g, nA.g) - .5) * .06;`,
    normal: 'normal = normalize(normal + gWob);',
  });
}
