// Llena la cache HTTP con los ficheros que le mandan, en orden y de pocos en pocos (ver preload.js).
let queue = [], running = 0;
const next = async () => {
  running++;
  while (queue.length) {
    try {
      const r = await fetch(queue.shift(), { priority: 'low' });
      if (/no-store/.test(r.headers.get('cache-control') ?? '')) queue = []; // el servidor no deja guardar: seria bajarlo dos veces
      await r.arrayBuffer(); // hay que leerlo entero para que quede en la cache
    } catch { /* sin red o cancelado: ya lo pedira su modulo, que es quien avisa */ }
  }
  running--;
};
onmessage = ({ data }) => { queue.push(...data); while (running < Math.min(4, queue.length + running)) next(); };
