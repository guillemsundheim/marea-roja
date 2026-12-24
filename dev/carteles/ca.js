// Textos de los carteles del decorado (ca). No los carga el juego: van pintados en public/models/props/{signs,deco}*.webp.
// Tras cambiar algo: python tools/blender/props_atlas.py ca
export default {
  vampiro: "ONCLE VAMPIR", cremaVampiro: "CREMA SOLAR «ONCLE VAMPIR»", muerto: "Si ja ets mort,", noSeNote: "que no se't noti.", factor: "FACTOR",
  lazaro: "CASA LLÀTZER", arroces: "Arrossos que ressusciten", carne: "A 200 M · CARN FRESCA (NO PREGUNTEU)",
  desguaces: "FERRALLA", abrazo: "L'ABRAÇADA", encima: "Li comprem el cotxe amb vostè A SOTA",
  helados: "GELATS", suspiro: "L'ÚLTIM SOSPIR", sabores: "Gustos: maduixa, coco i penediment",
  natacion: "ESCOLA DE NATACIÓ", fondo: "«FINS AL FONS»", quejas: "El 98 % dels alumnes no s'ha queixat",
  patrocina: "PATROCINADOR OFICIAL", funeraria: "FUNERÀRIA", calma: "MAR EN CALMA", copiloto: "Avui 2×1. Porti el copilot.",
  premio: "GRAN PREMI", entrada: "ENTRADA LLIURE · SORTIDA NO GARANTIDA",
  discoteca: "DISCOTECA", rigor: "RIGOR MORTIS", mueve: "Aquí no es mou ningú",
  chiringuito: "GUINGUETA", bano: "L'Últim Bany", meta: "META",
  camiseta: "SOCORRISTA", // la del socorrista; la bandeja del heladero usa helados (tools/blender/zombie_ropa.py)
  tiendas: [
    "FARMÀCIA «TANT SE VAL»", "BAR EL COIX", "SOUVENIRS LOLA",
    "PERRUQUERIA A MATXET", "HOTEL BONAMORT ★★", "FLECA LA MOLLA",
    "SURF I TAURONS", "QUEVIURES PACO", "HOSTAL L'ONADA",
    "PEIXATERIA ENCARA ES MOU", "ESTANC", "HOTEL MIRAMAR I CORRE",
  ],
  menu: [
    "MENÚ", "Cervell 8 €", "Dits  6 €", "Aigua 14 €",
  ],
  grada: [
    "ATROPELLA'M A MI!", "MAMA, SURTO A LA TELE",
  ],
  cierres: [
    "MÉS SAL", "MENYS CERVELL", "TANCAT", "per defunció (diverses)", "ES TRASPASSA", "(amb clients a dins)",
  ],
  pancartas: [
    "MÉS SOROLL!", "CERVELLS SÍ", "HOLA, MAMA", "A TOT GAS",
    "AQUÍ EM QUEDO", "XOCA JA!", "VISCA L'ESTIU", "UNA VOLTA MÉS",
  ],
};
