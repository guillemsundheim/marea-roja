// Guasa. Cada situación tiene su baraja (i18n 'frases.*'): no se repite una frase hasta gastarlas todas.
import { getLang, t } from '../core/i18n.js';

const left = new Map();
export function phrase(deck) {
  const key = `${getLang()}.${deck}`; let d = left.get(key);
  if (!d?.length) { const all = t('frases.' + deck); d = [...(Array.isArray(all) ? all : t('frases.kill'))]; for (let i = d.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } left.set(key, d); }
  return d.pop();
}
/** Baraja según el tipo de zombi (los nombres los pone el módulo zombies; se casa por trozos). */
export function kindDeck(kind = '') {
  const k = String(kind).toLowerCase();
  if (/pato|duck|flot|inflat|float/.test(k)) return 'duck';
  if (/surf/.test(k)) return 'surfer';
  if (/soc|guard|rescue/.test(k)) return 'lifeguard';
  if (/buzo|snork|div|gafas/.test(k)) return 'diver';
  if (/pamela|sombr/.test(k)) return 'hat';
  if (/helad|ice/.test(k)) return 'icecream';
  if (/abuel|gran|old|señora/.test(k)) return 'granny';
  if (/excurs/.test(k)) return 'hiker';
  if (/bolet/.test(k)) return 'mushroom';
  if (/escal/.test(k)) return 'climber';
  if (/esquiad|skier/.test(k)) return 'skier';
  if (/monitor/.test(k)) return 'instructor';
  if (/debut/.test(k)) return 'beginner';
  if (/taula|snowb/.test(k)) return 'snowboarder';
  if (/trineu|sled/.test(k)) return 'sledge';
  if (/legion|centuri/.test(k)) return 'legionary';
  if (/gladi/.test(k)) return 'gladiator';
  if (/senad/.test(k)) return 'senator';
  if (/casteller/.test(k)) return 'casteller';
  if (/auriga/.test(k)) return 'charioteer';
  if (/gord|big|fat|barr|turista/.test(k)) return 'big';
  return null;
}
