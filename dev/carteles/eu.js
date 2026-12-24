// Textos de los carteles del decorado (eu). No los carga el juego: van pintados en public/models/props/{signs,deco}*.webp.
// Tras cambiar algo: python tools/blender/props_atlas.py eu
export default {
  vampiro: "OSABA BANPIRO", cremaVampiro: "«OSABA BANPIRO» EGUZKI-KREMA", muerto: "Hilda bazaude ere,", noSeNote: "ez dadila igar.", factor: "FAKTOREA",
  lazaro: "LAZAROENEA", arroces: "Hilak pizteko arrozak", carne: "200 M-RA · HARAGI FRESKOA (EZ GALDETU)",
  desguaces: "TXATARTEGIA", abrazo: "BESARKADA", encima: "Zure autoa erosten dugu, GAINEAN duzula",
  helados: "IZOZKIAK", suspiro: "AZKEN HATSA", sabores: "Zaporeak: marrubia, kokoa eta damua",
  natacion: "IGERIKETA ESKOLA", fondo: "«HONDORAINO»", quejas: "Ikasleen % 98k ez du kexarik jarri",
  patrocina: "BABESLE OFIZIALA", funeraria: "EHORZTETXEA", calma: "ITSASO BAREA", copiloto: "Gaur 2×1. Ekarri zure kopilotua.",
  premio: "SARI NAGUSIA", entrada: "SARRERA DOAN · IRTEERA BERMERIK GABE",
  discoteca: "DISKOTEKA", rigor: "RIGOR MORTIS", mueve: "Hemen ez da inor mugitzen",
  chiringuito: "TXIRINGITOA", bano: "Azken Bainua", meta: "HELMUGA",
  camiseta: "SOROSLEA", // la del socorrista; la bandeja del heladero usa helados (tools/blender/zombie_ropa.py)
  tiendas: [
    "«BOST AXOLA» FARMAZIA", "HERRENA TABERNA", "LOLA OROIGARRIAK",
    "MATXETE ILE-APAINDEGIA", "HILONDO HOTELA ★★", "OGI-MAMIA OKINDEGIA",
    "SURFA ETA MARRAZOAK", "PACO JANARI-DENDA", "OLATUA OSTATUA",
    "ORAINDIK BIZIRIK ARRANDEGIA", "ESTANKOA", "MIRAMAR ETA KORRI HOTELA",
  ],
  menu: [
    "MENUA", "Garunak  8 €", "Hatzak  6 €", "Ura 14 €",
  ],
  grada: [
    "NI HARRAPATU, NI!", "AMA, TELEBISTAN NAGO",
  ],
  cierres: [
    "GATZA BAI", "GARUNAK EZ", "ITXITA", "heriotzagatik (batzuk)", "ESKUALDATZEN DA", "(bezeroak barne)",
  ],
  pancartas: [
    "ZARATA GEHIAGO!", "GARUNAK BAI", "KAIXO, AMA", "ZAPALDU",
    "HEMENDIK EZ NOA", "JO BEHINGOZ!", "GORA UDA", "BESTE BAT!",
  ],
};
