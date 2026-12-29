// Ficheros de modelos (public/models/props/*.glb) que usa cada mapa. Lo leen assets.js y core/preload.js: sin imports pesados.
const COMUNES = ['vegetation', 'street', 'buildings', 'crowd'];
export const GRUPOS = {
  sitges: [...COMUNES, 'beach', 'hitos', 'sitges_esglesia', 'sitges_maricel', 'sitges_vila'],
  montserrat: [...COMUNES, 'beach', 'montserrat_monestir', 'montserrat_recinte', 'montserrat_fites', 'montserrat_bosc'],
  nuria: ['street', 'crowd_neu', 'nuria_santuari', 'nuria_fites', 'nuria_poble', 'nuria_bosc'],
  tarragona: [...COMUNES, 'beach', 'montserrat_bosc', 'tarragona_via', 'tarragona_fites', 'tarragona_ciutat', 'tarragona_carrers'],
};
