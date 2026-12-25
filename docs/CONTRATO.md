# MAREA ROJA — contrato entre módulos

Juego de carreras y destrucción estilo años 90 (carreras + atropellos + golpes, tres formas de ganar) en un pueblo costero que imita a **Sitges**, invadido por **bañistas zombi** (sangre verde/roja oscura, tono de humor negro y serie B). Navegador, Three.js r188 (WebGL2, `WebGLRenderer`), Rapier 0.21, Vite, ES modules, sin TypeScript. Textos visibles en **cinco lenguas** (español, inglés, catalán, euskera, gallego; ver «Idiomas»). Todo original: nada de nombres, logos, voces ni personajes de juegos o marcas reales.

Dirección de arte: **atardecer dorado mediterráneo**, sol bajo a poniente sobre el mar (da de lleno en la fachada de la iglesia), luz cálida, sombras largas azuladas, asfalto con arena, humedad en el aire. Realismo cinematográfico, no "low poly", no colores planos. Listón: que una captura parezca de un juego comercial.

## Reparto (cada uno edita SOLO sus ficheros)
| módulo | ficheros propios | función |
|---|---|---|
| render | `src/render/**` | `createRender` |
| terrain | `src/world/terrain.js`, `src/world/terrain/**`, `public/textures/terrain/**`, `tools/blender/terrain_*.py` | `createTerrain` |
| ocean | `src/world/ocean.js`, `src/world/ocean/**`, `public/textures/ocean/**` | `createOcean` |
| props | `src/world/props.js`, `src/world/props/**`, `public/models/props/**`, `tools/blender/props_*.py` | `createProps` |
| cars | `src/vehicle/carModel.js`, `src/vehicle/carModel/**`, `public/models/car_*.glb`, `tools/blender/car*.py` | `createCarModel` |
| vehicles | `src/vehicle/index.js`, `src/vehicle/physics/**`, `src/vehicle/damage/**`, `src/vehicle/ai/**`, `src/vehicle/camera.js` | `createVehicles`, `createCamera` |
| zombies | `src/world/zombies.js`, `src/world/zombies/**`, `public/models/zombies/**`, `tools/blender/zombie*.py` | `createZombies` |
| fx+audio | `src/fx/**`, `src/audio/**`, `public/textures/fx/**` | `createFx`, `createAudio` |
| game+ui | `src/game/**`, `src/ui/**`, `public/ui/**` | `createGame`, `createUi` |
| compartido (NO tocar; pide el cambio en tu informe) | `src/main.js`, `src/core/**`, `src/vehicle/carDefs.js`, `index.html`, `package.json`, `vite.config.js`, `tools/shot.py` | |
Páginas de prueba propias en `dev/<modulo>*.html`. Temporales y capturas en el scratchpad, nunca en el proyecto.

## Ciclo de vida
`export async function createX(ctx)` devuelve un objeto con su API y, opcionalmente: `fixedUpdate(h)` (120 Hz, ANTES del paso de física), `postPhysics(h)` (tras cada paso), `update(dt)` (por frame), `lateUpdate(dt)` (tras colocar la cámara), `resize()`. Orden: render, terrain, ocean, props, fx, vehicles, zombies, game, camRig, ui, audio. Durante `create` solo existen los anteriores; **a los posteriores se accede en `update`/eventos y con `?.`**, y cada módulo debe funcionar si falta cualquier otro.

`ctx`: `THREE, RAPIER, params, track, events, scene, camera (PerspectiveCamera), time {t, dt, realDt, scale, alpha, step, frame}, sunDir (hacia el sol), input, physics (RAPIER.World), eventQueue, colliderInfo (Map handle→{kind,...}), paused, dev` y cada módulo por su nombre (`ctx.render`, `ctx.vehicles`...). `ctx.time.scale` permite cámara lenta.
Solo `vehicles` vacía `ctx.eventQueue` (en `postPhysics`) y traduce los contactos a eventos.

Si algo falla: una excepción en un método de un módulo, en `input` o en `render` se avisa una vez en la consola y el juego sigue. Si falla `physics.step` (el mundo de Rapier queda inservible), el dibujo 60 fotogramas seguidos, o si se pierde la GPU y `render` no consigue recuperarla, `main` para la simulación y muestra el aviso con botón de recargar (`src/core/crash.js`).
Al perder el foco o quedar oculta la pestaña, `main` llama a `ctx.game.pause(true)` (solo actúa en `countdown` y `race`).
`ctx.physics.mapNewSoftBodies` está anulado por rendimiento: **no uses cuerpos blandos** y crea o borra cuerpos y colliders solo con los métodos de `ctx.physics` (`createX`/`removeX`). Rapier va fijado a la versión exacta.
`src/core/preload.js` adelanta las descargas en la versión publicada (en local no; `?preload` lo fuerza): si añades, renombras o borras un fichero de `public/` que no sea del terreno, actualiza su lista.

## Convenciones
- Metros, segundos, radianes, kg. +Y arriba. **+Z hacia el mar**. En la recta de playa se corre hacia +X con el mar a la derecha. Nivel del mar y = 0.
- Coches: delante = **+Z local**, izquierda = **+X local**. `heading` = `rotation.y`. En Blender: delante = −Y, izquierda = +X, arriba = +Z; exportar con `export_yup=True`.
- Geometría del mundo: `src/core/track.js` (léelo entero): `heightAt, naturalHeight, normalAt, surfaceAt, sample(s,lat), project(x,z), coastZ, ZONES, sidewalk, S, START_S, CHECKPOINTS, gridSlot, BOUNDS`, y para Sitges `PUNTA, GROYNES, terraceAt, apron, puntaRock, streetAt, streetY, rockyShore, detailAt` (ver «Sitges»). Aleatoriedad del mundo siempre con `rng(semilla)` de `src/core/noise.js`.
- Grupos de colisión (`src/core/groups.js`): usar siempre esos.
- Sin asignaciones por frame en bucles calientes (reutiliza vectores). Instancing para todo lo repetido.
- URLs de assets: relativas, p. ej. `models/props/palm.glb` (se sirven desde `public/`). GLB sin compresión Draco. Texturas ≤ 2048, en webp/jpg/png; total del proyecto < 55 MB, ningún fichero > 25 MB. **Nada de descargas de assets**: todo se genera (Blender 5.3 + numpy, canvas o GPU).
- `vite build` comprime sin pérdida las mallas (`.glb`, `zombies.bin`) y el wasm de Rapier **solo en `dist/`** (`tools/pack.mjs`) y avisa si `dist/` pasa de 55 MB. Los GLB se cargan siempre con `loadGLB` de `src/core/glb.js`, que entiende los dos formatos; `public/` guarda los originales.

## Sitges
El pueblo imita a Sitges, con las medidas a ojo de fotos y del plano: lo que manda es que se reconozca y que se pueda correr.
- **La Punta** (extremo este del paseo, s ≈ 590–690): cerro de roca con un suelo construido a 11,6 m. Plaza, calle de bajada y arranque de la escalinata son **terreno** (`heightAt` ya los incluye), así que ruedas, bañistas y bidones los pisan sin nada especial. Sus cotas están en `PUNTA` (`track.js`); los bordes son escalones de 1 m que tapan los muros de `props/sitges.js`.
- **Modelos** (`sitges_esglesia`, `sitges_maricel`, `sitges_vila`; `tools/blender/props_sitges_*.py`): iglesia, Maricel y escalinata comparten origen, el centro de la fachada a cota de plaza, con +Z hacia la playa. Las cajas de choque están en `COLLIDERS` (`props/sitges.js`), en ese mismo marco. También hay ayuntamiento (plaza del pueblo), ermita de Sant Sebastià (tras el puente), farolas, cañones, monumento y sirena.
- **Núcleo antiguo** (`nucli`): casas de pocos triángulos detrás del paseo; de cerca solo se ven las de primera línea (`Buildings`).
- **Mar**: `coastZ` está copiada en GLSL en `ocean/waves.js`; si cambia una, cambia la otra. Todo suelo con z > `coastZ(x)` debe quedar bajo el agua, salvo donde `rockyShore` es 1.
- **Bordes de la Punta**: entre la carretera y la calle el suelo va a cota de calzada (`apron`) y lo cierra un pretil; nada de taludes ni hoyos junto a un muro, que los coches se quedan clavados. Por lo mismo, las rocas del pie de la escalinata no chocan una a una: su choque es una sola caja lisa (`props/sitges.js`).
- Un `.glb` ya publicado que pierda modelos se publica con **otro nombre** (por eso `landmarks` pasó a `hitos`): una página abierta con el código anterior recibe un 404 y se recarga, en vez de quedarse sin decorado.
- Tras tocar `PUNTA` o `GROYNES`: `node src/world/terrain/bake.mjs` y después `node src/world/terrain/bake_movil.mjs`.

## API por módulo
### render → `ctx.render`
Crea `ctx.renderer` (salida lineal → postproceso propio), sol con sombras en cascada que siguen a la cámara, cielo, `ctx.scene.environment`, niebla/perspectiva aérea, postproceso y calidades.
- `registerObject(obj3d)`: **todos los módulos la llaman tras añadir objetos a la escena** (recorre sus materiales y los prepara para sombras/niebla). Es idempotente y conserva el `onBeforeCompile` y el `customProgramCacheKey` que ya tuviera el material; ponlos ANTES de registrar. Los ShaderMaterial propios incluyen lo que necesiten vía `ctx.render.uniforms` / `ctx.render.glsl.fog` (función GLSL `vec3 applyAtmosphere(vec3 color, vec3 worldPos)`).
- `uniforms`: `{ sunDir, sunColor, time, cameraPos... }` compartidos. `sunLight`, `sunColor`, `skyTexture` (equirect o cube para reflejos), `envMap`.
- `setQuality('baja'|'media'|'alta'|'ultra')`, `quality`, `render(dt)`, `resize()`, `precompile()`.
- `getDepthTexture()` (profundidad de los opacos, para agua y partículas suaves), `effects`: `{ speed: 0..1, damage: 0..1, flash: 0..1, underwater: 0..1, shake: 0..1 }` que otros escriben y el postproceso usa.
- Capas/orden: el agua y las partículas son transparentes con `renderOrder` 10 y 20; calcomanías 5.
### terrain → `ctx.terrain`
Terreno, calzada, paseo, puente, túnel, quitamiedos y montañas lejanas, con sus colliders fijos. `colliderInfo` kind `'ground' | 'road' | 'wall' | 'rail'`. API: `getTexture(nombre)` para reutilizar texturas PBR (`sand, asphalt, rock, grass, paving, concrete` → `{map, normalMap, roughnessMap}`).
### ocean → `ctx.ocean`
`heightAt(x, z)` (altura real de la ola en CPU, coherente con el shader), `addRipple(x, z, fuerza)`.
### props → `ctx.props`
Palmeras, sombrillas, hamacas, torres de socorrista, chiringuitos, edificios, farolas, vallas, barriles, rampas... `colliderInfo` kind `'static'` o `'prop'` (dinámicos/destructibles; con `prop` = referencia). `hitProp(prop, point, impulse, car)`. `buildings` y `obstacles` (lista `{x, z, r}` para la IA y los zombis). Rampas: kind `'ramp'`.
### cars → `createCarModel(ctx, id)` (async, desde `src/vehicle/carModel.js`)
Devuelve `{ root: Group, parts: { body, hood, trunk, door_L, door_R, bumper_F, bumper_R, ... }, wheels: [FL, FR, RL, RR] (Object3D con el origen en el centro de la rueda, eje de giro = X local), glass: [mallas], deformables: [mallas que se abollan], exhausts: [Object3D, +Z hacia fuera], engine: Object3D (humo/fuego), headlights: [Object3D], setBrake(0..1), setHeadlights(bool), setDirt(0..1), setScorch(0..1), setPaint(color, color2) }`. Origen de `root`: en el suelo, centro del coche, con las ruedas en reposo. Cada llamada devuelve una instancia con geometría deformable PROPIA (clonada) y texturas/materiales compartidos salvo lo que cambie por coche. Dimensiones: `src/vehicle/carDefs.js`.
### vehicles → `ctx.vehicles`
`list`, `player`, `spawn(id, { isPlayer, x, z, heading, name })` (async), `clear()`. Vehicle: `{ id, def, isPlayer, name, body (RigidBody), model, position (Vector3 interpolada), quaternion, velocity, forward, speed (m/s con signo), speedKmh, rpm (0..1), gear, controls {throttle, brake, steer, handbrake, nitro}, nitro (0..1), airTime, hp (0..1), damage {front, rear, left, right, engine}, wrecked, inWater, wheels[4] {contact, surface, slip (0..1), point (Vector3), normal, radius, load, spin, detached}, ai|null, race {} (lo rellena game) }`; métodos `repair(f)`, `recover()` (vuelve a la pista), `applyDamage(cantidad, punto, dir, origen)`, `setGhost(bool)`, `freeze(bool)`. La IA lee `v.ai.difficulty`, `v.ai.aggression`, `ctx.game?.state`.
`createCamera` → `ctx.camRig`: `mode`, `setMode('chase'|'chaseFar'|'hood'|'bumper'|'cinematic'|'orbit'|'garage')`, `target`, `shake(cantidad)`, `cut()`.
### zombies → `ctx.zombies`
`total`, `alive`, `killed`, `reset()`, `list` (ligera: `{x, z, alive, kind}`), `killInRadius(x, z, r, car)`, `nearest(x, z)`. Emite `zombie:killed`.
### fx → `ctx.fx`
Se alimenta sobre todo de eventos y del estado de `ctx.vehicles.list` (humo, arena, chispas, derrapes, salpicaduras). Además `emit(tipo, position, opts)` con tipos `smoke, dust, sand, sparks, fire, explosion, splash, blood, debris, glass, confetti`, y `decal(tipo, position, normal, size)` con `blood, scorch, oil`.
### game → `ctx.game`
`state`: `'menu' | 'garage' | 'countdown' | 'race' | 'paused' | 'results'`. `timeLeft, elapsed, lap, laps, position, credits, combo, standings [{vehicle, lap, progress, position, wrecked}], zombiesKilled, wrecks, result`. Métodos `startRace({carId, difficulty, laps})`, `restart()`, `pause(bool)`, `toMenu()`. `ui` solo lee estado y llama a estos métodos.
### audio → `ctx.audio`
`setVolume({master, music, sfx})`, `mute(bool)`. Todo sintetizado con WebAudio. Arranca con el primer gesto.

## Eventos (`ctx.events.emit(tipo, datos)`)
Emite vehicles: `impact {car, otherCar?, kind: 'car'|'wall'|'rail'|'static'|'prop'|'ground'|'zombie', point, normal, impulse (kN·s aprox = Δv·masa/1000), relSpeed, prop?}` · `car:part {car, part, object, position, velocity}` · `car:glass {car, position}` · `car:wrecked {car, by}` · `car:repaired {car}` · `car:recovered {car}` · `car:splash {car, position, speed}` · `car:land {car, airTime, speed}` · `car:gear {car, gear}`
Emite zombies: `zombie:killed {car, position, velocity, kind, points}` · `zombie:hit`
Emite props: `prop:broken {kind, position, velocity, car}` · `explosion {position, power, car}` (quien explota; vehicles, zombies y fx reaccionan)
Emite game: `game:state {from, to}` · `race:countdown {n}` (3,2,1,0) · `race:lap {car, lap, time}` · `race:checkpoint {car, index, bonus}` · `race:end {result: 'vueltas'|'destruccion'|'exterminio'|'derrota', reason}` · `credits {amount, total, reason}` · `time {amount, reason}` · `announce {text, sub?, style: 'kill'|'crash'|'info'|'big'|'bad'}` · `pickup {car, type, position}`
Entrada: `action:camera|recover|repair|horn|pause|confirm|mute|photo|map|up|down|left|right`. `ui:tactil (bool)`: se pasa a jugar con los dedos o se deja.

## Móvil
- `src/core/device.js` → `MOVIL`: teléfono o tableta (el puntero principal es el dedo). Se decide al cargar; `?movil=1` y `?movil=0` mandan. Solo se usa para lo que no puede cambiar en marcha (ficheros, calidades, tamaño de los menús).
- `ctx.input.tactil`: ahora mismo se juega con los dedos. Manda lo último que se usó: tocar la pantalla enseña los mandos (también en un portátil táctil) y una tecla o el mando los esconden. Los textos que nombran teclas tienen su pareja: `cortina.teclado`/`cortina.tactil`, `aviso.saltadoSub`/`saltadoToca`.
- `src/ui/touch.js` escribe en `ctx.input.touch` (se mezcla en `input.update()`) y emite las mismas `action:*` que el teclado. El mapa, la chapa, el gancho y el cartel de reparar solo cuentan con un toque limpio (corto y sin arrastrar): si el dedo se desliza es volante, porque ahí se apoya el pulgar y cuestan dinero. En iPhone y iPad (`APPLE`) no se pide pantalla completa.
- `src/ui/cssMovil.js`: `#ui.tactil` recoloca el marcador para dejar libres las esquinas de los pulgares; `#ui.compacto` (teléfono) rehace los menús con 1rem = 1/60 del alto. De pie se pide girar la pantalla y la carrera se pausa.
- Pruebas: `tools/shot.py --movil 2.6 --size 844x390` con `touch:`, `lift:`, `tap:` y `size:`. No sustituye a un teléfono de verdad: ni Safari, ni la pantalla completa, ni el rendimiento.
- Calidad `'movil'`, por debajo de `'baja'`: solo existe con `MOVIL` (en escritorio `ctx.render.qualities` no la ofrece) y es la que sale si no hay `?q=` ni una guardada. Imagen de 1,2 MP como mucho, dibujada al 71 % y con resolución dinámica hasta el 39 %. Sin temporizador de GPU (iPhone) las subidas se hacen a prueba y se deshacen si cuestan fotogramas.
- Ficheros ligeros: `ligero(url)` (`src/core/ligero.js`) lleva `x/a.webp` a `x/movil/a.webp`. Son copias a la mitad de `textures/terrain`, `textures/fx`, `models/props` y `models/zombies`; si falta una se usa la original. **Al cambiar una textura hay que rehacerlas**: `blender -b --factory-startup -P tools/blender/movil_texturas.py`. El suelo que se dibuja sale de `node src/world/terrain/bake_movil.mjs`, siempre después de `bake.mjs`; la física usa el suelo fino en todas partes.
- Límites con `MOVIL`: 165 bañistas (el exterminio cuenta con `zombies.total`), 10 cuerpos blandos a la vez, un tercio de partículas y marcas, sombras hasta 36 m en una cascada, detalle y corte de los objetos mucho más cerca.
- `render:restored` (lo emite render al recuperar el contexto WebGL): quien suelte los datos de una textura tras subirla, o la genere en la GPU, tiene que rehacerla aquí. Si tarda, `e.until(promesa)`: el aviso de «recuperando» no se quita hasta que acaben todas (10 s como mucho).
- Sonido: al volver de otra aplicación, en el móvil se cierra el `AudioContext` y se abre otro (`reopen` en `src/audio/index.js`), porque el viejo puede quedarse mudo diciendo `running`. En cualquier aparato, si su reloj se para 1,5 s, también. Nadie debe guardarse `ctx.audio.ac` ni `ctx.audio.mixer`: cambian.
- Versiones: al publicar, la web borra los ficheros con huella de la versión anterior y el navegador puede guardar la página vieja 10 minutos. Tres defensas: `index.html` compara al abrir la versión propia con la publicada y recarga antes de llegar al menú (dos veces seguidas como mucho); `need()` de `src/core/need.js` reintenta y, si hay versión nueva, recarga (todo `import()` imprescindible debe pedirse con `need`, y los datos de `public/` con `need(() => traer(url))`: `traer` confirma que lo guardado sigue valiendo la primera vez que se abre una versión); y `tools/anteriores.mjs`, en `web.yml`, publica también los ficheros de la versión anterior. El coche de cajas solo existe en desarrollo: en la web, si un coche no llega, sale el aviso `fallo.red`.
- Presupuesto: ≤ 400 llamadas y ≤ 1,6 M triángulos con sombras, ≤ 300 MB de texturas, y el JS de un fotograma en menos de 33 ms con la CPU frenada a la cuarta parte.

## Presupuesto (total: 60 fps a 2560×1440 en una gama media-alta, calidad 'alta')
Triángulos visibles ≤ 3,5 M; draw calls ≤ 900 en el pase principal; CPU de JS ≤ 6 ms/frame en total. Usa instancing, LOD por distancia y `frustumCulled` correcto; `castShadow` solo donde se note.

## Probar
Servidor de desarrollo: `npm run dev`, en `http://localhost:8321` (uno solo para todos; sin HMR, recarga = ver cambios). Node: `export PATH="$PATH:/c/Program Files/nodejs"`. Blender: `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P script.py -- args` (trae numpy; motores EEVEE y Cycles con OPTIX).
Capturas y pruebas con GPU real, sin ventana (mira la cabecera de `tools/shot.py`):
```
python tools/shot.py "?mods=render,terrain&at=100,0,2.5" --size 1600x900 -a "wait:window.__ready@40" -a sleep:1 -a "eval:__game.timings" -a "shot:RUTA_ABSOLUTA.png"
```
`?mods=a,b,c` carga solo esos módulos; `?at=s,lat,alto,s2,lat2,alto2` fija la cámara respecto al circuito; `?cam=x,y,z,tx,ty,tz` en coordenadas; `?sol=x,y,z` cambia la dirección del sol; `window.__game` es `ctx`. **Mira tus capturas con Read** y corrige hasta que estén a la altura; una captura sin mirar no cuenta como prueba. Haz que cada comando acabe en ~1 minuto, y si tienes varias comprobaciones independientes lánzalas a la vez (máximo 3 navegadores/Blender simultáneos: hay otros agentes usando la misma GPU, así que las medidas de FPS absolutas son orientativas). No mates procesos que no hayas lanzado tú.

## Idiomas
- Todo texto de interfaz sale de `src/i18n/<lengua>.js` con `t('grupo.clave', { hueco })` de `src/core/i18n.js`. No se escriben textos en el código. `es.js` es el modelo.
- Cifras con `num()`, decimales con `dec()`, puestos con `ordinal()`: cambian con la lengua.
- Al añadir o cambiar una clave: tocar las cinco lenguas y pasar `node tools/i18n_check.mjs` (claves, huecos, letras que existan en la fuente propia, largos).
- Lengua inicial: `?lang=` > Ajustes > navegador > inglés. Al cambiarla en Ajustes, `game` emite `lang` y se repintan la pantalla, el marcador y los bidones.
- Los nombres de los coches se traducen (`coche.<id>.nombre`), y también los letreros de las carrocerías (`rotulo.*`, `P.sign` en `livery.js`), que se repintan con `lang` y se encogen al hueco del original. No se traducen los nombres de pilotos, la marca de los neumáticos (SALITRE) ni el título en el asfalto.
- La camiseta del socorrista y la bandeja del heladero tienen textura propia en las lenguas donde cambia el texto (`src/world/zombies/ropa.js`). Los textos están en `dev/carteles/<lengua>.js` (`camiseta`, `helados`); tras cambiarlos, o tras rehacer esos personajes: `blender -b --factory-startup -P tools/blender/zombie_ropa.py -- <socorrista|heladero> public/models/zombies`.
- Los carteles del decorado van pintados en `models/props/signs*.webp` y `deco*.webp`, una pareja por lengua (sin sufijo, la española). Los textos están en `dev/carteles/<lengua>.js`; tras cambiarlos: `python tools/blender/props_atlas.py <lengua>` con Vite en marcha. `assets.relabel()` cambia las láminas con `lang`; si falta una, queda la española.
- Una lengua nueva: copiar `es.js`, darla de alta en `DICT` y `LANGS`, y dibujar en `src/ui/glyphs.js` las letras que falten.
