// Fichas de los coches (nombre visible, lema e historia: i18n 'coche.<id>'. `name` es el original y solo lo usan las páginas de dev/; los nombres de pilotos no se traducen). Dimensiones en metros: el modelo GLB y la fisica las respetan.
// length/width/height: caja de la carroceria. wheelbase/track: entre ejes / entre centros de rueda.
// Orden del garaje: primero los libres (playable) y luego los que se ganan destrozandolos.
// alto: punto mas alto con la carga, si sobresale de height (solo encuadre del garaje).
// axleOffset: desplazamiento en +Z (adelante) del centro entre ejes respecto al origen del coche.
export const CAR_DEFS = [
  {
    id: 'tiburon', name: 'EL TIBURÓN', driver: 'Marea', playable: true, model: 'models/car_tiburon.glb',
    length: 4.85, width: 1.98, height: 1.32, wheelbase: 2.78, track: 1.62, axleOffset: 0.02, radiusF: 0.35, radiusR: 0.38, widthF: 0.27, widthR: 0.36,
    mass: 1550, power: 420, topSpeed: 62, grip: 1.0, armor: 1.0, drive: 'RWD', color: '#c8102e', color2: '#f2efe6',
    design: 'Muscle car americano de 1970 muy musculado: morro largo, rejilla convertida en boca de tiburon con dientes de acero, blower/supercargador saliendo del capo, escapes laterales, aleron trasero bajo, franjas crema.',
  },
  {
    id: 'ola', name: 'OLA ASESINA', driver: 'Kahuna', playable: true, model: 'models/car_ola.glb',
    length: 3.75, width: 1.92, height: 1.62, wheelbase: 2.45, track: 1.66, axleOffset: 0.0, radiusF: 0.37, radiusR: 0.44, widthF: 0.24, widthR: 0.40,
    mass: 880, power: 260, topSpeed: 54, grip: 1.08, armor: 0.65, drive: 'RWD', color: '#ff7a00', color2: '#0fb5ba',
    design: 'Buggy de dunas: carroceria de fibra baja, jaula tubular vista, motor boxer trasero al aire con escapes cromados, faros redondos sobre el capo, tabla de surf rota atada al techo, ruedas traseras de tacos.',
  },
  {
    id: 'rompeolas', name: 'ROMPEOLAS', driver: 'Tía Chelo', playable: true, model: 'models/car_rompeolas.glb',
    length: 5.35, width: 2.16, height: 1.98, wheelbase: 3.25, track: 1.80, axleOffset: 0.05, radiusF: 0.46, radiusR: 0.46, widthF: 0.36, widthR: 0.36,
    mass: 2650, power: 480, topSpeed: 50, grip: 0.95, armor: 1.9, drive: 'AWD', color: '#1f6f78', color2: '#d9b036',
    design: 'Pickup clasica de los 50-60 elevada y blindada: pala quitanieves en cuna con pinchos delante, planchas remachadas en las puertas, rejas en ventanas, barra de focos en el techo, chimeneas de escape verticales tras la cabina.',
  },
  {
    id: 'sardina', name: 'LA SARDINA', driver: 'Avi Quimet', playable: true, model: 'models/car_sardina.glb',
    length: 3.4, width: 1.64, height: 1.42, alto: 1.94, wheelbase: 2.02, track: 1.40, axleOffset: 0.02, radiusF: 0.29, radiusR: 0.33, widthF: 0.20, widthR: 0.30,
    mass: 780, power: 235, topSpeed: 53, grip: 1.09, armor: 0.55, drive: 'RWD', color: '#7cc4e4', color2: '#f6ecd2',
    design: 'Utilitario diminuto y redondo de los 60 con el motor detras: tapa trasera abierta de la que asoma un motor enorme cromado, baca cargada hasta arriba (maletas, nevera, sombrilla, silla plegable, flotador), aletas ensanchadas y parachoques con espetos.',
  },
  {
    id: 'tramontana', name: 'TRAMONTANA', driver: 'Rita Revolts', playable: true, model: 'models/car_tramontana.glb',
    length: 3.95, width: 1.92, height: 1.40, wheelbase: 2.50, track: 1.64, axleOffset: 0.03, radiusF: 0.345, radiusR: 0.345, widthF: 0.28, widthR: 0.30,
    mass: 1130, power: 315, topSpeed: 58, grip: 1.08, armor: 0.75, drive: 'AWD', color: '#eef0ea', color2: '#1646c4',
    design: 'Compacto cuadrado de rallies de los 80: aletas muy ensanchadas, toma de aire en el techo, aleron trasero enorme, parrilla de cuatro faros auxiliares, faldillas, defensa tubular con pinchos y escape central que escupe fuego.',
  },
  {
    id: 'medusa', name: 'MEDUSA', driver: 'Doctora Sal', playable: false, model: 'models/car_medusa.glb',
    length: 4.35, width: 2.0, height: 1.12, wheelbase: 2.55, track: 1.68, axleOffset: 0.0, radiusF: 0.33, radiusR: 0.36, widthF: 0.27, widthR: 0.38,
    mass: 1250, power: 460, topSpeed: 67, grip: 1.1, armor: 0.7, drive: 'RWD', color: '#7b2cff', color2: '#19e3c2',
    design: 'Superdeportivo en cuna de los 80: faros escamoteables, branquias laterales, aleron trasero alto, cuchillas afiladas en los faldones, pintura violeta con detalles turquesa.',
  },
  {
    id: 'heladero', name: 'EL HELADERO', driver: 'Don Cucurucho', playable: false, model: 'models/car_heladero.glb',
    length: 4.75, width: 2.02, height: 2.35, alto: 2.65, wheelbase: 2.75, track: 1.70, axleOffset: -0.1, radiusF: 0.36, radiusR: 0.36, widthF: 0.24, widthR: 0.28,
    mass: 2100, power: 340, topSpeed: 51, grip: 0.95, armor: 1.4, drive: 'RWD', color: '#f7a8c4', color2: '#fdf6e3',
    design: 'Furgoneta de helados retro de los 60 rosa y crema: gran cucurucho de helado siniestro en el techo, ventanilla de venta con toldo, ariete puntiagudo en el paragolpes, oxido y abolladuras, carteles de helados inventados.',
  },
  {
    id: 'sepulturero', name: 'SEPULTURERO', driver: 'Padre Marejada', playable: false, model: 'models/car_sepulturero.glb',
    length: 5.6, width: 2.02, height: 1.62, wheelbase: 3.35, track: 1.66, axleOffset: 0.05, radiusF: 0.37, radiusR: 0.39, widthF: 0.27, widthR: 0.34,
    mass: 2050, power: 430, topSpeed: 58, grip: 0.98, armor: 1.25, drive: 'RWD', color: '#15161a', color2: '#b8b2a4',
    design: 'Coche funebre de los 60 con aletas traseras, negro brillante con cromados, trasera acristalada con ataud y cortinas, rejilla con costillas de acero, lanzas en los tapacubos, llamas fantasma sutiles en la pintura.',
  },
  {
    id: 'naufragio', name: 'EL NAUFRAGIO', driver: 'Capitán Percebe', playable: false, model: 'models/car_naufragio.glb',
    length: 5.3, width: 2.06, height: 2.1, alto: 2.65, wheelbase: 2.95, track: 1.74, axleOffset: 0.0, radiusF: 0.42, radiusR: 0.44, widthF: 0.32, widthR: 0.36,
    mass: 1850, power: 395, topSpeed: 55, grip: 0.98, armor: 1.3, drive: 'RWD', color: '#1c6e49', color2: '#f3efe2',
    design: 'Barca de pesca de madera montada sobre un chasis de camion: proa alta con ancla y arpon, casco de tablas con percebes en la obra viva, caseta de timonel, mastil con farol, chimenea de escape, redes y boyas por la borda, helice en la popa.',
  },
  {
    id: 'cepo', name: 'EL CEPO', driver: 'Agente Multa', playable: false, model: 'models/car_cepo.glb',
    length: 5.45, width: 2.14, height: 2.12, alto: 2.35, wheelbase: 3.2, track: 1.78, axleOffset: 0.05, radiusF: 0.44, radiusR: 0.44, widthF: 0.34, widthR: 0.38,
    mass: 2500, power: 465, topSpeed: 52, grip: 0.96, armor: 1.75, drive: 'RWD', color: '#f3c300', color2: '#17325f',
    design: 'Grua municipal de los 70 blindada: cabina chata y alta con rejas, puente de luces ambar, pluma de celosia con cable y gancho, plataforma con herramientas, cepos de rueda colgados a los lados, conos, y un ariete delantero con mandibulas de cepo.',
  },
];
export const carDef = (id) => CAR_DEFS.find((c) => c.id === id);
