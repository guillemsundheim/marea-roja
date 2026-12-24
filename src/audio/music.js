// Reproductor de la musica generada: encadena secciones al compas y mezcla sus pistas segun la intensidad.
import { sectionSpec } from './song.js';

const STEMS = ['drums', 'bass', 'rhythm', 'lead'];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Music {
  /** old: reproductor anterior, si se reabre la salida: hereda las secciones ya compuestas y sigue por donde iba. */
  constructor(ac, out, synth, old) { this.ac = ac; this.out = out; this.synth = synth; this.mode = null; this.deck = null; this.cache = { menu: [], race: [] }; this.index = { menu: 0, race: 0 }; this.busy = false; this.intensity = old?.intensity ?? .5; this.playing = null; this.keep = old?.mode ?? null; if (old) { this.cache = old.cache; this.index = old.index; } }
  /** Cambia de tema con fundido. mode: 'menu' | 'race' | null. */
  set(mode, fade = .9) {
    if (mode === this.mode) return; const t = this.ac.currentTime, old = this.deck; this.mode = mode; this.deck = null;
    if (old) { old.gain.gain.cancelScheduledValues(t); old.gain.gain.setTargetAtTime(0, t, fade / 3); for (const s of old.src) try { s.stop(t + fade * 2); } catch {} if (this.ac.state === 'running') setTimeout(() => old.gain.disconnect(), fade * 2200); }
    if (!mode) return;
    const same = mode === this.keep; this.keep = null;
    if (mode === 'race' && !same && this.cache.race[0]?.spec.i !== 0) { this.cache.race.length = 0; this.index.race = 0; } // cada carrera empieza por la entrada
    const gain = this.ac.createGain(); gain.connect(this.out); const stems = {}; for (const k of STEMS) { stems[k] = this.ac.createGain(); stems[k].connect(gain); } this.deck = { gain, stems, next: 0, src: [] };
  }
  async want(mode) {
    if (this.busy) return; this.busy = true; const spec = sectionSpec(mode, this.index[mode]++, this.intensity);
    const o = await this.synth.call({ section: spec }); this.busy = false; if (!o) return;
    for (const k in o.stems) { const c = o.stems[k], b = this.ac.createBuffer(c.length, c[0].length, this.ac.sampleRate); c.forEach((x, i) => b.copyToChannel(x, i)); o.stems[k] = b; }
    if (spec.i === 0 && mode === 'race') this.cache.race.length = 0; this.cache[mode].push(o);
  }
  update(dt) {
    const m = this.mode, t = this.ac.currentTime;
    if (m && this.deck) {
      const D = this.deck, q = this.cache[m];
      if (q.length < 2) this.want(m); else if (m === 'menu' && !this.cache.race.length) { this.index.race = 0; this.want('race'); } // la entrada de la carrera, lista de antemano
      if (q.length && D.next < t + .35) {
        const o = q.shift(), at = Math.max(t + .06, D.next); D.src = D.src.filter((s) => !s.done);
        for (const k of STEMS) { const s = this.ac.createBufferSource(); s.buffer = o.stems[k]; s.connect(D.stems[k]); s.start(at); s.onended = () => { s.done = true; s.disconnect(); }; D.src.push(s); }
        D.next = at + o.len; this.playing = o.spec;
      }
      const I = this.intensity, g = m === 'menu' ? { drums: 1, bass: 1, rhythm: 1, lead: 1 } : { drums: .8 + .25 * I, bass: .95, rhythm: .62 + .42 * ss(.1, .7, I), lead: ss(.12, .45, I) };
      for (const k of STEMS) D.stems[k].gain.setTargetAtTime(g[k], t, .5);
    }
  }
}
