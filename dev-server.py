#!/usr/bin/env python3
"""Tiny live-reload dev server: python3 dev-server.py [port]. Dev only; injects a reload script into served HTML."""
import os, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
SNIPPET = b"""<script>(function(){var l;setInterval(function(){fetch('/__mtime').then(function(r){return r.text()}).then(function(t){if(l&&t!==l)location.reload();l=t}).catch(function(){})},500)})()</script>"""

def newest():
    m = 0
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if not x.startswith('.')]
        for f in files:
            try: m = max(m, os.stat(os.path.join(d, f)).st_mtime_ns)
            except OSError: pass
    return str(m).encode()

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_GET(self):
        p = self.path.split('?')[0]
        if p == '/__mtime':
            b = newest(); self.send_response(200); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        f = self.translate_path(p)
        if os.path.isdir(f): f = os.path.join(f, 'index.html')
        if f.endswith('.html') and os.path.isfile(f):
            b = open(f, 'rb').read()
            b = b.replace(b'</body>', SNIPPET + b'</body>') if b'</body>' in b else b + SNIPPET
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        super().do_GET()
    def log_message(self, *a): pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
print(f'Serving on http://localhost:{port}', flush=True)
ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
