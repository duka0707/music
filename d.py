from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import socket


if __name__ == "__main__":
    directory = Path(__file__).resolve().parent
    handler = partial(SimpleHTTPRequestHandler, directory=str(directory))
    with ThreadingHTTPServer(("0.0.0.0", 8000), handler) as server:
        address = socket.gethostbyname(socket.gethostname())
        print(f"Open on your phone using the same Wi-Fi: http://{address}:8000", flush=True)
        server.serve_forever()
