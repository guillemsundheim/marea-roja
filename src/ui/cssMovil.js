// Estilo para los dedos. .tactil = hay mandos en pantalla (mueve el marcador); .compacto = pantalla de telefono (menus a su medida).
// En .compacto 1rem = 1/60 del alto; en lo demas, lo de siempre (ui/index.js). --sl y --sr: muescas y esquinas redondas de la pantalla.
export const CSS_MOVIL = `
#ui{--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--hud:calc(var(--z,1)*1.282)}
#ui.tactil,#ui.tactil *{-webkit-tap-highlight-color:transparent}

/* ---------- mandos ---------- */
#ui .mandos{position:absolute;top:0;bottom:max(0px,calc(var(--sb) - 1.2rem));left:var(--sl);right:var(--sr);display:none;touch-action:none}#ui .mandos.ver{display:block;pointer-events:auto}
#ui .mandos::before{content:"";position:absolute;inset:0 calc(-1*var(--sr)) 0 calc(-1*var(--sl))}
#ui .pedal,#ui .boton{position:absolute;display:grid;place-items:center;color:var(--crema)}#ui .pedal *,#ui .boton *{pointer-events:none}
#ui .pedal::before,#ui .boton::before{content:"";position:absolute;inset:0;background:var(--tinta);opacity:.58;clip-path:polygon(28% 3%,71% 0,97% 27%,100% 70%,73% 98%,27% 100%,2% 72%,0 29%)}
#ui .pedal .ic,#ui .boton .ic{position:relative;width:46%;height:46%;opacity:.95}
#ui .pedal.pisa,#ui .boton.pisa{transform:scale(.93);color:var(--tinta)}#ui .pedal.pisa::before,#ui .boton.pisa::before{background:var(--sol);opacity:.92}#ui .freno.pisa::before{background:#ff6a55}
#ui .gas{width:15rem;height:15rem;right:2.4rem;bottom:2.4rem}#ui .freno{width:12rem;height:12rem;right:19.4rem;bottom:2rem}
#ui .pedal.nitro{width:11rem;height:11rem;right:3.6rem;bottom:19.4rem}#ui .derrape{width:10.6rem;height:10.6rem;right:16.8rem;bottom:16.2rem}
#ui .nitro s{position:absolute;inset:0;background:var(--mar);opacity:.85;transform-origin:50% 100%;clip-path:polygon(28% 3%,71% 0,97% 27%,100% 70%,73% 98%,27% 100%,2% 72%,0 29%)}#ui .nitro.pisa s{background:var(--rojo)}
#ui .pedal em{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);font-style:normal;font-size:1.9rem;white-space:nowrap;opacity:0;transition:opacity .4s;-webkit-text-stroke:.5rem #0b2f36;paint-order:stroke fill;color:var(--crema)}
#ui .guia .pedal em,#ui .guia .riel em{opacity:1}#ui .pedal .ic{transition:transform .3s}#ui .guia .pedal .ic{transform:translateY(-14%)}
#ui .riel{position:absolute;left:3.4rem;bottom:4.4rem;width:21rem;height:8rem;color:var(--crema)}#ui .riel::before{content:"";position:absolute;inset:0;background:var(--tinta);opacity:.42;clip-path:polygon(0 50%,6% 8%,49% 0,95% 5%,100% 52%,94% 93%,52% 100%,5% 94%)}
#ui .riel .ic{position:absolute;left:1.6rem;top:50%;width:3.6rem;height:3.6rem;margin-top:-1.8rem;opacity:.8}#ui .riel .ic.der{left:auto;right:1.6rem;transform:scaleX(-1)}
#ui .riel em{position:absolute;left:50%;bottom:calc(100% + .7rem);transform:translateX(-50%);font-style:normal;font-size:2.2rem;white-space:nowrap;opacity:0;transition:opacity .4s;-webkit-text-stroke:.5rem #0b2f36;paint-order:stroke fill}
#ui .bola{position:absolute;left:10rem;bottom:4.5rem;width:7.8rem;height:7.8rem;background:var(--crema);opacity:.8;clip-path:polygon(28% 3%,71% 0,97% 27%,100% 70%,73% 98%,27% 100%,2% 72%,0 29%)}#ui .riel.pisa+.bola{background:var(--sol);opacity:.95}
#ui .boton{width:6.8rem;height:6.8rem}#ui .boton.pausa{left:calc(50% + 12.4rem*var(--hud,1));top:1rem}#ui .boton.camara{left:calc(50% + 12.4rem*var(--hud,1) + 7.8rem);top:1rem}#ui .boton.gancho{left:calc(12.6rem*var(--hud,1));top:calc(20.6rem*var(--hud,1))}
#ui .boton::after{content:"";position:absolute;inset:-.6rem}

/* ---------- marcador con mandos: las esquinas de abajo son de los pulgares ---------- */
#ui.tactil .hud{left:calc(var(--sl)/var(--z,1));right:calc(var(--sr)/var(--z,1))}#ui.tactil .franja{left:-20rem;right:-20rem}
#ui.tactil .mapa{left:2rem;top:1.8rem;bottom:auto;width:21rem;height:21rem}
#ui.tactil .puesto{left:25rem;top:2rem}#ui.tactil .puesto .g{font-size:7.6rem}
#ui.tactil .chapa{left:3rem;right:auto;top:25.4rem;bottom:auto;width:11rem}#ui.tactil .hud .chapa canvas{height:13rem}
#ui.tactil .cuadro{left:max(calc(36rem + (var(--ancho) - 107)*.24rem),calc(25.8rem/var(--z,1)));right:auto;bottom:max(1.4rem,calc(var(--sb)/var(--z,1)));width:21rem;height:21rem}
#ui.tactil .efectos{left:max(25rem,calc((12.6rem*var(--hud) + 8rem)/var(--z,1)));top:17.5rem}#ui.tactil .combo{right:2.6rem;top:19rem}#ui.tactil .combo .x{font-size:7.4rem}#ui.tactil .grito{top:14.6rem}#ui.tactil .grito .a{font-size:calc(var(--s)*.86)}
#ui.tactil .revive{top:16rem}#ui.tactil .detras>div{font-size:2rem}

/* ---------- menus en el telefono ---------- */
#ui.compacto .pantalla{left:var(--sl);right:var(--sr)}#ui.compacto .velo{inset:0 calc(-1*var(--sr)) 0 calc(-1*var(--sl))}
#ui.compacto .menu .logo{left:3.4rem;top:.6rem;width:36rem}#ui.compacto .menu-ops{left:7rem;top:25.4rem;gap:0;font-size:4.6rem}
#ui.compacto .menu-ops .op{padding:1.35rem 2rem 1.2rem 0}#ui.compacto .menu-ops .op:first-child{margin:0}#ui.compacto .menu-ops .op:not(:first-child){font-size:3.4rem}#ui.compacto .menu-ops .op.dona{font-size:2.8rem;margin:0}
#ui.compacto .op::before{inset:.4rem -.4rem .4rem -.7rem}
#ui.compacto .cartela{width:58rem;font-size:2rem;right:2rem;bottom:1.4rem;transform:scaleX(.8)}
#ui.compacto .hoja{left:6rem;top:2.6rem;width:62rem}#ui.compacto .hoja h1{font-size:6rem;margin-bottom:.6rem}#ui.compacto .hoja h1.gordo{font-size:7.4rem}#ui.compacto .hoja .bajada{font-size:1.9rem;margin-bottom:1.4rem}#ui.compacto .hoja h1.gordo+.bajada{max-width:44rem} /* en pausa: que no pise los dientes de la marea */
#ui.compacto .hoja .pila{gap:0;font-size:3.5rem;margin-top:.6rem}#ui.compacto .pila .op{padding:1.35rem 2rem 1.2rem 0}
#ui.compacto .ajustes .bajada{display:none}#ui.compacto .ajustes .pie{left:6rem;bottom:.7rem;max-width:66rem;font-size:1.55rem;line-height:1.2}#ui.compacto .hoja .fila{grid-template-columns:20rem 1fr;font-size:2.4rem;min-height:5.5rem;margin:0}#ui.compacto .elige button{font-size:2.3rem;padding:1.35rem 1.2rem 1.25rem}#ui.compacto .elige button.leng{font-size:2rem;padding:1.45rem .8rem 1.3rem}
#ui.compacto .barra{height:3.6rem;width:34rem}
#ui.compacto .elige{gap:.4rem;flex-wrap:nowrap}
/* garaje: ficha y taller en una columna; el coche, a la derecha */
#ui.compacto .garaje .ficha{left:1.6rem;top:1.2rem;width:42rem;padding:2rem 3rem 1.8rem 2.6rem}#ui.compacto .ficha h1,#ui.compacto .ficha h1.largo{font-size:4.6rem;margin-bottom:.4rem}
#ui.compacto .ficha .lema,#ui.compacto .ficha .historia{display:none}#ui.compacto .ficha .piloto{font-size:2rem;margin-bottom:.4rem}#ui.compacto .dato{font-size:1.9rem;margin-top:.5rem}#ui.compacto .dientes i{height:1.7rem}
#ui.compacto .candado{right:-6rem;top:1rem;font-size:2rem;pointer-events:none}#ui.compacto .garaje .ficha{z-index:1}
#ui.compacto .taller{left:1.6rem;bottom:1.2rem;width:46rem;padding:1.5rem 1.4rem 1rem 3.2rem}#ui.compacto .taller .fila{grid-template-columns:10.6rem 1fr;font-size:2.1rem;min-height:5rem;margin:0}#ui.compacto .taller .nota{display:none}
#ui.compacto .taller .elige button{padding:1.25rem 1rem 1.15rem;min-width:4.8rem;text-align:center}#ui.compacto .taller .elige button.color{width:4.3rem;min-width:0;height:4.2rem;padding:0}#ui.compacto .taller .elige button.color.si{width:6.4rem}
#ui.compacto .garaje .ya{margin:.4rem 0 0 1rem}#ui.compacto .garaje .ya .op{font-size:4.2rem;padding:1.2rem 1rem 1rem 0}#ui.compacto .garaje .ya .op.sec{font-size:2.6rem;padding:1.7rem 1rem 1.6rem 1rem}
#ui.compacto .cartel-coches{width:63.6rem;right:1.6rem;top:1.4rem;gap:.6rem}#ui.compacto .cartel-coches button{width:12.2rem;height:7.2rem}#ui.compacto .cartel-coches svg{width:9.8rem;margin-top:-1.4rem}#ui.compacto .cartel-coches em{font-size:1.5rem;bottom:.6rem}
@media (max-aspect-ratio:186/100){#ui.compacto .cartel-coches{width:52.6rem}#ui.compacto .cartel-coches button{width:10rem;height:6.6rem}#ui.compacto .cartel-coches svg{width:8.2rem;margin-top:-1.3rem}#ui.compacto .cartel-coches em{font-size:1.25rem}} /* siempre dos filas de cinco */
/* la cuenta */
#ui.compacto .fin .hoja{top:3rem;left:4rem;width:46rem}#ui.compacto .fin h1{font-size:6.4rem;margin-bottom:1rem;max-width:44rem}#ui.compacto .fin .bajada{font-size:1.9rem;max-width:38rem;margin-bottom:1rem}#ui.compacto .aviso-r{font-size:1.9rem}
#ui.compacto .cuenta{right:3rem;top:.8rem;width:49rem;padding:2rem 3.4rem 3.4rem}#ui.compacto .cuenta h2{font-size:3.3rem}#ui.compacto .cuenta .dir{font-size:1.75rem;margin:.2rem 0 .5rem}
#ui.compacto .linea{font-size:1.95rem;padding:.2rem 0}#ui.compacto .linea small{font-size:1.7rem}#ui.compacto .linea.total{font-size:3.2rem;margin-top:.5rem;padding-top:.6rem}#ui.compacto .extras{font-size:1.62rem;margin-top:.7rem;gap:.15rem 1.6rem}
#ui.compacto .sello{font-size:3.3rem;right:15.5rem;bottom:12.6rem;padding:.8rem 1.3rem .5rem;border-width:.4rem;transform:rotate(-7deg)}#ui.compacto .sello.largo{font-size:2.8rem;right:14.5rem;bottom:12.8rem}
#ui.compacto .cortina b{font-size:7rem}#ui.compacto .cortina span{font-size:2.2rem;max-width:90rem;text-align:center}
/* tableta: los menus de siempre, con botones del tamano de un dedo */
#ui.dedo .elige button{padding:1.3rem 1.4rem 1.2rem;min-width:5rem;text-align:center}#ui.dedo .elige button.leng{padding:1.4rem .75rem 1.3rem}#ui.dedo .elige button.color{padding:0;min-width:0;width:4.6rem;height:4.8rem}#ui.dedo .elige button.color.si{width:7rem}#ui.dedo .taller .elige button{padding:1.2rem .8rem 1.1rem;min-width:4rem}#ui.dedo .taller .elige button.color{padding:0;min-width:0;width:3.7rem}#ui.dedo .taller .elige button.color.si{width:5rem}
#ui.dedo .hoja .fila{min-height:6.6rem}#ui.dedo .barra{height:3.6rem}#ui.dedo .op{padding:1rem 1.6rem 1rem 0}#ui.dedo .op::before{inset:.2rem 0 .2rem -.5em}
/* el tiempo ganado, bajo el reloj: a su derecha estan los botones */
#ui.tactil .reloj .vuela{left:0!important;right:0;top:8.6rem!important;text-align:center}
/* que hace cada mando */
#ui .dedos{display:grid;grid-template-columns:auto auto;gap:1rem 3.4rem;width:max-content;font-size:1.9rem}#ui .dedos div{display:flex;align-items:center;gap:1.2rem;min-height:4.4rem}#ui .dedos i{flex:none;display:grid;place-items:center;width:4.6rem;height:4.6rem;background:var(--tinta);clip-path:polygon(28% 3%,71% 0,97% 27%,100% 70%,73% 98%,27% 100%,2% 72%,0 29%)}#ui .dedos .ic{width:2.5rem;height:2.5rem}
#ui.compacto .hoja.ancha{width:92rem}#ui .truco{font-size:1.9rem;color:#fbd9bb;margin-top:1.4rem;max-width:80rem}#ui .truco+.truco{margin-top:.4rem}

/* ---------- «gira la pantalla» ---------- */
#ui .gira{position:absolute;inset:0;display:none;pointer-events:auto;background:var(--rojo);place-content:center;justify-items:center;text-align:center;gap:3vmin;color:var(--crema)}#ui .gira.ver{display:grid}
#ui .gira svg{width:46vmin;height:46vmin;overflow:visible}#ui .gira svg g{transform-origin:50px 50px;animation:tumba 2.6s cubic-bezier(.6,0,.3,1) infinite}@keyframes tumba{0%,22%{transform:none}55%,100%{transform:rotate(-90deg)}}
#ui .gira b{font-size:11vmin}#ui .gira span{font-size:4.8vmin}
@media (prefers-reduced-motion:reduce){#ui .gira svg g{animation:none;transform:rotate(-90deg)}}

#ui.compacto .menu .logo{width:31rem}#ui.compacto .menu-ops{top:21.8rem}
/* con la opcion de los amigos hay una fila mas: Ajustes y Controles comparten la suya */
#ui.compacto .junto .menu-ops,#ui.dedo .junto .menu-ops{grid-template-columns:auto 1fr;column-gap:3rem}#ui.compacto .junto .menu-ops{column-gap:1.2rem}#ui.compacto .junto .menu-ops .op.medio{font-size:2.9rem;padding:1.6rem 1.2rem 1.45rem 0}#ui.compacto .junto .menu-ops .op:not(.medio),#ui.dedo .junto .menu-ops .op:not(.medio){grid-column:1/-1}

/* ---------- jugar con amigos ---------- */
#ui .amigo .hoja{width:52rem}#ui .amigo .hoja h1{font-size:7.2rem;line-height:1.04;text-wrap:balance}#ui .amigo .hoja .bajada{max-width:46rem;min-height:5.2rem;margin-bottom:2rem}
#ui .quien{display:grid;grid-template-columns:1fr 1fr;gap:.9rem;font-size:2.6rem;width:52rem}#ui .quien>div{display:grid;grid-template-columns:2.4rem 1fr;align-items:center;padding:.9rem 1.2rem .8rem;min-height:6.6rem;box-sizing:border-box;background:rgba(11,47,54,.5);clip-path:polygon(0 6%,99.4% 0,100% 92%,.6% 100%)}
#ui .quien i{width:1.3rem;height:1.3rem;border-radius:50%;background:#0b2f36}#ui .quien span{grid-column:2;font-size:1.7rem}#ui .quien .esta i,#ui .quien .corre i{background:var(--crema)}#ui .quien .listo i{background:var(--sol)}#ui .quien .listo span{color:var(--sol)}#ui .quien .falta{opacity:.75}
#ui .amigo .pila .op.sec{font-size:2.9rem}#ui .amigo .enlace{margin-top:2.2rem;font-size:1.6rem;color:#fbd9bb;user-select:text;-webkit-user-select:text;cursor:text;overflow-wrap:anywhere;max-width:50rem}
#ui.compacto .amigo .hoja{width:50rem;top:1.8rem}#ui.compacto .amigo .hoja h1{font-size:5.4rem}#ui.compacto .amigo .hoja .bajada{min-height:4.9rem;margin-bottom:.8rem;font-size:1.85rem}#ui.compacto .quien{font-size:2.3rem;gap:.5rem;width:50rem}#ui.compacto .quien>div{padding:.5rem 1rem .4rem;min-height:5.4rem}#ui.compacto .quien span{font-size:1.65rem}
#ui.compacto .amigo .pila .op.sec{font-size:2.7rem}#ui.compacto .amigo .enlace{margin-top:.6rem;font-size:1.5rem}
#ui .ordre{list-style:none;margin:0 0 1.8rem;padding:0;width:44rem;font-size:2.4rem}#ui .ordre li{display:grid;grid-template-columns:2.6rem 1fr auto;align-items:baseline;padding:.45rem 0 .3rem;border-bottom:1px solid rgba(251,217,187,.25)}#ui .ordre i{font-style:normal;color:var(--sol)}#ui .ordre b{font-weight:400}#ui .ordre span{font-size:1.8rem}#ui .ordre .jo b{color:var(--sol)}#ui .ordre .corre,#ui .ordre .cec,#ui .ordre .fora{opacity:.75}
#ui.compacto .ordre{margin-bottom:.6rem;width:40rem;font-size:2rem}#ui.compacto .ordre li{padding:.2rem 0 .1rem}#ui.compacto .ordre span{font-size:1.65rem}
#ui .sala-av{position:absolute;left:50%;bottom:0;translate:-50% 0;z-index:5;padding:1rem 2.2rem .9rem;background:var(--tinta);color:var(--crema);font-size:2rem;line-height:1.2;clip-path:polygon(1% 0,99% 8%,100% 100%,0 100%);white-space:nowrap}#ui .sala-av:empty{display:none}
#ui .sala-av.dreta{left:auto;right:2.4rem;translate:none}#ui .sala-av.petita{bottom:.4rem;font-size:1.4rem;padding:.4rem 1rem .3rem;opacity:.75;clip-path:none;border-radius:.5rem}#ui.compacto .sala-av.petita{font-size:1.7rem}
#ui .nomcotxe{position:absolute;left:0;top:0;font-size:max(1.6rem,12px);line-height:1;text-shadow:0 0 4px #000,0 1px 2px #000;white-space:nowrap}

/* ---------- mapas ---------- */
#ui .mapas .hoja{width:46rem}#ui .mapas .hoja h1{font-size:8.4rem;line-height:1.04;text-wrap:balance}#ui .mapas .hoja .bajada{max-width:42rem;margin-bottom:2.2rem}
#ui .mapas .ficha-m{min-height:22rem}#ui .mapas .ficha-m h2{font-size:4.6rem;color:var(--sol)}#ui .mapas .ficha-m p{font-size:1.9rem;line-height:1.4;max-width:40rem;margin-top:.8rem}#ui .mapas .ficha-m p.m{font-size:2.3rem;margin-top:1.2rem}#ui .mapas .ficha-m .avisa{color:#fbd9bb;font-size:1.7rem}
/* en abanico, unas encima de otras: --n cuantas hay, --t lo que se tapan, --g giro y --y altura de cada una. La elegida, delante y mas grande; las de al lado se apartan para que se lea su nombre */
#ui .postales{position:absolute;left:55rem;right:5rem;top:8rem;bottom:8rem;display:flex;justify-content:center;align-items:center;--t:5rem;--k:1.28}
#ui .postales button{all:unset;cursor:pointer;position:relative;isolation:isolate;flex:none;width:min((100% + (var(--n) - 1)*var(--t))/var(--n),44rem);aspect-ratio:400/520;transform:translate(var(--x,0),var(--y,0)) rotate(var(--g,0deg)) scale(.92);transition:transform .16s cubic-bezier(.2,.9,.3,1)}
#ui .postales button+button{margin-left:calc(-1*var(--t))}#ui .postales button:first-child{--g:-3deg;--y:1.4rem}#ui .postales button:nth-child(2){--g:1.4deg;--y:-1.4rem}#ui .postales button:nth-child(3){--g:-1.2deg;--y:1.2rem}#ui .postales button:last-child{--g:3.2deg;--y:-.6rem}
#ui .postales .si~button{--x:3rem}#ui .postales .si:nth-child(3)+button{--x:4.2rem}#ui .postales button:has(~.si){--x:-3rem}#ui .postales button:first-child:has(~.si){--x:0rem}
#ui .postales button.si,#ui .postales button.si:nth-child(3){--x:0rem;z-index:1;transform:translateX(var(--x)) rotate(-1deg) scale(var(--k))}
#ui .postales button.si:first-child{--x:2.4rem}#ui .postales .si:first-child+button{--x:7rem}#ui .postales .si:first-child~button:nth-child(n+3){--x:4.4rem}#ui .postales button.si:last-child{--x:-2rem;transform:translateX(var(--x)) rotate(1deg) scale(var(--k))}
#ui .postales button::before,#ui .postales button::after{content:"";position:absolute;inset:0;clip-path:polygon(.8% 1.4%,48% 0,99.4% 1%,100% 52%,98.8% 99.2%,51% 100%,0 98.6%,1% 47%)}
#ui .postales button::before{background:var(--papel),var(--crema);z-index:-1}#ui .postales button::after{background:var(--tinta);transform:translate(.9rem,1.1rem);z-index:-2;opacity:.85}
#ui .postales svg{position:absolute;inset:1.5rem 1.5rem 7.4rem;width:calc(100% - 3rem);height:calc(100% - 8.9rem);clip-path:polygon(0 .6%,100% 0,99.2% 100%,.6% 99.2%)}
#ui .postales em{position:absolute;left:0;right:0;bottom:1.9rem;text-align:center;font-style:normal;font-size:4rem;color:var(--rojo)}#ui .postales button:not(.si) svg{filter:saturate(.55) brightness(.8)}#ui .postales button:not(.si) em{color:var(--tinta);opacity:.75}
#ui .postales.on button.si::before{background:var(--sol)}#ui .postales.on button.si em{color:var(--tinta)}
#ui .rescate{position:absolute;right:3.2rem;top:3rem;max-width:52rem;padding:1.5rem 2.2rem 1.2rem;font-size:2.2rem;line-height:1.25;color:var(--tinta);isolation:isolate;transform:rotate(1deg)}#ui .rescate::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--sol);clip-path:polygon(0 6%,99% 0,100% 90%,1% 100%)}
#ui.compacto .mapas .hoja{left:4rem;top:2.2rem;width:40rem}#ui.compacto .mapas .hoja h1{font-size:5.6rem;margin-bottom:1rem}#ui.compacto .mapas .hoja .bajada{display:none}
#ui.compacto .mapas .ficha-m{min-height:21rem}#ui.compacto .mapas .ficha-m h2{font-size:3.6rem}#ui.compacto .mapas .ficha-m p{font-size:1.95rem;line-height:1.3;margin-top:.5rem}#ui.compacto .mapas .ficha-m p.m{font-size:2.1rem;margin-top:.7rem}#ui.compacto .mapas .ficha-m .avisa{font-size:1.75rem}
#ui.compacto .mapas .pila{font-size:4rem;padding-left:2rem}#ui.compacto .mapas .pila .op:last-child{font-size:2.9rem}
#ui.compacto .postales{left:46rem;right:2.4rem;top:3rem;bottom:3rem;--t:1.6rem;--k:1.4}#ui.compacto .postales button{width:min((100% + (var(--n) - 1)*var(--t))/var(--n),33rem)}#ui.compacto .postales svg{inset:1.1rem 1.1rem 5.8rem;width:calc(100% - 2.2rem);height:calc(100% - 6.9rem)}#ui.compacto .postales em{font-size:3.1rem;bottom:1.5rem}
#ui.compacto .postales .si~button{--x:2.2rem}#ui.compacto .postales button:has(~.si){--x:-3rem}#ui.compacto .postales button:first-child:has(~.si){--x:0rem}
#ui.compacto .postales button.si{--x:0rem}#ui.compacto .postales button.si:nth-child(3){--x:-1.6rem}#ui.compacto .postales button:nth-child(2):has(+.si){--x:-4.4rem}#ui.compacto .postales button.si:first-child{--x:2.6rem}#ui.compacto .postales .si:first-child+button{--x:6.2rem}#ui.compacto .postales .si:first-child~button:nth-child(n+3){--x:2.4rem}#ui.compacto .postales button.si:last-child{--x:-2.6rem}
#ui.compacto .rescate{right:2rem;top:1.6rem;max-width:42rem;font-size:1.9rem;padding:1.2rem 1.8rem 1rem}
`;
