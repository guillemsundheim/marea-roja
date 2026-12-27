// Vueltas, checkpoints y clasificación a partir de ctx.track. Aguanta marcha atrás, saltos, atajos y recuperaciones.
export function createProgress(ctx) {
  const T = ctx.track, L = T.LENGTH, CP = T.CHECKPOINTS, NC = CP.length, GAP = L / NC, REACH = 75;
  const diff = (a, b) => { const d = T.wrapS(a - b); return d > L / 2 ? d - L : d; };
  const p = {};
  return {
    NC,
    /** Prepara v.race. `passed` cuenta checkpoints desde la salida; el primero en cruzar es la meta (0). */
    init(v) {
      T.project(v.position.x, v.position.z, p); // en la parrilla ya cuenta lo que falta hasta la meta
      v.race = { s: p.s, lat: p.lat, dist: p.dist, passed: 0, next: 0, lap: 0, since: 0, progress: Math.min(0, diff(p.s, CP[0])), position: 0, wrong: 0, wrongWay: false, finished: false, finishTime: 0, lapStart: 0, bestLap: 0, lapTimes: [], skipped: false };
    },
    /** Avanza el estado de un coche. onPass(v, idx, saltado) y onMiss(v, idx) avisan. */
    step(v, dt, onPass, onMiss) {
      const r = v.race; if (!r || r.next === undefined) return;
      T.project(v.position.x, v.position.z, p);
      const ds = diff(p.s, r.s); r.s = p.s; r.lat = p.lat; r.dist = p.dist;
      if (Math.abs(ds) < 25) r.since += ds; // avance real; los saltos de proyección no cuentan
      const rel = diff(p.s, CP[r.next]);
      const crossing = (i) => { const q = diff(p.s, CP[i]); return q >= 0 && q < 60 && ((q - ds < 0 && ds > 0 && ds < 60) || r.since > GAP * 0.55); };
      if (p.dist < REACH) {
        if (crossing(r.next)) this.pass(v, false, onPass);
        else {
          // atajo que se come un solo control: se perdona (sin premio). Dos o más, no.
          const n2 = (r.next + 1) % NC, q = diff(p.s, CP[n2]);
          if (q >= 0 && q < 40 && q - ds < 0 && ds > 0 && ds < 60) {
            if (r.passed > 0) { this.pass(v, true, onPass); this.pass(v, false, onPass); }
          } else if (r.passed > 0 && !r.skipped) {
            for (let k = 2; k < NC - 1; k++) { const w = diff(p.s, CP[(r.next + k) % NC]); if (w >= 0 && w < 12 && w - ds < 0 && ds > 0 && ds < 60) { r.skipped = true; onMiss?.(v, r.next); break; } }
          }
        }
      }
      r.progress = r.passed ? (r.passed - 1) * GAP + Math.max(-GAP, Math.min(GAP - 0.5, diff(p.s, CP[(r.next + NC - 1) % NC]))) : Math.min(0, rel);
      // sentido contrario: se mira hacia dónde va, no hacia dónde apunta
      const i = p.i, along = v.velocity.x * T.S.tx[i] + v.velocity.z * T.S.tz[i];
      r.wrong = along < -4 && p.dist < 45 ? Math.min(2, r.wrong + dt) : Math.max(0, r.wrong - dt * 3);
      r.wrongWay = r.wrong > 1.1;
    },
    pass(v, skipped, onPass) { const r = v.race, i = r.next; r.passed++; r.since = 0; r.skipped = false; r.next = (i + 1) % NC; onPass?.(v, i, skipped); },
    /** Pone al dia a quien se ha dejado de seguir un rato: ya ha pasado por `n` controles. */
    alDia(v, n) { const r = v.race; if (r?.next === undefined || r.finished) return; r.passed = n; r.next = n % NC; r.lap = Math.ceil(n / NC); r.since = 0; r.skipped = false; },
    /** Distancia que queda hasta el siguiente control siguiendo la pista. */
    toNext(v) { return T.wrapS(CP[v.race.next] - v.race.s); },
    sort(list, out) {
      out.length = 0;
      for (const v of list) if (v.race?.next !== undefined) out.push(v);
      const in_ = (v) => v.race.finished && !v.wrecked; // quien acaba y luego revienta pierde el puesto
      out.sort((a, b) => (in_(b) - in_(a)) || (in_(a) ? a.race.finishTime - b.race.finishTime : 0) || (!!a.wrecked - !!b.wrecked) || b.race.progress - a.race.progress);
      out.forEach((v, i) => { v.race.position = i + 1; });
      return out;
    },
  };
}
