// Textos de los carteles del decorado (gl). No los carga el juego: van pintados en public/models/props/{signs,deco}*.webp.
// Tras cambiar algo: python tools/blender/props_atlas.py gl
export default {
  vampiro: "TÍO VAMPIRO", cremaVampiro: "CREMA SOLAR «TÍO VAMPIRO»", muerto: "Se xa estás morto,", noSeNote: "que non se che note.", factor: "FACTOR",
  lazaro: "CASA LÁZARO", arroces: "Arroces que resucitan", carne: "A 200 M · CARNE FRESCA (NON PREGUNTE)",
  desguaces: "CHATARRAS", abrazo: "O ABRAZO", encima: "Mercamos o seu coche ENRIBA de vostede",
  helados: "XEADOS", suspiro: "O DERRADEIRO SUSPIRO", sabores: "Sabores: amorodo, coco e arrepentimento",
  natacion: "ESCOLA DE NATACIÓN", fondo: "«ATA O FONDO»", quejas: "O 98 % dos alumnos non se queixou",
  patrocina: "PATROCINADOR OFICIAL", funeraria: "FUNERARIA", calma: "MAR EN CALMA", copiloto: "Hoxe 2×1. Traia o seu copiloto.",
  premio: "GRAN PREMIO", entrada: "ENTRADA LIBRE · SAÍDA NON GARANTIDA",
  discoteca: "DISCOTECA", rigor: "RIGOR MORTIS", mueve: "Aquí non se move ninguén",
  chiringuito: "CHIRINGUITO", bano: "O Último Baño", meta: "META",
  camiseta: "SOCORRISTA", // la del socorrista; la bandeja del heladero usa helados (tools/blender/zombie_ropa.py)
  tiendas: [
    "FARMACIA «TANTO TEN»", "BAR O COXO", "RECORDOS LOLA",
    "PEITEADOS A MACHETE", "HOTEL BOAMORTE ★★", "PANADERÍA O MIOLO",
    "SURF E TIBURÓNS", "ULTRAMARINOS PACO", "HOSTAL A ONDA",
    "PEIXERÍA AÍNDA SE MOVE", "ESTANCO", "HOTEL MIRAMAR E CORRA",
  ],
  menu: [
    "MENÚ", "Miolos  8 €", "Dedos  6 €", "Auga 14 €",
  ],
  grada: [
    "ATROPÉLAME A MIN!", "MAMÁ, SAIO NA TELE",
  ],
  cierres: [
    "MÁIS SAL", "MENOS MIOLOS", "PECHADO", "por defunción (varias)", "TRASPÁSASE", "(con clientes dentro)",
  ],
  pancartas: [
    "MÁIS RUÍDO!", "CEREBROS SI", "OLA MAMÁ", "PÍSALLE",
    "EU QUEDO AQUÍ", "CHOCA XA!", "VIVA O VERÁN", "OUTRA VOLTA",
  ],
};
