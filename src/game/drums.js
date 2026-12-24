// Modelo de los bidones: barril metálico con serigrafía gastada, instanciado, más halo y haz de luz. También la onda expansiva.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/noise.js';
import { TYPES } from './powerupTypes.js';
import { drawIcon } from '../ui/icons.js';
import { t as tr } from '../core/i18n.js';
import { MOVIL } from '../core/device.js';

const COLS = 4, ROWS = 3, CW = 512, CH = 384, R = 0.43, H = 1.16;

/** La mitad de lado, promediando de cuatro en cuatro. */
function half(d, w, h) {
  const W = w >> 1, H2 = h >> 1, o = new Uint8ClampedArray(W * H2 * 4);
  for (let y = 0, k = 0; y < H2; y++) for (let x = 0; x < W; x++) for (let c = 0, i = (y * 2 * w + x * 2) * 4; c < 4; c++, k++, i++) o[k] = (d[i] + d[i + 4] + d[i + w * 4] + d[i + w * 4 + 4]) / 4;
  return [o, W, H2];
}
/** Atlas de serigrafías. RGB = pintura, A = cuánta pintura queda (0 = chapa vista). */
function atlas(THREE) {
  const cv = document.createElement('canvas'); cv.width = COLS * CW; cv.height = ROWS * CH; const g = cv.getContext('2d'), r = rng(91);
  TYPES.forEach((t, i) => {
    const x0 = (i % COLS) * CW, y0 = Math.floor(i / COLS) * CH, light = ['lunar', 'frenos', 'tiempo'].includes(t.id), ink = light ? '#3a1210' : '#f6e7c8';
    g.save(); g.beginPath(); g.rect(x0, y0, CW, CH); g.clip(); g.translate(x0, y0);
    g.fillStyle = t.color; g.fillRect(0, 0, CW, CH);
    // franja cortada a cúter arriba y abajo, como las latas de aceite de los setenta
    g.fillStyle = ink; g.beginPath(); g.moveTo(0, 30); g.lineTo(CW, 30); g.lineTo(CW, 52); for (let k = 16; k >= 0; k--) g.lineTo((k * CW) / 16, k % 2 ? 72 : 50); g.fill();
    g.beginPath(); g.moveTo(0, CH - 30); g.lineTo(CW, CH - 30); g.lineTo(CW, CH - 50); for (let k = 16; k >= 0; k--) g.lineTo((k * CW) / 16, k % 2 ? CH - 70 : CH - 50); g.fill();
    g.globalAlpha = 0.28; drawIcon(g, t.id, CW / 2 + 7, CH / 2 + 8, 206, '#1c0d0c'); g.globalAlpha = 1; drawIcon(g, t.id, CW / 2, CH / 2, 206, ink);
    g.font = '34px Marea, Impact, sans-serif'; g.textAlign = 'center'; g.fillStyle = ink;
    for (const [tx, a] of [[46, -Math.PI / 2], [CW - 46, Math.PI / 2]]) { g.save(); g.translate(tx, CH / 2); g.rotate(a); g.fillText(tr(`bidon.${t.id}.nombre`), 0, 12, 200); g.restore(); }
    g.restore();
  });
  const im = g.getImageData(0, 0, cv.width, cv.height), d = im.data, n = cv.width * cv.height, wear = new Float32Array(n).fill(1);
  const scratch = (x, y, l, a, w, k) => { for (let s = 0; s < l; s++) { const px = (x + Math.cos(a) * s) | 0, py = (y + Math.sin(a) * s) | 0; for (let q = 0; q < w; q++) { const o = (py + q) * cv.width + px; if (px >= 0 && py >= 0 && px < cv.width && py + q < cv.height) wear[o] = Math.min(wear[o], k); } } };
  for (let i = 0; i < 900; i++) scratch(r() * cv.width, r() * cv.height, 8 + r() * 60, (r() - 0.5) * 0.9 + (r() < 0.3 ? 1.5 : 0), 1 + (r() < 0.15), r() * 0.6);
  for (let i = 0; i < 2600; i++) { const x = r() * cv.width, row = (r() * ROWS) | 0, edge = r() < 0.6 ? (r() < 0.5 ? r() * r() * 34 : CH - r() * r() * 34) : [CH * 0.33, CH * 0.66][(r() * 2) | 0] + (r() - 0.5) * 14, y = row * CH + edge, s = 1 + r() * r() * 9; for (let a = -s; a <= s; a++) for (let b = -s; b <= s; b++) if (a * a + b * b < s * s * (0.5 + r() * 0.6)) { const px = (x + a) | 0, py = (y + b) | 0; if (px >= 0 && py >= 0 && px < cv.width && py < cv.height) wear[py * cv.width + px] = 0; } }
  for (let i = 0; i < n; i++) { const w = wear[i], o = i * 4, grime = 0.9 + 0.1 * r(); d[o] = d[o] * w * grime + 104 * (1 - w); d[o + 1] = d[o + 1] * w * grime + 88 * (1 - w); d[o + 2] = d[o + 2] * w * grime + 78 * (1 - w); d[o + 3] = 55 + w * 200; }
  const tex = new THREE.DataTexture(...(MOVIL ? half(d, cv.width, cv.height) : [d, cv.width, cv.height])); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8; tex.needsUpdate = true;
  return tex;
}

function drumGeometry(THREE) {
  const p = [[0.0, 0.03], [R - 0.05, 0.03], [R - 0.04, 0.0], [R, 0.0], [R + 0.012, 0.02], [R, 0.045]];
  for (const y of [H / 3, (2 * H) / 3]) p.push([R - 0.004, y - 0.055], [R + 0.022, y - 0.026], [R + 0.03, y], [R + 0.022, y + 0.026], [R - 0.004, y + 0.055]);
  p.push([R, H - 0.045], [R + 0.012, H - 0.02], [R, H], [R - 0.04, H], [R - 0.05, H - 0.03], [0, H - 0.03]);
  const body = new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 30), uv = body.attributes.uv, pos = body.attributes.position;
  for (let i = 0; i < uv.count; i++) { const y = pos.getY(i), rad = Math.hypot(pos.getX(i), pos.getZ(i)); uv.setY(i, rad < R - 0.03 ? 0.035 : 1 - y / H); }
  const bung = (x, z, r) => { const c = new THREE.CylinderGeometry(r, r * 1.1, 0.05, 10); c.translate(x, H - 0.012, z); const u = c.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.1, 0.13); return c; };
  const g = mergeGeometries([body, bung(0.24, 0, 0.06), bung(-0.26, 0.05, 0.035)]); g.translate(0, -H / 2, 0); return g;
}

const NEAR = 280;
export function createDrums(ctx, count) {
  const { THREE, scene } = ctx, group = new THREE.Group(); group.name = 'bidones';
  const geo = drumGeometry(THREE), cell = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2), tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  geo.setAttribute('aCell', cell); geo.setAttribute('aTint', tint);
  const uTime = { value: 0 }, mat = new THREE.MeshStandardMaterial({ map: atlas(THREE), roughness: 0.42, metalness: 0.0, envMapIntensity: 1.1 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uDrumT = uTime;
    s.vertexShader = 'attribute vec2 aCell;attribute vec3 aTint;varying vec2 vCell;varying vec3 vTint;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvCell=aCell;vTint=aTint;');
    s.fragmentShader = 'uniform float uDrumT;varying vec2 vCell;varying vec3 vTint;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec2 dU=vMapUv*vec2(2.,1.);vec2 dG=vec2(${COLS}.,${ROWS}.);vec2 dF=clamp(vec2(fract(dU.x),dU.y),.004,.996);
vec4 drumTex=textureGrad(map,(vCell+dF)/dG,dFdx(dU)/dG,dFdy(dU)/dG);float dPaint=smoothstep(.25,.95,drumTex.a);diffuseColor.rgb*=drumTex.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.5,roughness,dPaint);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(.85,.12,dPaint);')
      .replace('#include <emissivemap_fragment>', 'float dRim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6);totalEmissiveRadiance+=(vTint+.04)*(dRim*(1.5+.6*sin(uDrumT*3.))+.05);');
  };
  mat.customProgramCacheKey = () => 'marea-bidon';
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.castShadow = !MOVIL; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;

  // halo orientado a cámara + haz vertical + charco de luz en el suelo, en una sola malla instanciada (3 planos)
  const quad = (kind) => { const q = new THREE.PlaneGeometry(1, 1); q.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(4).fill(kind), 1)); return q; };
  const glowGeo = mergeGeometries([quad(0), quad(1), quad(2)]); glowGeo.setAttribute('aTint', tint);
  const pop = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); glowGeo.setAttribute('aPos', pop);
  const slope = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2); glowGeo.setAttribute('aSlope', slope); // normal del suelo (x, z)
  const glowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: uTime, uGain: { value: 1.5 } },
    vertexShader: `attribute float aKind;attribute vec3 aTint;attribute vec4 aPos;attribute vec2 aSlope;varying vec2 vU;varying float vK,vF;varying vec3 vT;
void main(){vU=uv*2.-1.;vK=aKind;vT=aTint;vec3 c=aPos.xyz,w;vec2 q=position.xy;
if(aKind<.5){vec4 v=viewMatrix*vec4(c+vec3(0,1.15,0),1.);v.xy+=q*4.2*aPos.w;v.z-=.75;gl_Position=projectionMatrix*v;}
else if(aKind<1.5){vec3 d=cameraPosition-c;vec3 r=normalize(vec3(d.z,0,-d.x));c-=normalize(vec3(d.x,0.,d.z))*.6;w=c+r*q.x*1.5+vec3(0,(q.y+.5)*9.*aPos.w,0);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}
else{vec2 g=-aSlope/sqrt(max(.2,1.-dot(aSlope,aSlope)));w=c+vec3(q.x,dot(q,g),q.y)*4.4*aPos.w+vec3(0,.09,0);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}
float dist=distance(cameraPosition,c);vF=smoothstep(230.,120.,dist)*smoothstep(1.5,5.,dist)*step(.01,aPos.w);}`,
    fragmentShader: `uniform float t,uGain;varying vec2 vU;varying float vK,vF;varying vec3 vT;
void main(){float r=length(vU),a;if(vK<.5)a=pow(max(0.,1.-r),2.2)*.34*smoothstep(-.52,-.12,vU.y);
else if(vK<1.5)a=pow(max(0.,1.-abs(vU.x)),2.2)*pow(.5-.5*vU.y,1.8)*(.26+.05*sin(t*2.6+vU.y*5.));
else{float ring=fract(t*.55);a=pow(max(0.,1.-r),1.6)*.28+smoothstep(.09,.0,abs(r-ring*.95))*(1.-ring)*.55;}
gl_FragColor=vec4((vT*vT*4.5+vT*1.5+.12)*a*vF*uGain,1.);}`,
  });
  const glow = new THREE.InstancedMesh(glowGeo, glowMat, count); glow.frustumCulled = false; glow.renderOrder = 20; glow.count = 0;

  // onda expansiva: el panzazo en la piscina levanta un muro de agua y espuma que se abre en círculo
  const domeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec3 vP,vV;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=position;vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float k;varying vec3 vP,vV;
float h(float n){return fract(sin(n*91.7)*4375.8);}
float jag(float u,float n,float o){float a=u*n,i=floor(a),f=fract(a);f*=f*(3.-2.*f);float g=i+1.;i*=step(i,n-.5);g*=step(g,n-.5);return mix(h(i+o),h(g+o),f);} // n vueltas exactas: sin costura
void main(){float u=atan(vP.z,vP.x)*.159155+.5,st=floor(k*14.);float top=(.09+.11*jag(u,61.,0.)+.07*jag(u,197.,st))*(1.-.45*k);
float y=vP.y/top,band=smoothstep(1.,.86,y),crest=smoothstep(.5,.95,y+.25*jag(u,331.,st+7.)),core=smoothstep(.22,.0,y),veta=smoothstep(.55,.9,jag(u+y*.004,419.,3.));
float fade=smoothstep(1.,.45,k),foam=max(max(crest,core),veta*.55),rim=pow(1.-abs(dot(normalize(vP),normalize(vV))),4.)*.2*(1.-k);
vec3 c=mix(vec3(.05,.62,.72),vec3(2.1,2.25,2.2),foam);gl_FragColor=vec4(mix(vec3(1.2,1.9,2.),c,band),clamp(band*(.62+.36*foam)+rim,0.,1.)*fade);}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.visible = false; dome.renderOrder = 21; dome.frustumCulled = false;
  group.add(mesh, glow, dome); scene.add(group); ctx.render?.registerObject?.(group);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  return {
    group,
    /** Otra lengua: se repinta la serigrafía. */
    relabel() { const old = mat.map; mat.map = atlas(THREE); old.dispose(); },
    /** Solo ocupan instancia los bidones a menos de NEAR metros de la cámara. */
    assign(items) { for (const it of items) { it.kind = TYPES.findIndex((t) => t.id === it.type); it.tint = col.set(TYPES[it.kind].color).toArray(); } },
    update(dt, items, wave, visible) {
      uTime.value += dt; const t = uTime.value; group.visible = visible; if (!visible) return;
      const cam = ctx.camera.position; let i = 0;
      for (const it of items) {
        if (it.taken > 0) it.pop = 0; else it.pop = Math.min(1, it.pop + dt * 1.6);
        if (it.pop <= 0 || (it.x - cam.x) ** 2 + (it.z - cam.z) ** 2 > NEAR * NEAR) continue;
        const k = it.pop, sc = k <= 0 ? 0 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 9), bob = Math.sin(t * 1.9 + it.seed) * 0.12;
        e.set(Math.sin(t * 1.3 + it.seed) * 0.13, t * 1.15 + it.seed, 0.16 + Math.cos(t * 1.1 + it.seed) * 0.06); q.setFromEuler(e);
        m.compose(p.set(it.x, it.y + 1.12 + bob, it.z), q, s.setScalar(Math.max(0.0001, sc))); mesh.setMatrixAt(i, m); pop.setXYZW(i, it.x, it.y, it.z, k); slope.setXY(i, it.nx ?? 0, it.nz ?? 0);
        cell.setXY(i, it.kind % COLS, Math.floor(it.kind / COLS)); tint.setXYZ(i, ...it.tint); i++;
      }
      mesh.count = glow.count = i; mesh.visible = glow.visible = i > 0;
      mesh.instanceMatrix.needsUpdate = pop.needsUpdate = slope.needsUpdate = cell.needsUpdate = tint.needsUpdate = true;
      dome.visible = wave.t >= 0; if (dome.visible) { const g = 1 - (1 - wave.t) ** 3; dome.position.set(wave.x, wave.y - 0.3, wave.z); dome.scale.setScalar(1 + g * 36); domeMat.uniforms.k.value = wave.t; }
    },
  };
}
