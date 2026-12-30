"""Hitos de Tarragona (tg_*) y piezas romanas sueltas (ta_*). Se construye con props_build.py -- tarragona_fites.
Las piezas estan en props_tarragona_fites_peces.py, la catedral en _catedral.py y ayuntamiento, hotel y Roger de Lluria en _edificis.py y el Augusto en _august.py."""
import props_tarragona_fites_peces as P, props_tarragona_fites_catedral as C, props_tarragona_fites_edificis as E, props_tarragona_fites_august as G
MODELS = {**C.MODELS, **E.MODELS, **G.MODELS, **P.PECES}
AO = {**C.AO, **E.AO, **G.AO, **P.AO}
