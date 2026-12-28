"""Prueba paginas del juego en Edge headless con GPU real (solo stdlib, via CDP).

python tools/shot.py URL [--size 1600x900] [--uncapped] [--quiet] [--movil [DPR]] [-a ACCION ...]
--movil emula un telefono: puntero de dedo, pantalla DPR (2 por defecto) y agente de Android; --size va en px CSS (844x390)
ACCIONES (en orden):
  wait:EXPR[@SEG]     espera a que EXPR sea truthy (90 s por defecto)
                      (corta al instante si un <script>/modulo devuelve error HTTP)
  sleep:SEG
  shot:RUTA.png       captura (o .jpg)
  eval:JS             evalua (admite await) e imprime el resultado en JSON
  evalfile:RUTA.js    igual, leyendo el JS de un fichero
  down:Code / up:Code / key:Code:SEG   teclado real (KeyW, ArrowLeft, Space, ShiftLeft...)
  click:X,Y
  touch:ID,X,Y        apoya (o mueve) el dedo ID; varios a la vez, los demas siguen apoyados
  lift:ID             levanta el dedo ID
  tap:X,Y             toque corto
  throttle:N          CPU N veces mas lenta (1 = normal)
  size:WxH            cambia el tamano en marcha (girar el telefono)
  fps:SEG             mide FPS y ms/frame (p50/p95/p99) durante SEG segundos
Imprime errores de consola, excepciones y peticiones fallidas. Sale con 1 si hubo excepciones.
"""
import sys, os, json, time, base64, socket, struct, subprocess, tempfile, shutil, urllib.request, argparse

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
VK = {"Space": (32, " "), "Enter": (13, "Enter"), "Escape": (27, "Escape"), "Backspace": (8, "Backspace"), "Tab": (9, "Tab"),
      "ShiftLeft": (16, "Shift"), "ControlLeft": (17, "Control"), "ArrowLeft": (37, "ArrowLeft"),
      "ArrowUp": (38, "ArrowUp"), "ArrowRight": (39, "ArrowRight"), "ArrowDown": (40, "ArrowDown")}


class WS:
    def __init__(self, url):
        hostport, path = url[5:].split("/", 1)
        h, p = hostport.split(":")
        self.s = socket.create_connection((h, int(p)))
        self.s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        k = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall(f"GET /{path} HTTP/1.1\r\nHost: {hostport}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                       f"Sec-WebSocket-Key: {k}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            self.buf += self.s.recv(4096)
        self.buf = self.buf.split(b"\r\n\r\n", 1)[1]

    def _need(self, n, off):
        while len(self.buf) < off + n:
            d = self.s.recv(1 << 20)
            if not d:
                raise ConnectionError("cerrado")
            self.buf += d

    def send(self, txt):
        d = txt.encode(); n = len(d)
        h = b"\x81" + (bytes([0x80 | n]) if n < 126 else b"\xfe" + struct.pack(">H", n) if n < 65536 else b"\xff" + struct.pack(">Q", n))
        self.s.sendall(h + b"\0\0\0\0" + d)

    def recv(self, timeout):
        """Mensaje completo o None si vence el plazo (sin perder bytes parciales)."""
        end = time.time() + timeout; out = b""; off = 0
        try:
            while True:
                self.s.settimeout(max(0.001, end - time.time()))
                self._need(2, off); b0, b1 = self.buf[off], self.buf[off + 1]; o = off + 2; n = b1 & 127
                if n == 126: self._need(2, o); n = struct.unpack(">H", self.buf[o:o + 2])[0]; o += 2
                elif n == 127: self._need(8, o); n = struct.unpack(">Q", self.buf[o:o + 8])[0]; o += 8
                self._need(n, o)
                if b0 & 15 in (0, 1, 2): out += self.buf[o:o + n]
                off = o + n
                if b0 & 0x80 and b0 & 15 in (0, 1, 2):
                    self.buf = self.buf[off:]
                    return out.decode("utf8", "replace")
        except (TimeoutError, socket.timeout, BlockingIOError):
            return None


class Page:
    def __init__(self, size, uncapped, movil=0):
        self.dir = tempfile.mkdtemp(prefix="edge_")
        w, h = size
        flags = [EDGE, "--headless=new", f"--user-data-dir={self.dir}", "--remote-debugging-port=0", f"--window-size={w},{h}",
                 "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--mute-audio",
                 "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu", "--autoplay-policy=no-user-gesture-required",
                 "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--hide-scrollbars",
                 "--force-device-scale-factor=1"]
        if uncapped: flags += ["--disable-frame-rate-limit", "--disable-gpu-vsync"]
        self.p = subprocess.Popen(flags + ["about:blank"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        f = os.path.join(self.dir, "DevToolsActivePort"); t = time.time()
        while not (os.path.exists(f) and os.path.getsize(f)):
            if time.time() - t > 30: raise RuntimeError("Edge no arranca")
            time.sleep(0.05)
        time.sleep(0.1)
        port = open(f).read().split()[0]
        while True:
            tabs = [x for x in json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json")) if x["type"] == "page"]
            if tabs: break
            time.sleep(0.1)
        self.ws = WS(tabs[0]["webSocketDebuggerUrl"]); self.id = 0; self.errors = 0; self.quiet = False; self.reqs = {}; self.fatal = False
        for m in ("Runtime.enable", "Page.enable", "Network.enable", "Log.enable"): self.call(m)
        self.movil = movil; self.fingers = {}; self.metrics(w, h)
        if movil:
            self.call("Emulation.setTouchEmulationEnabled", enabled=True, maxTouchPoints=5)
            self.call("Emulation.setUserAgentOverride", userAgent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", platform="Linux armv8l")
        self.call("Emulation.setFocusEmulationEnabled", enabled=True)

    def metrics(self, w, h):
        self.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=self.movil or 1, mobile=bool(self.movil))

    def touch(self, i, x=None, y=None):
        new = i not in self.fingers
        if x is None:  # en touchEnd van los dedos que se levantan, no los que quedan
            p = self.fingers.pop(i, None)
            if p: self.call("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[{"id": i, "x": p[0], "y": p[1]}])
            return
        self.fingers[i] = (x, y); typ = "touchStart" if new else "touchMove"
        self.call("Input.dispatchTouchEvent", type=typ, touchPoints=[{"id": k, "x": a, "y": b} for k, (a, b) in self.fingers.items()])

    def event(self, m):
        k, p = m.get("method"), m.get("params", {})
        if k == "Runtime.consoleAPICalled":
            if p["type"] in ("error", "assert"): self.errors += 0
            if self.quiet and p["type"] not in ("error", "warning"): return
            print(f"[{p['type']}]", " ".join(str(a.get("value", a.get("description", a.get("type")))) for a in p["args"])[:1500])
        elif k == "Runtime.exceptionThrown":
            self.errors += 1; d = p["exceptionDetails"]
            print("[EXCEPCION]", (d.get("exception") or {}).get("description", d.get("text")), d.get("url", ""), d.get("lineNumber"))
        elif k == "Log.entryAdded": # los avisos de WebGL solo salen por aqui
            e = p["entry"]
            if e.get("level") in ("error", "warning") and e.get("source") != "network": self.avisos = getattr(self, "avisos", 0) + 1; self.avisos > 6 or print("[AVISO]", e.get("text", "")[:300])
        elif k == "Network.requestWillBeSent": self.reqs[p["requestId"]] = p["request"]["url"]
        elif k == "Network.loadingFailed" and not p.get("canceled"): print("[RED]", self.reqs.get(p["requestId"]), p["errorText"])
        elif k == "Network.responseReceived" and p["response"]["status"] >= 400 and "favicon" not in p["response"]["url"]:
            print("[HTTP]", p["response"]["status"], p["response"]["url"])
            if p.get("type") == "Script": self.fatal = True

    def call(self, method, _t=120, **params):
        self.id += 1; me = self.id
        self.ws.send(json.dumps({"id": me, "method": method, "params": params})); end = time.time() + _t
        while time.time() < end:
            r = self.ws.recv(end - time.time())
            if r is None: break
            m = json.loads(r)
            if m.get("id") == me:
                if "error" in m: raise RuntimeError(f"{method}: {m['error']}")
                return m["result"]
            self.event(m)
        raise TimeoutError(method)

    def pump(self, sec):
        end = time.time() + sec
        while time.time() < end:
            r = self.ws.recv(end - time.time())
            if r: self.event(json.loads(r))

    def eval(self, js, _t=120):
        r = self.call("Runtime.evaluate", _t=_t, expression=js, awaitPromise=True, returnByValue=True, replMode=True, userGesture=True)
        if "exceptionDetails" in r:
            self.errors += 1; self.fatal = True
            return "EXCEPCION: " + str((r["exceptionDetails"].get("exception") or {}).get("description", r["exceptionDetails"]["text"]))
        return r["result"].get("value", r["result"].get("description"))

    def key(self, typ, code):
        vk, key = VK.get(code) or ((ord(code[-1]), code[-1].lower()) if code.startswith(("Key", "Digit")) else (0, code))
        self.call("Input.dispatchKeyEvent", type="rawKeyDown" if typ == "down" else "keyUp", code=code, key=key, windowsVirtualKeyCode=vk)

    def close(self):
        try: self.call("Browser.close", _t=3)
        except Exception: pass
        try: self.p.wait(5)
        except Exception: self.p.kill()
        shutil.rmtree(self.dir, ignore_errors=True)


FPS_JS = """await new Promise(r=>{const a=[];let l=performance.now(),e=l+%d;(function f(){const n=performance.now();a.push(n-l);l=n;
if(n<e)requestAnimationFrame(f);else{a.shift();a.sort((x,y)=>x-y);const q=p=>+a[Math.min(a.length-1,Math.floor(a.length*p))].toFixed(2);
r({frames:a.length,fps:+(1000*a.length/a.reduce((x,y)=>x+y,0)).toFixed(1),p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)})}})()})"""


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("url"); ap.add_argument("--size", default="1600x900")
    ap.add_argument("--uncapped", action="store_true"); ap.add_argument("--quiet", action="store_true")
    ap.add_argument("--movil", nargs="?", type=float, const=2, default=0)
    ap.add_argument("-a", action="append", default=[])
    o = ap.parse_args(); url = o.url if "://" in o.url else "http://localhost:8321/" + o.url.lstrip("/")
    sys.stdout.reconfigure(encoding="utf8", errors="replace")
    pg = Page([int(x) for x in o.size.split("x")], o.uncapped, o.movil); pg.quiet = o.quiet; bad = False
    try:
        pg.call("Page.navigate", url=url)
        for a in o.a:
            k, _, v = a.partition(":")
            if k == "wait":
                ex, at, lim = v.rpartition("@")
                if not at or not lim.replace(".", "").isdigit(): ex, lim = v, 90
                t = time.time()
                while not pg.eval(f"(()=>{{try{{return !!({ex})}}catch(e){{return false}}}})()"):
                    if pg.fatal: print("[ABORTADO] fallo previo (script o eval); no se espera a:", ex); bad = True; break
                    if time.time() - t > float(lim): print("[TIMEOUT] wait:", ex); bad = True; break
                    pg.pump(0.15)
                else: print(f"[ok] {ex} en {time.time()-t:.1f}s")
            elif k == "sleep": pg.pump(float(v))
            elif k == "shot":
                jpg = v.lower().endswith((".jpg", ".jpeg"))
                r = pg.call("Page.captureScreenshot", **({"format": "jpeg", "quality": 90} if jpg else {"format": "png"}))
                os.makedirs(os.path.dirname(os.path.abspath(v)), exist_ok=True)
                open(v, "wb").write(base64.b64decode(r["data"])); print("[shot]", v)
            elif k == "eval": print("[eval]", json.dumps(pg.eval(v), ensure_ascii=False))
            elif k == "evalfile": print("[eval]", json.dumps(pg.eval(open(v, encoding="utf8").read()), ensure_ascii=False))
            elif k in ("down", "up"): pg.key(k, v)
            elif k == "key":
                c, _, s = v.partition(":"); pg.key("down", c); pg.pump(float(s or 0.1)); pg.key("up", c)
            elif k == "click":
                x, y = map(float, v.split(","))
                for t in ("mouseMoved", "mousePressed", "mouseReleased"):
                    pg.call("Input.dispatchMouseEvent", type=t, x=x, y=y, button="none" if t == "mouseMoved" else "left", clickCount=0 if t == "mouseMoved" else 1)
            elif k == "touch": i, x, y = v.split(","); pg.touch(int(i), float(x), float(y))
            elif k == "lift": pg.touch(int(v))
            elif k == "tap": x, y = map(float, v.split(",")); pg.touch(9, x, y); pg.pump(0.06); pg.touch(9)
            elif k == "throttle": pg.call("Emulation.setCPUThrottlingRate", rate=float(v))
            elif k == "size": pg.metrics(*[int(x) for x in v.split("x")])
            elif k == "fps": print("[fps]", json.dumps(pg.eval(FPS_JS % int(float(v) * 1000))))
            else: print("accion desconocida:", a); bad = True
        pg.pump(0.1)
    finally:
        pg.close()
    if pg.errors: print(f"{pg.errors} excepciones")
    sys.exit(1 if pg.errors or bad else 0)


if __name__ == "__main__":
    main()
