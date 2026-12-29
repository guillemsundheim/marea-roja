# MAREA ROJA

Carreras y destrucción al estilo de los años 90, en un pueblo de playa invadido por bañistas zombi, en una montaña llena de excursionistas en el mismo estado, en un valle nevado donde los esquiadores no están mucho mejor y en una ciudad romana con la legión de vuelta. Se juega en el navegador, en 3D, hecho con [Three.js](https://threejs.org) y [Rapier](https://rapier.rs).

![Una carrera por el paseo marítimo](docs/captura.jpg)

Cuatro mapas, diez coches, cinco rivales y centenares de zombis:

- **Sitges**: el paseo, la playa, el puente y la iglesia al borde del mar, al atardecer.
- **Montserrat**: el monasterio, las agujas de piedra, las herraduras y la cornisa sobre el valle, a primera hora.
- **Núria**: el santuario bajo la nieve, el lago helado, los esquiadores que cruzan la carretera y el tren cremallera, que no frena por nadie.
- **Tarragona**: el anfiteatro frente al mar, la muralla, el acueducto del Pont del Diable, la plaza de la Font y la bóveda del circo, en plenas fiestas romanas. Por la arena se ataja.

Se cambia en Menú > Elegir mapa. En español, inglés, catalán, euskera y gallego. Contiene violencia de dibujos animados.

## Jugar en tu ordenador

Necesitas [Node.js](https://nodejs.org) 22.12 o posterior.

```
npm install
npm run build
npm run preview
```

Y abre http://localhost:8322. En Windows basta con doble clic en `jugar.bat`.

## Controles

| Tecla | Acción |
|---|---|
| W A S D o flechas | Conducir |
| Espacio | Freno de mano |
| Mayúsculas | Nitro |
| R | Grúa: volver a la pista (cuesta dinero) |
| Retroceso | Reparar (cuesta dinero) |
| C | Cámara |
| B | Mirar atrás |
| H | Claxon |
| Tab | Mapa entero |
| F | Esconder el marcador |
| M | Silenciar |
| Esc o P | Pausa |

También se puede jugar con mando.

## En el móvil

La misma página sirve para teléfonos y tabletas, con la pantalla en horizontal. El pulgar izquierdo gira deslizándose; el derecho lleva gas, freno, nitro y derrape, y puede pasar de uno a otro sin levantarse. Para reparar se toca la silueta del coche; para la grúa, el gancho. Menú > Controles lo enseña con dibujos.

En el móvil se cargan solos unos gráficos más ligeros (unos 20 MB en vez de 36) y se puede subir la calidad en Ajustes. Hace falta un teléfono más o menos reciente.

En el iPhone y el iPad, para verlo a pantalla completa: Compartir y «Añadir a pantalla de inicio».

## Con amigos

Menú > Reta a tus amigos crea una sala para cuatro como mucho y da un enlace. Quien lo abra corre contra ti, cada uno en su aparato. El mapa, las vueltas y la dificultad los elige quien ha creado la sala. Se sale en cuanto están todos a punto; si lo están quien la ha creado y alguno más, a los que faltan se les esperan 30 segundos (un minuto si aún corren la carrera anterior). No hay cuentas ni nombres, y la sala no guarda nada.

## Desarrollo

- `npm run dev`: servidor de desarrollo en http://localhost:8321
- `npm run build`: versión publicable en `dist/`, con los modelos comprimidos sin pérdida
- `node tools/i18n_check.mjs`: comprueba que las traducciones están completas
- `python tools/horda.py`: guarda el sitio de los zombis que se comparten en las salas; hay que pasarlo al cambiar un mapa
- `node tools/sala.mjs`: sirve `dist/` con las salas incluidas, para probarlas en casa sin publicar nada
- [docs/CONTRATO.md](docs/CONTRATO.md): cómo se reparten y se hablan los módulos
- `tools/blender/`: scripts de Blender que generan modelos y texturas

Cada cambio en `main` se publica solo en GitHub Pages ([web.yml](.github/workflows/web.yml)). En una copia propia hay que activarlo una vez: Settings > Pages > Source: GitHub Actions.

Las salas van aparte, en un Worker de Cloudflare: `npx wrangler deploy` desde `sala/`. Su dirección se escribe en [src/net/servidor.js](src/net/servidor.js), y los sitios que pueden usarla, en [sala/worker.js](sala/worker.js). Sin dirección, el juego se publica sin esa opción.

## Bibliotecas de terceros

Three.js (licencia MIT) y Rapier (licencia Apache 2.0). Textos completos en [public/licencias.txt](public/licencias.txt).

## Datos de terceros

Relieve: Institut Cartogràfic i Geològic de Catalunya, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). El relieve del mapa de Núria parte de su modelo de elevaciones, adaptado al circuito.

Relieve del mapa de Tarragona: MDT02 © Instituto Geográfico Nacional, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es), [scne.es](https://www.scne.es), también adaptado. Todo lo demás (modelos, texturas, música y sonidos) está hecho para el juego.
