// Idiomas. Los textos viven en src/i18n/<lengua>.js; es.js es el modelo y los demás tienen exactamente sus mismas claves
// (node tools/i18n_check.mjs lo comprueba). Al cambiar de lengua se emite 'lang' en ctx.events (lo hace game.setSetting).
import es from '../i18n/es.js';
import en from '../i18n/en.js';
import ca from '../i18n/ca.js';
import eu from '../i18n/eu.js';
import gl from '../i18n/gl.js';
import { MAPA } from './mapa.js';

const DICT = { es, en, ca, eu, gl };
/** Textos propios del mapa que se juega (mapas.<id>.textos) encima de los comunes. Sobre una lista, un objeto { 1: '...' } cambia solo esa frase. */
const mix = (a, b) => { const o = Array.isArray(a) ? [...a] : { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? mix(a[k], b[k]) : b[k]; return o; };
for (const l in DICT) DICT[l] = mix(DICT[l], DICT[l].mapas[MAPA].textos);
/** [código, nombre en su propia lengua]. */
export const LANGS = [['es', 'Español'], ['en', 'English'], ['ca', 'Català'], ['eu', 'Euskara'], ['gl', 'Galego']];

/** ?lang= manda; luego lo guardado en Ajustes; luego la primera lengua conocida del navegador; si no hay ninguna, inglés. */
function detect() {
  if (!globalThis.document) return 'es'; // bancos de prueba en node
  const asked = new URLSearchParams(location.search).get('lang'); if (DICT[asked]) return asked;
  try { const s = JSON.parse(localStorage.getItem('marea-roja'))?.settings?.lang; if (DICT[s]) return s; } catch { /* sin almacenamiento */ }
  for (const l of navigator.languages ?? [navigator.language ?? '']) { const c = l.slice(0, 2).toLowerCase(); if (DICT[c]) return c; }
  return 'en';
}
let lang = detect();
const mark = () => { if (globalThis.document) document.documentElement.lang = lang; };
mark();

export const getLang = () => lang;
export function setLang(l) { if (!DICT[l] || l === lang) return false; lang = l; mark(); return true; }

const find = (d, key) => key.split('.').reduce((o, k) => o?.[k], d);
/** Texto (o lista) de una clave 'grupo.clave'; {x} se sustituye por vars.x. */
export function t(key, vars) {
  const s = find(DICT[lang], key) ?? find(es, key) ?? key;
  return vars && typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : s;
}

/** El mismo texto en español: los rótulos pintados toman de él su hueco. */
export const original = (key) => find(es, key);

const dot = () => (lang === 'en' ? '.' : ',');
/** Entero con separador de millares: 3.000 (3,000 en inglés). */
export const num = (x) => Math.round(x).toLocaleString(lang === 'en' ? 'en-GB' : 'es-ES', { useGrouping: 'always' });
/** Decimales con la coma o el punto de cada lengua. */
export const dec = (x, digits) => x.toFixed(digits).replace('.', dot());
/** Puesto en carrera: 1º, 1st, 1r, 1. */
export function ordinal(n) {
  if (lang === 'en') return n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  if (lang === 'ca') return n + (['', 'r', 'n', 'r', 't'][n] ?? 'è');
  return n + (lang === 'eu' ? '.' : 'º');
}
