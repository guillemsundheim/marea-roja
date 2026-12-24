// Textos de los carteles del decorado (en). No los carga el juego: van pintados en public/models/props/{signs,deco}*.webp.
// Tras cambiar algo: python tools/blender/props_atlas.py en
export default {
  vampiro: "UNCLE VAMPIRE", cremaVampiro: "“UNCLE VAMPIRE” SUN CREAM", muerto: "If you're already dead,", noSeNote: "don't let it show.", factor: "FACTOR",
  lazaro: "CASA LAZARUS", arroces: "Paella to raise the dead", carne: "200 M · FRESH MEAT (DON'T ASK)",
  desguaces: "SCRAPYARD", abrazo: "THE BEAR HUG", encima: "We'll take that car OFF YOUR CHEST",
  helados: "ICE CREAM", suspiro: "THE LAST GASP", sabores: "Flavours: strawberry, coconut and regret",
  natacion: "SWIMMING SCHOOL", fondo: "“SINK OR SWIM”", quejas: "98% of pupils never complained",
  patrocina: "OFFICIAL SPONSOR", funeraria: "UNDERTAKERS", calma: "CALM SEAS", copiloto: "2 for 1 today. Bring your co-driver.",
  premio: "GRAND PRIX", entrada: "FREE ENTRY · EXIT NOT GUARANTEED",
  discoteca: "NIGHTCLUB", rigor: "RIGOR MORTIS", mueve: "Nobody moves a muscle",
  chiringuito: "BEACH BAR", bano: "The Last Dip", meta: "FINISH",
  camiseta: "LIFEGUARD", // la del socorrista; la bandeja del heladero usa helados (tools/blender/zombie_ropa.py)
  tiendas: [
    "“WHO CARES?” PHARMACY", "THE LIMP INN", "LOLA'S SOUVENIRS",
    "MACHETE HAIRCUTS", "DEAD GOOD HOTEL ★★", "CRUMBS BAKERY",
    "SURF & SHARKS", "PACO'S GROCERIES", "THE WAVE B&B",
    "FRESH FISH, STILL MOVING", "TOBACCO", "SEA VIEW HOTEL. NOW RUN",
  ],
  menu: [
    "MENU", "Brains  8 €", "Fingers 6 €", "Water 14 €",
  ],
  grada: [
    "RUN ME OVER NEXT!", "MUM, I'M ON THE TELLY",
  ],
  cierres: [
    "MORE BRINE", "LESS BRAIN", "CLOSED", "due to bereavement (several)", "FOR SALE", "(customers included)",
  ],
  pancartas: [
    "LOUDER!", "YES TO BRAINS", "HELLO MUM", "FLOOR IT",
    "I'M STAYING PUT", "JUST CRASH!", "LONG LIVE SUMMER", "ONE MORE LAP",
  ],
};
