// Banco de pruebas de vehicles sin navegador: node dev/vehicles_node.mjs accel corner ... [--json {"laps":3}]
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = pathToFileURL(path.resolve(import.meta.dirname, '..')).href;
registerHooks({ resolve: (s, c, n) => n(s.startsWith('/src/') ? root + s : s, c) });
const THREE = await import('three'), RAPIER = (await import('@dimforge/rapier3d-compat')).default, track = await import('../src/core/track.js'), { Events } = await import('../src/core/events.js');
const { createVehicles } = await import('../src/vehicle/index.js'), { run } = await import('./vehicles_tests.js');
await RAPIER.init();
const ctx = { THREE, RAPIER, track, params: new URLSearchParams(), events: new Events(), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), time: { t: 0, dt: 0, scale: 1, alpha: 0, step: 1 / 120, frame: 1 }, physics: new RAPIER.World({ x: 0, y: -9.81, z: 0 }), eventQueue: new RAPIER.EventQueue(true), colliderInfo: new Map() };
ctx.physics.timestep = 1 / 120; ctx.vehicles = await createVehicles(ctx);
const args = process.argv.slice(2), j = args.indexOf('--json'), opt = j >= 0 ? JSON.parse(args[j + 1]) : undefined;
const t = performance.now(), res = await run(ctx, args.filter((_, i) => j < 0 || i < j), opt);
console.log(JSON.stringify(res, null, 1), ((performance.now() - t) / 1000).toFixed(1) + ' s');
