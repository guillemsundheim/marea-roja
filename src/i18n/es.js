// Textos en español: el modelo. Si se añade una clave aquí, hay que añadirla en las demás lenguas (node tools/i18n_check.mjs).
// {x} son huecos que rellena el juego. Las etiquetas <i> y <br> se respetan.
export default {
  carga: {
    antiguo: 'Este navegador es demasiado antiguo para el juego. Actualiza el sistema o el navegador; en el iPhone hace falta iOS 16.4 o posterior.', // pantalla de carga, una línea por módulo
    inicio: 'Inflando flotadores', render: 'Encendiendo el sol', terrain: 'Extendiendo la arena', ocean: 'Llenando el mar', nubes: 'Llenando el valle de nubes', props: 'Plantando palmeras', fx: 'Cargando la pólvora',
    vehicles: 'Afilando parachoques', zombies: 'Despertando bañistas', game: 'Sobornando a los jueces', camRig: 'Colocando cámaras', ui: 'Pintando el marcador', audio: 'Afinando motores',
    gpu: 'Calentando la GPU', fin: '¡A jugar!', error: 'Error al arrancar: {error}. Toca la pantalla para volver a intentarlo.',
  },
  fallo: { // avisos de los que solo se sale recargando
    titulo: 'Nos hemos estrellado', recargar: 'Recargar',
    fisica: 'La física del juego ha fallado y la carrera no puede seguir. Recarga para volver al menú; tus ajustes y tus coches están guardados.',
    imagen: 'No se puede dibujar la imagen. Recarga para volver al menú; tus ajustes y tus coches están guardados.',
    gpu: 'El navegador ha perdido la tarjeta gráfica (suele pasar si otro programa la satura o se reinicia el controlador). Recarga para volver al menú.',
    red: 'No se han podido descargar los coches. Comprueba la conexión y recarga; tus ajustes y tus coches están guardados.',
    recuperando: 'La tarjeta gráfica se ha reiniciado. Recuperando la imagen…',
  },
  menu: {
    elegir: 'Elegir coche', mapa: 'Elegir mapa', rapida: 'Carrera rápida', ajustes: 'Ajustes', controles: 'Controles', donar: 'Cómprame una birra', volver: 'Volver',
    seguro: '¿Seguro? Pulsa otra vez',
    reparto: 'Marea <i>es</i>El Tiburón <i>con</i>Kahuna, Tía Chelo, Avi Quimet <i>y</i>Rita Revolts <i>y la aparición estelar de</i>Doctora Sal, Don Cucurucho, Capitán Percebe, Agente Multa <i>y el</i>Padre Marejada <i>cientos de</i>bañistas <i>sin seguro</i>', // reparto de cine: los nombres de los pilotos no se traducen; el del coche, sí
  },
  cortina: { titulo: 'Sube la marea', consejos: [
    'Un rival en el agua vale más que en la cuneta.',
    'Encadena golpes y atropellos: el multiplicador sube cada dos.',
    'Atropellar en pleno vuelo da más tiempo.',
    'Si un rival acaba antes que tú, destrózalo y la meta vuelve a ser tuya.',
    'Destroza a un rival y su coche aparecerá en tu garaje.',
    'Acelera justo antes del cero y saldrás con el nitro lleno.',
  ], // los que nombran teclas, aparte: con el dedo salen los de tactil
  teclado: [
    'Retroceso repara el coche a cambio de créditos.',
    'Con R te saca la grúa. También cobra.',
    'Mayús suelta el nitro. Derrapar lo recarga.',
  ],
  tactil: [
    'Toca la silueta de tu coche y lo arreglas a cambio de créditos.',
    'El gancho llama a la grúa. También cobra.',
    'La llama suelta el nitro. Derrapar lo recarga.',
  ] },
  garaje: {
    velocidad: 'Velocidad', empuje: 'Empuje', agarre: 'Agarre', blindaje: 'Blindaje', peso: 'Peso',
    piloto: 'Al volante, {piloto}', candado: 'Destrózalo y te lo quedas', correr: '¡A correr!', ajeno: 'Aún es de otro',
    pintura: 'Pintura', dificultad: 'Dificultad', vueltas: 'Vueltas',
  },
  pintura: { serie: 'De serie', sandia: 'Rojo sandía', turquesa: 'Turquesa de cala', sombrilla: 'Amarillo sombrilla', crema: 'Crema solar', petroleo: 'Petróleo', gamba: 'Gamba a la plancha' },
  dificultad: {
    facil: { nombre: 'Fácil', nota: 'Bandera verde. El reloj perdona y los rivales también.' },
    normal: { nombre: 'Normal', nota: 'Bandera amarilla. Hay que atropellar para llegar.' },
    salvaje: { nombre: 'Salvaje', nota: 'Bandera roja. Van a por ti y el reloj también.' },
  },
  coche: { // nombre: el del garaje y el que va pintado en la carrocería. lema: ficha del garaje. desguace: lo que se dice al destrozarlo
    tiburon: {
      nombre: 'EL TIBURÓN',
      lema: 'Muscle car con mandíbula de acero. Equilibrado y con muy mala leche.',
      historia: 'Nadie sabe su apellido. Llegó un agosto con la marea, aparcó en doble fila y no se ha vuelto a ir. Dice que los dientes del coche son de verdad.',
      desguace: 'Se quedó sin dientes',
    },
    ola: {
      nombre: 'OLA ASESINA',
      lema: 'Buggy de dunas. Ligero, salta como un delfín y vuela por la arena.',
      historia: 'Fue monitor de surf hasta que se acabaron los alumnos. Entrena saltando chiringuitos y frena, si acaso, con la tabla.',
      desguace: 'Se le acabó la ola',
    },
    rompeolas: {
      nombre: 'ROMPEOLAS',
      lema: 'Pickup blindada con pala. Lenta, pesada y casi indestructible.',
      historia: 'Cuarenta veranos plantando la sombrilla a las seis de la mañana. Este año los muertos le han quitado el sitio. Error suyo.',
      desguace: 'Le han quitado la sombrilla',
    },
    medusa: {
      nombre: 'MEDUSA',
      lema: 'Deportivo en cuña, rapidísimo y frágil.',
      historia: 'Bióloga marina. Avisó de lo que había en el agua y nadie la escuchó. Ahora corre para no tener que decir «os lo dije».',
      desguace: 'Ya no pica',
    },
    heladero: {
      nombre: 'EL HELADERO',
      lema: 'Furgoneta de helados con cucurucho-ariete. Nadie quiere de vainilla.',
      historia: 'Sus helados fueron los primeros en llevar algas de la bahía. No admite preguntas ni devoluciones.',
      desguace: 'Hoy no hay de vainilla',
    },
    sepulturero: {
      nombre: 'SEPULTURERO',
      lema: 'Coche fúnebre trucado. Recoge lo que atropella.',
      historia: 'El único del pueblo que ha hecho buena temporada. Atropella, bendice, cobra y vuelve a por más.',
      desguace: 'Entierro propio, servicio incluido',
    },
    sardina: {
      nombre: 'LA SARDINA',
      lema: 'Utilitario de playa con motor de avioneta. Diminuto, nervioso y de hojalata.',
      historia: 'Lleva sesenta veranos haciendo la misma ruta con la nevera en la baca. Antes le pitaban por ir despacio. Ya no queda nadie que le pite.',
      desguace: 'De vuelta a la lata',
    },
    tramontana: {
      nombre: 'TRAMONTANA',
      lema: 'Compacto de rallies con tracción total. Muerde las curvas y escupe fuego al frenar.',
      historia: 'Perdió al copiloto en la tercera curva y no volvió a por él: iba con buen tiempo. Desde entonces se canta las notas ella sola.',
      desguace: 'Se quedó sin curvas',
    },
    naufragio: {
      nombre: 'EL NAUFRAGIO',
      lema: 'Barca de pesca con ruedas, ancla y muy poca prisa por volver al mar.',
      historia: 'Se hundió tres veces el mismo verano. A la tercera le puso ruedas. Ahora pesca en tierra, que pican más.',
      desguace: 'Hundido por cuarta vez',
    },
    cepo: {
      nombre: 'EL CEPO',
      lema: 'Grúa municipal blindada. Pesa, empuja y siempre cobra el enganche.',
      historia: 'Sigue poniendo multas aunque no quede quien las pague. Su récord son cuarenta y dos coches retirados en una tarde, tres de ellos en marcha.',
      desguace: 'Se lo llevó la grúa',
    },
  },
  rotulo: { // pintado en las carrocerías: se encoge para caber donde va el original, así que mejor corto. Los nombres de pilotos no se traducen
    cebo: 'CEBO RACING', salmuera: 'SALMUERA 40W', // tiburón
    aloha: '¡ALOHA!', // ola
    chelo: 'CHELO E HIJOS', oficio: 'DERRIBOS · MUDANZAS · VENGANZAS', pasaran: 'NO PASARÁN', aparta: 'APARTA', nino: 'NIÑO', // rompeolas
    lab: 'LAB. SAL', // medusa
    eternidad: 'HELADOS PARA TODA LA ETERNIDAD', helados: 'Helados', autor: 'DE AUTOR MATERIAL', sabores: 'VAINILLA · CALAVERA · SAL · HÍGADO', polo: 'POLO 50', fiamos: 'NO FIAMOS · NO DEVOLVEMOS DEDOS', llorar: 'PROHIBIDO LLORAR', sonrie: 'SONRÍE', vainilla: '¿DE VAINILLA?', yaNo: 'YA NO', fresquito: '¡QUÉ FRESQUITO!', // heladero
    pompas: 'POMPAS Y CIRCUNSTANCIAS', // sepulturero
    aceite: 'EN ACEITE DE MOTOR', falta: '¿FALTA MUCHO?', // sardina
    notas: 'IZQUIERDA 3 · ZOMBI · DERECHA 2', copiloto: 'COPILOTO: SE BUSCA', // tramontana
    pescado: 'PESCADO FRESCO (DE AYER)', agua: 'HOMBRE AL AGUA', // naufragio
    municipal: 'GRÚA MUNICIPAL', retirado: 'SE LO LLEVA LA GRÚA', pague: 'PAGUE AQUÍ', // cepo
  },
  ajustes: {
    titulo: 'Ajustes', bajada: 'Se guardan solos, como la arena en el bañador.', idioma: 'Idioma',
    calidad: 'Calidad', movil: 'Móvil', baja: 'Baja', media: 'Media', alta: 'Alta', ultra: 'Ultra',
    volumen: 'Volumen', musica: 'Música', efectos: 'Efectos', giro: 'Giro del volante', marcador: 'Tamaño marcador',
  },
  controles: {
    titulo: 'Controles', bajada: 'El tiempo se acaba. Se gana atropellando, golpeando y pasando controles. También valen las flechas.', teclado: 'Teclado', mando: 'Mando',
    acelerar: 'Acelerar y frenar', girar: 'Girar', manual: 'Freno de mano', nitro: 'Nitro', reparar: 'Reparar (cuesta)', grua: 'Grúa (cuesta)', atras: 'Mirar atrás',
    camara: 'Cambiar cámara', claxon: 'Claxon', mapa: 'Mapa entero', esconder: 'Esconder marcador', pausa: 'Pausa',
  },
  tecla: { // rótulos cortos de teclas y botones del mando
    espacio: 'Espacio', mayus: 'Mayús', retroceso: 'Retroceso', stickIzq: 'Stick izq.', stickDer: 'Stick der.', atras: 'Atrás', menu: 'Menú',
  },
  tactil: { // mandos en pantalla (movil). gas, freno, derrape y toca van dentro de los botones
    bajada: 'El tiempo se acaba. Se gana atropellando, golpeando y pasando controles.', desliza: 'Desliza para girar', gas: 'Gas', freno: 'Freno', derrape: 'Derrape', toca: 'Toca',
    gira: 'Gira la pantalla', giraSub: 'Se conduce en horizontal.',
    girar: 'Girar: desliza el pulgar', acelera: 'Acelerar', frena: 'Frenar y marcha atrás', nitro: 'Nitro (ya acelera solo)', derrapa: 'Derrapar', repara: 'Reparar (cuesta)', camara: 'Cámara. Mantén: mirar atrás', mapa: 'Toca el mapa y lo ves entero',
    truco: 'Sin levantar el dedo del gas, llévalo a la llama o al derrape.', inicio: 'Para verlo a pantalla completa: Compartir y Añadir a pantalla de inicio.',
  },
  pausa: {
    titulo: 'Bandera<br>roja', bajada: 'Carrera en pausa. Los zombis esperan, que tienen tiempo.',
    seguir: 'Seguir', reiniciar: 'Empezar de nuevo', abandonar: 'Abandonar',
  },
  cuenta: { // resultados: la cuenta de un chiringuito
    local: 'Chiringuito La Resaca', mesa: 'Mesa {puesto}. {dificultad}, {vueltas}.', vuelta1: '1 vuelta', vueltasN: '{n} vueltas',
    banistas: 'Bañistas {n} de {total}', rivales: 'rivales {n} de {total}', // van seguidos: "Bañistas 3 de 340, rivales 1 de 5."
    bote: 'Bote de salida', atropellos: 'Atropellos', golpes: 'Golpes a rivales', desguaces: 'Desguaces', vuelos: 'Vuelos y derrapes', combos: 'Combos', mejorCombo: 'el mejor, de {n}',
    varios: 'Varios y propinas', premio: 'Premio', taller: 'Taller y grúa', total: 'Total', pagado: 'Pagado', moroso: 'Moroso',
    tiempo: 'Tiempo', rapida: 'Vuelta rápida', ninguna: 'ninguna', punta: 'Velocidad punta', record: 'Récord de vuelta', porHacer: 'por hacer', vuelo: 'Mayor vuelo', derrape: 'Mayor derrape',
    recCarrera: 'Récord de carrera', recVuelta: 'Récord de vuelta', recCreditos: 'Récord de créditos', tuyo: '{coche}, a tu garaje',
    otra: 'Otra ronda', garaje: 'Garaje', menu: 'Menú',
  },
  hud: {
    vuelta: 'Vuelta {n} de {total}', contraria: 'Dirección contraria', destrozado: 'Coche destrozado', repararlo: 'Repararlo', reparar: 'Reparar {coste}', ya: '¡Písale!', seguidos: '{golpe}  {n} seguidos',
  },
  aviso: { // rótulos grandes (cortos) y su línea de debajo ("...Sub")
    tu: 'Tú', ganado: 'Has ganado', perdido: 'Has perdido',
    ultima: 'Última vuelta', vuelta: 'Vuelta {n}', mejorVuelta: '{tiempo}, tu mejor vuelta',
    atajo: 'Atajo', atajoSub: 'Vale, pero ese control no da tiempo', saltado: 'Te has saltado controles', saltadoSub: 'Vuelve al último o pulsa R', saltadoToca: 'Vuelve al último o toca el gancho',
    tambien: '{piloto} también', tambienSub: 'Han terminado {n}', termina: '{piloto} ha terminado', terminaSub: 'Destroza su coche antes de tu meta y ganas tú',
    blanca: 'Sin blanca', blancaSub: 'El chapista no fía. Atropella a alguien', cinta: 'Apaño con cinta', chapa: 'Chapa y pintura', chapaSub: '-{coste} créditos. La próxima saldrá más cara',
    resucitado: 'Resucitado', resucitadoSub: 'Como los bañistas, pero con seguro', grua: 'Grúa', gruaSub: '-{coste} créditos', gruaGratis: 'Por esta vez, gratis',
    salida: 'Salida perfecta', salidaSub: 'Depósito de nitro lleno  +500', quedaUno: 'Queda uno', quedaUnoSub: 'El último apaga la sombrilla', quedan: 'Quedan {n}', quedanSub: 'Bañistas en pie',
    combo: 'Combo de {n}', comboSub: 'Más {n} créditos por no saber parar', sinCoche: '{piloto} se queda sin coche', sinCocheSub: 'Y tú sin cobrarlo', desguace: '{piloto}, al desguace',
    cosasRotas: '{n} cosas rotas', enAire: '{s} s en el aire', blando: 'Aterrizaje blando', colchoneta: '1 colchoneta', colchonetas: '{n} colchonetas', deLado: '{m} m de lado', bano: '{piloto} se da un baño', despenado: '{piloto} ataja por el barranco',
  },
  golpe: { // etiqueta corta del combo en marcha
    atropello: 'Atropello', enVuelo: 'Atropello en vuelo', pisoton: 'Pisotón', granizado: 'Granizado', reves: 'Marcha atrás', deLado: 'De lado', nitro: 'Con nitro', fondo: 'A toda máquina', remojo: 'En remojo',
    doble: 'Doble', triple: 'Triple', multiple: 'Múltiple ×{n}', golpe: 'Golpe', golpazo: 'Golpazo', aereo: 'Golpe aéreo', desguace: 'Desguace', pieza: 'Pieza suelta', destrozo: 'Destrozo',
    vuelo: 'Vuelo', blando: 'Vuelo con aterrizaje blando', derrape: 'Derrape', agua: 'Al agua', abismo: 'Al barranco',
  },
  bidon: { // potenciadores: el nombre va pintado en el bidón, así que corto
    tiempo: { nombre: 'Horas extra', nota: '+20 segundos' },
    creditos: { nombre: 'Propina', nota: '+1.500 créditos' },
    nitro: { nombre: 'Gasolina de verbena', nota: 'Nitro sin fondo' },
    reparacion: { nombre: 'Chapista exprés', nota: 'Coche como nuevo' },
    congelados: { nombre: 'Corte de digestión', nota: 'Bañistas congelados' },
    gigante: { nombre: 'Paella para seis', nota: 'Coche gigante, masa por tres' },
    agarre: { nombre: 'Ruedas de pulpo', nota: 'Agarre infinito' },
    lunar: { nombre: 'Día de levitación', nota: 'Gravedad lunar' },
    onda: { nombre: 'Bomba en la piscina', nota: 'Todo lo que te rodea, a volar' },
    explosivos: { nombre: 'Bañistas de feria', nota: 'Los atropellados explotan' },
    frenos: { nombre: 'Frenos de mantequilla', nota: 'Suerte en la próxima curva' },
    resaca: { nombre: 'Resaca', nota: 'El volante va por libre' },
  },
  final: { // cómo acaba la carrera
    vueltas: { title: 'Primero en la meta', lines: ['Has ganado una carrera. Con lo fácil que era quedarse en la toalla.', 'Trofeo: una sombrilla rota y el odio de cinco pilotos.', 'El primero en llegar y el último que querrían ver en la playa.'] },
    destruccion: { title: 'Desguace total', lines: ['Cinco rivales, cero coches. La grúa trabaja a destajo.', 'No has corrido mucho, pero ya no corre nadie más.', 'El taller del pueblo te manda una cesta de fruta.'] },
    exterminio: { title: 'Playa desierta', lines: ['Ni un bañista. Por fin se puede poner la toalla donde uno quiera.', 'El ayuntamiento agradece la limpieza. No preguntará cómo.', 'Playa galardonada con la bandera roja, muy roja.'] },
    tiempo: { title: 'Se acabó el tiempo', lines: ['Atropellar a alguien de vez en cuando ayuda, que lo sepas.', 'Ha subido la marea y te ha pillado con el motor caliente.', 'El reloj también era un zombi: no se paraba nunca.'] },
    desguace: { title: 'Siniestro total', lines: ['Tu coche ya es un arrecife artificial.', 'Los peces te lo agradecen. Tu seguro, no.', 'Sin créditos no hay chapista. Es la ley de la costa.'] },
    puesto: { title: 'Tarde y con arena', lines: ['Alguien llegó antes. Haberlo destrozado.', 'Has terminado, que ya es más que la mayoría de los bañistas.', 'Te han quitado el sitio en primera línea de playa.'] },
  },
  frases: { // guasa: se saca una al azar de la baraja que toque
    kill: ['Toalla libre', 'Sin hacer la digestión', 'Este ya no se baña', 'Operación bikini terminada', 'El factor 50 no bastaba', 'Uno menos en la cola del chiringuito', 'Fin de la siesta', 'Bien de sal', 'Vuelta y vuelta', 'Se le ha hecho tarde', 'Recuerdo de la costa', 'Souvenir de parabrisas', 'Le has quitado la arena', 'Check-out anticipado'],
    air: ['Ha llovido coche', 'Muerte caída del cielo', 'Aterrizaje de emergencia', 'Ni lo vio ni lo olió', 'Llegada sin escalas'],
    reverse: ['Perdón, no miraba', 'Pip, pip, pip', 'Marcha atrás, sin remordimientos', 'Aparcado en batería', 'Por el retrovisor se veía más lejos'],
    drift: ['De lado también cuenta', 'Rebañando el plato', 'Barrido de playa', 'Fregona industrial', 'Untado en el asfalto'],
    fast: ['No lo ha visto ni venir', 'Exprés, para llevar', 'Lo han oído en el pueblo de al lado', 'Pulverizado'],
    slow: ['Con cariño', 'Despacito y buena letra', 'Sin prisa pero sin pausa', 'Masaje de rodillo'],
    nitro: ['Muy hecho', 'A la barbacoa', 'Vuelta y vuelta en un segundo'],
    wet: ['Remojado y servido', 'Carne de pulpo', 'Se lo lleva la corriente'],
    giant: ['Talla XXL', 'Ni ha notado el bache', 'Pisado, no atropellado'],
    frozen: ['Polo de carne', 'Servido bien frío', 'Granizado'],
    two: ['Oferta de verano: dos por uno', 'Pareja de hecho, y deshecha', 'Doblete'],
    three: ['Familia numerosa', 'Grupo reducido', 'Trío en la orilla'],
    many: ['Se ha caído el autobús entero', 'Playa privada', 'Aforo completo', 'Excursión cancelada'],
    duck: ['Patito al agua', 'Cuac', 'Flotaba mejor antes', 'Pinchazo de flotador'],
    surfer: ['Última ola', 'Se comió la tabla', 'Tubo perfecto'],
    lifeguard: ['Socorro para el socorrista', 'Bandera a media asta', 'Hoy no vigila nadie'],
    diver: ['Se quedó sin aire', 'Inmersión en asfalto'],
    granny: ['Hoy no hay partida de cartas', 'Se acabó hacer ganchillo'],
    hiker: ['Mochila sin dueño', 'Hizo cumbre: la del capó', 'Etapa neutralizada'],
    mushroom: ['Hoy la seta era él', 'Cesta llena', 'Níscalo a la plancha'],
    climber: ['Se rompió la cuerda', 'Vía abierta', 'Rápel sin cuerda'],
    hat: ['Quitarse el sombrero, y lo de debajo', 'La pamela ha quedado bien'],
    icecream: ['Cucurucho de carne', 'Hoy no hay helados', 'Dos bolas y un parachoques'],
    big: ['Siesta eterna', 'Buen badén', 'Con el estómago lleno, mal asunto'],
    crash: ['Parte amistoso', 'Chapa y pintura', 'Eso no lo cubre el seguro', 'Beso de parachoques', 'Se intercambian datos', 'Le has cambiado el diseño'],
    crashBig: ['Siniestro casi total', 'Le duele hasta al mecánico', 'Acordeón', 'Reforma integral'],
    crashAir: ['Aparcado encima', 'Lucha libre', 'Desde la tercera cuerda'],
    sea: ['¡Al agua, patos!', '¡Bautizo de mar!', '¡Hombre al agua, coche también!', '¡Cocido marinero!'],
    abismo: ['¡Vuelo sin motor!', '¡Bajada directa!', '¡Barranquismo exprés!', '¡Cuidado abajo!'],
    caida: ['Atajo no homologado', 'Esa curva iba en serio', 'Vistas sí, carretera no', 'El mapa decía a la izquierda'], // barranco: cae un rival, cae el jugador
    prop: ['Reforma del chiringuito', 'Mobiliario urbano: cero', 'Obras en el paseo', 'Que lo pague el ayuntamiento'],
    air1: ['Buen bache', 'Tren de aterrizaje fuera'], air2: ['Vuelo chárter', 'Con vistas al mar'], air3: ['Gaviota honorífica', 'Torre de control, conteste'],
    drift1: ['Derrape de feria', 'Goma para todos'], drift2: ['Patinaje artístico', 'Un 9,8 del jurado'],
    position: ['Aparta, que quemo', 'Por la izquierda y sin intermitente', 'Adelantamiento de libro prohibido'],
  },
  mapas: { // textos: lo que cambia al jugar en ese mapa, con las mismas claves de arriba; { 1: ... } sobre una lista cambia solo esa frase
    titulo: '¿Mar o montaña?', bajada: 'Zombis hay en los dos sitios. Solo cambian las vistas.',
    largo: 'Vuelta de {km} km', garaje: 'Al garaje', ir: 'Vamos a {mapa}',
    nota: 'Para cambiar de mapa hay que volver a cargar el juego: unos segundos.',
    rescate: '{mapa} no ha podido arrancar en este aparato. De momento, {otro}.',
    sitges: { nombre: 'Sitges', lema: 'Paseo, playa e iglesia al borde del mar. Quien no corre, nada.' },
    montserrat: {
      nombre: 'Montserrat',
      lema: 'Monasterio, agujas de piedra y curvas sin arcén. Aquí no se ahoga nadie: se despeña.',
      textos: {
        menu: { reparto: 'Marea <i>es</i>El Tiburón <i>con</i>Kahuna, Tía Chelo, Avi Quimet <i>y</i>Rita Revolts <i>y la aparición estelar de</i>Doctora Sal, Don Cucurucho, Capitán Percebe, Agente Multa <i>y el</i>Padre Marejada <i>cientos de</i>excursionistas <i>sin seguro</i>' },
        carga: { inicio: 'Llenando cantimploras', terrain: 'Sacando punta a las agujas', props: 'Plantando encinas', zombies: 'Despertando excursionistas' },
        ajustes: { bajada: 'Se guardan solos, como el barro en las botas.' },
        cortina: { consejos: { 0: 'Un rival en el barranco vale más que en la cuneta.' } },
        cuenta: { local: 'Cantina La Última Curva', banistas: 'Excursionistas {n} de {total}' },
        aviso: { resucitadoSub: 'Como los excursionistas, pero con seguro', quedaUnoSub: 'El último apaga la linterna', quedanSub: 'Excursionistas en pie' },
        final: {
          vueltas: { lines: ['Has ganado una carrera. Con lo fácil que era subir en cremallera.', 'Trofeo: un bastón roto y el odio de cinco pilotos.', 'El primero en llegar y el último que querrían encontrarse en el sendero.'] },
          exterminio: { title: 'Montaña desierta', lines: ['Ni un excursionista. Por fin se oye el silencio que anunciaban.', 'El parque natural agradece la limpieza. No preguntará cómo.', 'Hoy no hay cola ni para el funicular.'] },
          tiempo: { lines: { 1: 'Ha bajado la niebla y te ha pillado con el motor caliente.' } },
          desguace: { lines: ['Tu coche ya forma parte del conglomerado.', 'Las cabras te lo agradecen. Tu seguro, no.', 'Sin créditos no hay chapista. Es la ley de la montaña.'] },
          puesto: { title: 'Tarde y con agujetas', lines: { 1: 'Has terminado, que ya es más que la mayoría de los excursionistas.', 2: 'Te han quitado el sitio en el mirador.' } },
        },
        frases: {
          kill: ['Fin de la excursión', 'Este ya no baja andando', 'Se ha salido del sendero', 'Bocadillo sin dueño', 'Las botas eran nuevas', 'Cima alcanzada, más o menos', 'No llevaba casco', 'Descenso rápido', 'Uno menos en la cola del cremallera', 'Se le ha hecho tarde', 'Souvenir de parabrisas', 'Ruta circular terminada'],
          drift: { 2: 'Barrido de montaña' },
          air2: { 1: 'Con vistas al valle' },
          prop: ['Reforma del mirador', 'Mobiliario urbano: cero', 'Obras en la carretera', 'Que lo pague el parque natural'],
          three: { 2: 'Trío en el mirador' },
          many: { 1: 'Montaña privada' },
          air3: { 0: 'Cabra montesa honorífica' },
        },
        bidon: { congelados: { nota: 'Excursionistas congelados' }, explosivos: { nombre: 'Excursión con traca', nota: 'Los atropellados explotan' } },
      },
    },
  },
};
