// Hoja de estilo del juego. 1rem = 1/160 del ancho de referencia (10 px a 1600×900); lo ajusta ui/index.js.
const outline = (c, w) => `-webkit-text-stroke:${w}rem ${c};paint-order:stroke fill;stroke-linejoin:round`;
export const CSS = `
#ui{--rojo:#c4161c;--rojo2:#8c0f16;--crema:#f3e3c3;--mar:#1fa39a;--sol:#f6b42c;--tinta:#0b2f36;
 position:fixed;inset:0;z-index:10;overflow:hidden;pointer-events:none;color:var(--crema);font:700 1.6rem/1.35 "Trebuchet MS","Lucida Grande","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
#ui *{box-sizing:border-box}#ui p,#ui h1,#ui h2{margin:0;font-weight:inherit}
#ui .m{font-family:Marea,Impact,"Arial Narrow",sans-serif;font-weight:400;line-height:1;letter-spacing:.01em}
#ui .ic{width:1em;height:1em;display:inline-block;vertical-align:-.1em}
#ui .pantalla{position:absolute;inset:0;pointer-events:auto}
#ui .marea{position:absolute;left:0;top:0;height:100%;width:auto;max-width:none;overflow:visible}
#ui .marea .m1{animation:mece 9s ease-in-out infinite alternate}#ui .marea .m2{animation:mece 7s -3s ease-in-out infinite alternate}#ui .marea .m3{animation:mece 11s -5s ease-in-out infinite alternate;opacity:.72}
@keyframes mece{from{transform:translate(-14px,-9px)}to{transform:translate(12px,10px)}}
#ui .bicho{animation:asoma 5s ease-in-out infinite alternate}@keyframes asoma{from{transform:translateY(22px)}to{transform:translateY(-6px)}}
#ui .entra .marea{animation:sube .62s cubic-bezier(.16,.9,.3,1) both}@keyframes sube{from{transform:translateX(-70%)}}
/* primero entra la marea y luego, encima, el texto. Con translate: transform ya lo usan los botones */
#ui .entra .hoja>:not(.pila),#ui .entra .pila>*,#ui .entra .menu-ops>*,#ui .entra .logo{animation:asienta .22s calc(.2s + var(--d,0)*.065s) cubic-bezier(.2,.8,.3,1) backwards}@keyframes asienta{from{opacity:0;translate:-2.4rem 0}}
#ui .hoja>:nth-child(2){--d:1}#ui .hoja>:nth-child(3){--d:2}#ui .hoja>:nth-child(n+4){--d:3}#ui .pila>*{--d:3}#ui .pila>:nth-child(2),#ui .menu-ops>:nth-child(2){--d:4}#ui .pila>:nth-child(n+3),#ui .menu-ops>:nth-child(n+3){--d:5}
#ui .gastado{-webkit-mask-image:var(--desgaste);mask-image:var(--desgaste);-webkit-mask-size:90rem 60rem;mask-size:90rem 60rem}
#ui .gastado2{-webkit-mask-image:var(--desgaste2);mask-image:var(--desgaste2);-webkit-mask-size:60rem 40rem;mask-size:60rem 40rem}

/* ---------- botones y opciones ---------- */
#ui .op{position:relative;display:block;width:max-content;cursor:pointer;color:var(--crema);transform-origin:0 50%;transition:transform .12s}
#ui .op>span{position:relative;display:block}
#ui .op::before{content:"";position:absolute;inset:-.35em -.6em -.25em -.5em;background:var(--sol);clip-path:polygon(1% 14%,99% 0,96% 47%,100% 92%,3% 100%,0 55%);transform:scaleX(0);transform-origin:0 50%;transition:transform .14s cubic-bezier(.2,.9,.3,1)}
#ui .op.on{color:var(--tinta);transform:translateX(.55em) rotate(-1.2deg)}#ui .op.on::before{transform:none}
#ui .op .aleta{position:absolute;left:-1.35em;top:.02em;width:.86em;height:.86em;color:var(--sol);opacity:0;transform:translateY(.5em);transition:.16s}#ui .op.on .aleta{opacity:1;transform:none}
#ui .op.seguro{color:var(--crema)!important}#ui .op.seguro::before{background:var(--tinta)}
#ui .menu-ops{position:absolute;left:12.5rem;top:49rem;display:grid;gap:1.5rem;font-size:4.9rem}#ui .menu-ops .op:first-child{margin-bottom:1rem}
#ui .menu-ops .op:not(:first-child){font-size:3.5rem}#ui a.op{text-decoration:none}#ui .menu-ops .op.dona{font-size:2.5rem;margin-top:.6rem}#ui .menu-ops .op.dona:not(.on){color:#f7c9ad}

/* ---------- menú ---------- */
#ui .logo{position:absolute;overflow:visible}#ui .menu .logo{left:3.8rem;top:.4rem;width:63rem;transform:rotate(-3deg)}
#ui .logo .sol{transform-origin:500px 300px;animation:gira 90s linear infinite}@keyframes gira{to{transform:rotate(360deg)}}
#ui .cartela{position:absolute;right:3.2rem;bottom:2.6rem;width:78rem;text-wrap:balance;text-align:center;font-size:2.5rem;line-height:1.16;color:var(--crema);transform:scaleX(.72);transform-origin:100% 100%;padding:1.5rem 2.6rem 1.3rem;isolation:isolate}
#ui .cartela::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--tinta);opacity:.86;clip-path:polygon(1.4% 6%,48% 0,99% 5%,100% 52%,98.4% 96%,55% 100%,.8% 94%,0 45%)}
#ui .cartela i{font-style:normal;font-size:.76em;color:var(--sol);margin:0 .3em 0 .6em}
#ui .pie{position:absolute;left:9.5rem;bottom:2.4rem;max-width:52rem;font-size:1.35rem;line-height:1.35;color:#f7c9ad}

/* ---------- papel ---------- */
#ui .papel{position:absolute;color:var(--tinta)}
#ui .papel::before{content:"";position:absolute;inset:0;background:var(--papel),var(--crema);background-size:512px;clip-path:var(--corte)}
#ui .papel::after{content:"";position:absolute;inset:0;background:var(--tinta);clip-path:var(--corte);transform:translate(.9rem,1.1rem);z-index:-1;opacity:.85}
#ui .papel>*{position:relative}

/* ---------- garaje ---------- */
#ui .garaje .ficha{left:3rem;top:2.6rem;width:47rem;padding:3.6rem 4.4rem 3.2rem 4rem;isolation:isolate;--corte:polygon(1.5% 1%,46% 0,100% 2.2%,98% 34%,99.5% 70%,97% 98.5%,52% 100%,0 98%,1.2% 60%,0 28%)}
#ui .ficha h1{font-size:7.4rem;color:var(--rojo);line-height:.92;margin-bottom:1rem}#ui .ficha h1.largo{font-size:6rem}
#ui .ficha .lema{font-size:1.75rem;line-height:1.35;margin-bottom:1.5rem}
#ui .ficha .piloto{font-size:2.5rem;color:var(--mar);margin-bottom:.5rem;color:#0f7f7a}
#ui .ficha .historia{font-size:1.6rem;font-weight:400;line-height:1.45;margin-bottom:2rem}
#ui .dato{display:grid;grid-template-columns:12.5rem 1fr;align-items:center;font-size:2.1rem;margin-top:.75rem}
#ui .dientes{display:flex;gap:.25rem}#ui .dientes i{flex:1;height:2.1rem;background:var(--tinta);opacity:.16;clip-path:polygon(0 0,100% 6%,62% 96%,50% 100%,40% 92%)}#ui .dientes i.si{opacity:1;background:var(--rojo)}
#ui .candado{position:absolute!important;right:-3.4rem;top:-1.2rem;background:var(--sol);color:var(--tinta);font-size:2.2rem;padding:1rem 1.6rem;transform:rotate(5deg);clip-path:polygon(0 8%,98% 0,100% 88%,3% 100%)}
#ui .taller{position:absolute;left:3rem;bottom:2.6rem;width:47rem;padding:2.8rem 2.6rem 2.6rem 4rem;isolation:isolate}
#ui .taller::before{content:"";position:absolute;inset:0;background:var(--tinta);opacity:.93;clip-path:polygon(2% 1%,60% 3%,99% 0,100% 52%,98% 99%,40% 97%,0 100%,1.5% 45%);z-index:-1}
#ui .taller::after{content:"";position:absolute;inset:0;background:var(--rojo);clip-path:polygon(2% 1%,60% 3%,99% 0,100% 52%,98% 99%,40% 97%,0 100%,1.5% 45%);z-index:-2;transform:translate(.9rem,1rem)}
#ui .fila{position:relative;display:grid;grid-template-columns:12rem 1fr;align-items:center;min-height:4.4rem;margin-bottom:.6rem;font-size:2.4rem;cursor:pointer}
#ui .fila>b{font-weight:400;color:var(--crema);opacity:.78}#ui .fila.on>b{opacity:1;color:var(--sol)}
#ui .fila.on::before{content:"";position:absolute;left:-2.1rem;top:50%;width:1.5rem;height:2.2rem;margin-top:-1.1rem;background:var(--sol);clip-path:polygon(0 0,100% 50%,0 100%,24% 50%)}
#ui .elige{display:flex;gap:.7rem;flex-wrap:wrap}#ui .elige button{all:unset;cursor:pointer;font-family:Marea,Impact,sans-serif;font-size:2.3rem;line-height:1;padding:.55rem 1rem .5rem;color:var(--crema);opacity:.62}
#ui .elige button.leng{font-size:2.05rem;padding:.6rem .75rem .5rem;margin-right:-.45rem}#ui .elige button.si{opacity:1;background:var(--crema);color:var(--tinta);clip-path:polygon(0 6%,97% 0,100% 95%,3% 100%)}#ui .fila.on .elige button.si{background:var(--sol)}
#ui .elige button.color{width:3.6rem;height:2.9rem;padding:0;opacity:1;clip-path:polygon(4% 10%,96% 0,100% 88%,0 100%);background:linear-gradient(112deg,var(--a) 0 63%,var(--b) 63%)}#ui .elige button.color.si{width:6.2rem;background:linear-gradient(112deg,var(--a) 0 63%,var(--b) 63%)!important}
#ui .nota{grid-column:2;font:400 1.6rem/1.25 "Trebuchet MS","Segoe UI",sans-serif;opacity:.88;min-height:2rem;letter-spacing:0;margin-top:.2rem}
#ui .garaje .ya{margin:2rem 0 .3rem 1.6rem;display:flex;justify-content:space-between;padding-right:2rem;align-items:center}#ui .garaje .ya .op{font-size:4.6rem}#ui .garaje .ya .op.sec{font-size:2.6rem}
#ui .cartel-coches{position:absolute;width:81.2rem;right:3rem;top:3rem;display:flex;flex-wrap:wrap;gap:1rem}
#ui .cartel-coches button{all:unset;cursor:pointer;position:relative;width:15.4rem;height:8.6rem;display:grid;place-items:center;opacity:.9}
#ui .cartel-coches button::before{content:"";position:absolute;inset:0;background:var(--tinta);opacity:.86;clip-path:polygon(3% 6%,96% 0,100% 94%,0 100%)}
#ui .cartel-coches svg{position:relative;width:12.4rem;margin-top:-1.6rem;color:var(--c)}#ui .cartel-coches em{position:absolute;left:0;right:0;bottom:.7rem;text-align:center;font-style:normal;font-size:1.65rem}
#ui .cartel-coches button.si{transform:translateY(.8rem) rotate(-1.5deg) scale(1.08);opacity:1}#ui .cartel-coches button.si::before{background:var(--crema);opacity:1}#ui .cartel-coches button.si em{color:var(--tinta)}#ui .cartel-coches button.si svg{overflow:visible}#ui .cartel-coches button.si path{stroke:var(--tinta);stroke-width:6;paint-order:stroke;stroke-linejoin:round}
#ui .cartel-coches.on button.si::before{background:var(--sol)}
#ui .cartel-coches button.no svg{color:#5d7a7d}#ui .cartel-coches button.no:not(.si) em{color:#9fb3ad}

/* ---------- ajustes, controles, pausa ---------- */
#ui .hoja{position:absolute;left:9.5rem;top:7rem;width:60rem}#ui .hoja h1{font-size:9rem;line-height:.95;margin-bottom:.8rem}#ui .hoja h1.gordo{font-size:12rem;line-height:.84}
#ui .hoja .bajada{font-size:1.9rem;color:#fbd9bb;margin-bottom:3.2rem;max-width:50rem}
#ui .hoja .fila{grid-template-columns:21rem 1fr;font-size:2.7rem;min-height:5rem}#ui .hoja .fila .elige button.si{background:var(--crema)}#ui .hoja .fila.on .elige button.si{background:var(--sol)}#ui .hoja .fila>b{opacity:1}
#ui .barra{position:relative;height:2.6rem;width:28rem;background:rgba(11,47,54,.55);clip-path:polygon(0 12%,100% 0,99% 90%,1% 100%)}#ui .barra i{position:absolute;inset:0;background:var(--crema);transform-origin:0 0;clip-path:polygon(0 0,100% 0,calc(100% - .9rem) 50%,100% 100%,0 100%)}#ui .fila.on .barra i{background:var(--sol)}
#ui .hoja .pila{display:grid;gap:1.5rem;font-size:4.2rem;margin-top:2.4rem;padding-left:2.6rem}
#ui .teclas{display:grid;grid-template-columns:20rem 21rem 17rem;row-gap:.95rem;align-items:center;font-size:1.7rem}#ui .teclas .cab{font-size:2.2rem;color:var(--sol)}
#ui kbd{display:inline-block;font:400 1.75rem/1 Marea,Impact,sans-serif;background:var(--crema);color:var(--tinta);padding:.5rem .8rem .4rem;margin-right:.4rem;clip-path:polygon(0 5%,96% 0,100% 94%,4% 100%)}
#ui .velo{position:absolute;inset:0;background:var(--tinta);opacity:.5}

/* ---------- resultados: la cuenta del chiringuito ---------- */
#ui .fin h1{font-size:11.5rem;line-height:.86;margin-bottom:1.6rem;max-width:56rem}#ui .fin .hoja{top:8rem;width:56rem}#ui .fin .bajada{font-size:2.3rem;line-height:1.35;color:var(--crema);max-width:46rem;margin-bottom:2rem}
#ui .cuenta{right:9rem;top:3.2rem;width:58rem;padding:3.4rem 4.6rem 5.4rem;transform:rotate(1.6deg);isolation:isolate;
 --corte:polygon(0 .8%,34% 0,71% 1%,100% 0,99% 48%,100% 97%,95% 100%,90% 97%,85% 100%,80% 97%,75% 100%,70% 97%,65% 100%,60% 97%,55% 100%,50% 97%,45% 100%,40% 97%,35% 100%,30% 97%,25% 100%,20% 97%,15% 100%,10% 97%,5% 100%,0 97%,1% 50%)}
#ui .entra .cuenta{animation:cae .42s .16s cubic-bezier(.2,.9,.3,1) backwards}@keyframes cae{from{translate:0 -115%}}
#ui .cuenta h2{font-size:4.6rem;color:var(--rojo);text-align:center;line-height:1}#ui .cuenta .dir{text-align:center;text-wrap:balance;font-size:1.6rem;font-weight:400;margin:.4rem 0 1.4rem}
#ui .linea{display:flex;align-items:baseline;gap:1rem;font-size:2.35rem;padding:.44rem 0;opacity:0}#ui .linea.ya{opacity:1;animation:caja .16s}@keyframes caja{from{transform:translateX(-1.4rem)}}
#ui .linea u{flex:1;border-bottom:.28rem dotted rgba(11,47,54,.45);text-decoration:none;transform:translateY(-.4rem)}#ui .linea small{font:400 1.45rem "Trebuchet MS",sans-serif}
#ui .linea.menos{color:var(--rojo)}#ui .linea.total{font-size:4.4rem;border-top:.45rem solid var(--tinta);margin-top:1rem;padding-top:1.1rem}
#ui .extras{display:grid;grid-template-columns:1fr 1fr;gap:.3rem 2.4rem;font-size:1.6rem;font-weight:400;margin-top:1.2rem;opacity:0;transition:opacity .4s}#ui .extras.ya{opacity:1}#ui .extras b{float:right}
#ui .sello{position:absolute!important;right:19rem;bottom:14.6rem;font-size:6rem;color:var(--rojo);padding:1rem 1.8rem .7rem;border:.6rem solid var(--rojo);transform:rotate(-14deg);opacity:0}#ui .sello.largo{font-size:4.5rem;right:17.5rem;bottom:15.2rem}#ui .sello.ya{opacity:.9;animation:sella .22s cubic-bezier(.3,0,.9,.6)}@keyframes sella{from{transform:rotate(-24deg) scale(2.6);opacity:0}}
#ui .aviso-r{font-size:2.2rem;color:var(--sol);margin-bottom:.4rem}

/* ---------- cortina ---------- */
#ui .cortina{position:absolute;inset:-2% -14%;transform:translateX(-125%);visibility:hidden;pointer-events:none}#ui .cortina svg{position:absolute;inset:0;width:100%;height:100%}
#ui .cortina.tapa{pointer-events:auto;visibility:visible;transform:none;transition:transform .56s cubic-bezier(.3,.1,.2,1)}#ui .cortina.sale{visibility:visible;transform:translateX(125%);transition:transform .62s cubic-bezier(.6,0,.8,.7)}
#ui .cortina p{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:1.6rem;transform:rotate(-3deg)}#ui .cortina b{font-size:10rem}#ui .cortina span{font-size:2.3rem}#ui .cortina .fondo{inset:auto;left:50%;bottom:-14rem;width:66rem;height:70rem;margin-left:-33rem;opacity:.8}

/* ---------- marcador ---------- */
#ui .hud{position:absolute;inset:0;opacity:0;transition:opacity .25s;font-family:Marea,Impact,sans-serif;font-weight:400;line-height:1}#ui .hud.ver{opacity:1}
#ui .hud .n{${outline('#0b2f36', 0.85)}}#ui .hud .n2{${outline('#0b2f36', 0.5)};letter-spacing:.045em;white-space:pre}
#ui .hud>div{position:absolute}
#ui .reloj{left:50%;top:0;width:29rem;margin-left:-14.5rem;height:11.4rem;text-align:center}
#ui .reloj::before{content:"";position:absolute;inset:0;background:var(--tinta);opacity:.94;clip-path:polygon(0 0,100% 0,97% 64%,91% 88%,86% 66%,80% 92%,74% 69%,67% 97%,61% 71%,54% 100%,48% 72%,41% 98%,35% 70%,29% 93%,23% 68%,16% 90%,11% 66%,4% 84%,2% 50%)}
#ui .reloj span{position:relative;display:block;font-size:8.2rem;padding-top:.35rem;color:var(--crema);font-variant-numeric:tabular-nums}
#ui .reloj.poco::before{background:var(--rojo);opacity:1}#ui .reloj.poco span{animation:late 1s infinite}@keyframes late{0%{transform:scale(1.14)}30%{transform:none}}
#ui .vuela{position:absolute;pointer-events:none;font-size:3.8rem;color:var(--sol);white-space:nowrap;animation:vuela 1.15s cubic-bezier(.2,.7,.3,1) forwards}@keyframes vuela{0%{transform:translateY(3.4rem) scale(1.7);opacity:0}14%{opacity:1;transform:translateY(2.6rem) scale(1)}62%{opacity:1;transform:translateY(2rem)}100%{transform:translateY(-1.2rem) scale(.6);opacity:0}}#ui .vuela.neg{color:#ff6a55}
#ui .puesto{left:3.2rem;top:2.4rem;display:grid;grid-template-columns:auto auto;column-gap:1.3rem;align-items:end}#ui .puesto .g{font-size:9.6rem;color:var(--sol);grid-row:span 2;line-height:.86}#ui .puesto .g.sube{animation:late .5s}
#ui .puesto .v{font-size:3.3rem}#ui .puesto .t{font-size:2.3rem;color:var(--crema);font-variant-numeric:tabular-nums;margin-top:.5rem}
#ui .bajas{right:3.2rem;top:2.4rem;display:grid;justify-items:end;gap:.8rem}#ui .bajas .c{display:flex;align-items:center;gap:1rem;font-size:5rem;line-height:.9}#ui .bajas .c .ic{width:4.2rem;height:4.2rem;color:var(--crema);overflow:visible}#ui .bajas .c .ic path{stroke:#0b2f36;stroke-width:16;paint-order:stroke}
#ui .bajas .late{animation:late .3s}#ui .bajas .cr{font-size:3.3rem;color:var(--sol);position:relative}#ui .bajas .cr .ic{width:2.6rem;height:2.6rem;color:var(--sol);overflow:visible}#ui .bajas .cr .ic path{stroke:#0b2f36;stroke-width:20;paint-order:stroke}
#ui .rivales{display:flex;gap:.7rem}#ui .rivales i{position:relative;width:5.4rem;height:3.7rem}#ui .rivales svg{position:absolute;left:0;top:0;width:100%;overflow:visible;color:var(--c);filter:drop-shadow(0 0 .1rem #0b2f36)}#ui .rivales path{stroke:#0b2f36;stroke-width:13;paint-order:stroke;stroke-linejoin:round}
#ui .rivales u{position:absolute;left:.1rem;right:.1rem;bottom:0;height:.95rem;background:var(--tinta)}#ui .rivales u::before{content:"";position:absolute;inset:.22rem;background:var(--crema);transform-origin:0 0;transform:scaleX(var(--h,1))}#ui .rivales i.mal u::before{background:#ff5a3c}
#ui .rivales i.kO svg{color:#4b5f62}#ui .rivales i.kO u{display:none}#ui .rivales i.kO::after{content:"×";position:absolute;inset:-.4rem 0 0;font:4.6rem/3.7rem Marea,Impact;text-align:center;color:#ff5a3c;-webkit-text-stroke:.7rem #0b2f36;paint-order:stroke fill}
#ui .mapa{left:2.4rem;bottom:2.2rem;width:25rem;height:25rem}#ui .cuadro{right:2.4rem;bottom:1.8rem;width:29rem;height:29rem}#ui .chapa{right:31.6rem;bottom:2.2rem;width:10.5rem;text-align:center}#ui .chapa .paga{font-size:1.9rem;color:var(--sol);min-height:2rem;margin-top:.5rem;white-space:nowrap}
#ui .hud canvas{width:100%;height:100%;display:block}#ui .hud .chapa canvas{height:17.5rem}
#ui .combo{right:3.2rem;top:29rem;text-align:right;transform-origin:100% 50%;transition:opacity .2s;opacity:0}#ui .combo.ver{opacity:1}#ui .combo .x{font-size:9.4rem;color:var(--sol);line-height:.84;display:inline-block}#ui .combo .x.golpe{animation:golpe .2s}@keyframes golpe{from{transform:scale(1.5) rotate(-7deg)}}
#ui .combo .q{font-size:2.6rem}#ui .combo .r{height:1rem;width:19rem;margin:.8rem 0 0 auto;background:rgba(11,47,54,.75);clip-path:polygon(0 0,100% 12%,99% 100%,2% 86%)}#ui .combo .r i{display:block;height:100%;background:var(--rojo);transform-origin:100% 0}
#ui .efectos{left:3.2rem;top:16rem;display:grid;gap:.9rem}#ui .efecto{position:relative;display:flex;align-items:center;gap:1.1rem;padding:.8rem 1.6rem .7rem 1rem;font-size:2.2rem;color:var(--crema);width:max-content;animation:caja .2s}#ui .efecto::before{content:"";position:absolute;inset:0;background:var(--tinta);opacity:.86;clip-path:polygon(0 6%,99% 0,97% 100%,1% 94%)}#ui .efecto::after{content:"";position:absolute;left:0;bottom:0;height:.5rem;width:100%;background:var(--c);transform-origin:0 0;transform:scaleX(var(--k,1))}#ui .efecto .ic{position:relative;color:var(--c);width:2.8rem;height:2.8rem}#ui .efecto span{position:relative}
#ui .grito{left:0;top:14.2rem;width:100%;display:grid;justify-items:center}#ui .grito .g{display:grid;justify-items:center;width:max-content}
#ui .grito .a{white-space:nowrap;font-size:var(--s);color:var(--crema);-webkit-text-stroke:.16em #0b2f36;paint-order:stroke fill;transform:rotate(-2.5deg)}#ui .grito .b{position:relative;margin-top:.35rem;font-size:2.7rem;color:var(--tinta);padding:.6rem 1.5rem .45rem;transform:rotate(-1deg);white-space:pre}#ui .grito .b::before{content:"";position:absolute;inset:0;background:var(--crema);clip-path:polygon(0 8%,99% 0,100% 90%,1% 100%);z-index:-1}
#ui .grito .g{isolation:isolate;animation:pega .3s cubic-bezier(.2,1.3,.4,1)}@keyframes pega{0%{transform:scale(2.3) rotate(5deg);opacity:0}45%{opacity:1}100%{transform:none}}#ui .grito .g.fuera{transition:.2s;opacity:0;transform:translateY(-2.4rem) scale(.94)}
#ui .grito .crash .a{color:var(--sol)}#ui .grito .big .a{color:var(--sol)}#ui .grito .big .a,#ui .grito .bad .a{position:relative;padding:.12em .42em .02em}
#ui .grito .big .a::before,#ui .grito .bad .a::before{content:"";position:absolute;inset:-.06em -.12em;background:var(--rojo);z-index:-1;clip-path:polygon(0 20%,4% 0,97% 7%,100% 32%,97.5% 52%,100% 86%,95% 100%,3% 92%,0 70%,2% 46%)}#ui .grito .big .b::before{background:var(--crema)}
#ui .grito .bad .a::before{background:var(--tinta)}#ui .grito .bad .a{color:#ff7a5c}
#ui .contra{left:50%;top:27.5%;width:44rem;margin-left:-22rem;text-align:center;display:none}#ui .contra.ver{display:block;animation:parpa .7s infinite}@keyframes parpa{0%,60%{opacity:1}61%,100%{opacity:.35}}#ui .contra svg{width:15rem;display:block;margin:0 auto .6rem;overflow:visible}#ui .contra .n{font-size:4.6rem;color:var(--sol)}
#ui .detras{left:50%;bottom:2.2rem;width:0;display:none}#ui .detras.ver{display:block}#ui .detras>div{position:absolute;bottom:0;transform:translateX(-50%);text-align:center;white-space:nowrap;font-size:2.3rem}#ui .detras svg{display:block;width:5rem;margin:0 auto .3rem;color:var(--c);overflow:visible}
#ui .cuenta3{left:50%;top:43%;width:0}#ui .cuenta3 b{position:absolute;transform:translate(-50%,-50%);font-size:30rem;font-weight:400;white-space:nowrap;color:var(--crema);-webkit-text-stroke:3.4rem #0b2f36;paint-order:stroke fill;animation:tres .95s cubic-bezier(.1,.9,.2,1) forwards}#ui .cuenta3 b.ya{color:var(--sol);font-size:19rem}@keyframes tres{0%{transform:translate(-50%,-50%) scale(2.4) rotate(9deg);opacity:0}16%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-4deg)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(.82) rotate(-4deg)}}
.ensayo{position:fixed;z-index:101;left:50%;top:43%;font:400 19rem/1 Marea,Impact,sans-serif;white-space:nowrap;color:#0a0605;-webkit-text-stroke:3.4rem #0a0605;paint-order:stroke fill;pointer-events:none;opacity:.005;animation:ensayo .95s infinite}@keyframes ensayo{0%{transform:translate(-50%,-50%) scale(2.4) rotate(9deg);opacity:.005}100%{transform:translate(-50%,-50%) scale(.82) rotate(-4deg);opacity:.005}}
#ui .revive{left:50%;top:15rem;translate:-50% 0;display:none;align-items:center;gap:2.4rem;padding:2rem 4.4rem 2rem 2.8rem;isolation:isolate;white-space:nowrap}#ui .revive.ver{display:flex;animation:pega .3s cubic-bezier(.2,1.3,.4,1)}
#ui .revive::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--tinta);opacity:.95;clip-path:polygon(0 14%,3% 0,46% 4%,97.5% 0,100% 30%,98% 54%,100% 88%,95% 100%,50% 96%,2.5% 100%,0 72%,1.4% 44%)}
#ui .revive .aro{position:relative;width:10rem;height:10rem}#ui .revive .aro svg{width:100%;height:100%;transform:rotate(-90deg)}#ui .revive circle{fill:none;stroke:rgba(243,227,195,.2);stroke-width:13}#ui .revive circle.q{stroke:var(--sol);stroke-dasharray:100}
#ui .revive .aro b{position:absolute;inset:0;display:grid;place-items:center;font-weight:400;font-size:5.4rem;padding-top:.4rem}
#ui .revive h2{font-size:6rem;line-height:.95;color:#ff7a5c}#ui .revive p{display:flex;align-items:center;gap:1.1rem;font-size:3rem;margin-top:.9rem}#ui .revive kbd{font-size:2.8rem;padding:.6rem 1.2rem .45rem;margin:0}#ui .revive em{font-style:normal;color:var(--sol);font-size:3.6rem}#ui .revive .ic{color:var(--sol);width:2.8rem;height:2.8rem;margin-left:-.4rem}
#ui .franja{left:0;right:0;height:7.5vh;background:#000;transition:transform .5s;transform:translateY(-101%);top:0}#ui .franja.b{top:auto;bottom:0;transform:translateY(101%)}#ui .cine .franja{transform:none}
#ui .cine>div:not(.franja):not(.grito){opacity:0;transition:opacity .3s}
@media (prefers-reduced-motion:reduce){#ui .marea path,#ui .logo .sol{animation:none}}
`;
