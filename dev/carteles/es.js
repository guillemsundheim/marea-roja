// Textos de los carteles del decorado (es). No los carga el juego: van pintados en public/models/props/{signs,deco}*.webp.
// Tras cambiar algo: python tools/blender/props_atlas.py es
export default {
  vampiro: "TÍO VAMPIRO", cremaVampiro: "CREMA SOLAR «TÍO VAMPIRO»", muerto: "Si ya estás muerto,", noSeNote: "que no se te note.", factor: "FACTOR",
  lazaro: "CASA LÁZARO", arroces: "Arroces que resucitan", carne: "A 200 M · CARNE FRESCA (NO PREGUNTE)",
  desguaces: "DESGUACES", abrazo: "EL ABRAZO", encima: "Compramos su coche ENCIMA de usted",
  helados: "HELADOS", suspiro: "EL ÚLTIMO SUSPIRO", sabores: "Sabores: fresa, coco y arrepentimiento",
  natacion: "ESCUELA DE NATACIÓN", fondo: "«HASTA EL FONDO»", quejas: "98 % de alumnos no presentó quejas",
  patrocina: "PATROCINADOR OFICIAL", funeraria: "FUNERARIA", calma: "MAR EN CALMA", copiloto: "Hoy 2×1. Traiga a su copiloto.",
  premio: "GRAN PREMIO", entrada: "ENTRADA LIBRE · SALIDA NO GARANTIZADA",
  discoteca: "DISCOTECA", rigor: "RIGOR MORTIS", mueve: "Aquí no se mueve nadie",
  chiringuito: "CHIRINGUITO", bano: "El Último Baño", meta: "META",
  camiseta: "SOCORRISTA", // la del socorrista; la bandeja del heladero usa helados (tools/blender/zombie_ropa.py)
  tiendas: [
    "FARMACIA «QUÉ MÁS DA»", "BAR EL COJO", "SOUVENIRS LOLA",
    "PELUQUERÍA A MACHETE", "HOTEL BUENMUERTO ★★", "PANADERÍA LA MIGA",
    "SURF Y TIBURONES", "ULTRAMARINOS PACO", "HOSTAL LA OLA",
    "PESCADERÍA AÚN SE MUEVE", "ESTANCO", "HOTEL MIRAMAR Y CORRA",
  ],
  menu: [
    "MENÚ", "Sesos  8 €", "Dedos  6 €", "Agua 14 €",
  ],
  grada: [
    "¡ATROPÉLLAME A MÍ!", "MAMÁ, SALGO EN LA TELE",
  ],
  cierres: [
    "MÁS SAL", "MENOS SESOS", "CERRADO", "por defunción (varias)", "SE TRASPASA", "(con clientes dentro)",
  ],
  pancartas: [
    "¡MÁS RUIDO!", "CEREBROS SÍ", "HOLA MAMÁ", "PÍSALE",
    "AQUÍ ME QUEDO", "¡CHOCA YA!", "VIVA EL VERANO", "OTRA VUELTA",
  ],
};
