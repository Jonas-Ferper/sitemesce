#!/usr/bin/env python3
"""Serve o site MESCE localmente para testes e abre o navegador."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import webbrowser


SITE_DIR = Path(__file__).resolve().parent
PORTS = range(8000, 8021)
LOCAL_HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def servir(port: int) -> None:
    handler = partial(SimpleHTTPRequestHandler, directory=str(SITE_DIR))
    servidor = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"MESCE disponível em http://127.0.0.1:{port}/")
    servidor.serve_forever()


def serves_mesce(port: int) -> bool:
    """Confere se a porta já atende a versão atual do site MESCE."""
    try:
        with LOCAL_HTTP.open(f"http://127.0.0.1:{port}/", timeout=0.6) as response:
            page = response.read().decode("utf-8", errors="replace")
        return all(
            trecho in page
            for trecho in (
                "<title>MESCE:",
                'id="music-play"',
                "music-player.js?v=10",
                'id="liturgia-dia-registro"',
                "inicio.js?v=5",
            )
        )
    except (OSError, urllib.error.URLError, TimeoutError):
        return False


def main() -> int:
    if len(sys.argv) == 3 and sys.argv[1] == "--server":
        servir(int(sys.argv[2]))
        return 0

    for port in PORTS:
        if serves_mesce(port):
            webbrowser.open(f"http://127.0.0.1:{port}/?refresh=mesce-{time.time_ns()}")
            return 0

    falhas = []
    for port in PORTS:
        with tempfile.TemporaryFile() as registro_erro:
            servidor = subprocess.Popen(
                [sys.executable, str(Path(__file__).resolve()), "--server", str(port)],
                cwd=SITE_DIR,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=registro_erro,
                start_new_session=True,
            )
            for _ in range(20):
                if serves_mesce(port):
                    webbrowser.open(f"http://127.0.0.1:{port}/?refresh=mesce-{time.time_ns()}")
                    return 0
                if servidor.poll() is not None:
                    break
                time.sleep(0.15)

            if servidor.poll() is None:
                servidor.terminate()
                try:
                    servidor.wait(timeout=1)
                except subprocess.TimeoutExpired:
                    servidor.kill()
                    servidor.wait()
            registro_erro.seek(0)
            detalhe = registro_erro.read().decode("utf-8", errors="replace").strip()
        if detalhe:
            falhas.append(f"porta {port}: {detalhe.splitlines()[-1]}")

    print("Não foi possível iniciar o site nas portas 8000 a 8020.", file=sys.stderr)
    if falhas:
        print("Falhas detectadas: " + "; ".join(falhas), file=sys.stderr)
    else:
        print("As portas estão ocupadas ou o servidor local foi bloqueado pelo sistema.", file=sys.stderr)
    print("Confira as portas ou tente `python3 abrir_site_local.py --server PORTA` para ver o erro do servidor.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
