# MAREA ROJA

Carreras y destrucción al estilo de los años 90, en un pueblo de playa invadido por bañistas zombi. Se juega en el navegador, en 3D, hecho con [Three.js](https://threejs.org) y [Rapier](https://rapier.rs).

![Una carrera por el paseo marítimo](docs/captura.jpg)

Seis coches, cinco rivales y centenares de bañistas. En español, inglés, catalán, euskera y gallego. Contiene violencia de dibujos animados.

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

## Desarrollo

- `npm run dev`: servidor de desarrollo en http://localhost:8321
- `npm run build`: versión publicable en `dist/`, con los modelos comprimidos sin pérdida
- `node tools/i18n_check.mjs`: comprueba que las traducciones están completas
- [docs/CONTRATO.md](docs/CONTRATO.md): cómo se reparten y se hablan los módulos
- `tools/blender/`: scripts de Blender que generan modelos y texturas

Cada cambio en `main` se publica solo en GitHub Pages ([web.yml](.github/workflows/web.yml)). En una copia propia hay que activarlo una vez: Settings > Pages > Source: GitHub Actions.

## Bibliotecas de terceros

Three.js (licencia MIT) y Rapier (licencia Apache 2.0). Textos completos en [public/licencias.txt](public/licencias.txt).
