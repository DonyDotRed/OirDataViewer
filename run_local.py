"""Optional loopback-only static file server. No dependencies. Python 3.8+."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import webbrowser, json, re, os, sys
ROOT=Path(__file__).resolve().parent
def inventory():
    for p in sorted((ROOT/'IRData').glob('*')):
        if p.is_file() and not p.is_symlink() and p.suffix.lower()=='.ird':
            yield {'name':p.name,'bytes':p.stat().st_size}
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get('Host') not in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}'):
            self.send_error(403)
            return
        path=unquote(urlsplit(self.path).path)
        if path=='/ird-list.json':
            body=json.dumps(list(inventory())).encode()
            self.send_response(200)
            self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if not re.fullmatch(r'/(index\.html|style\.css|js/[a-z]+\.js|reader/[pbr][0-9]+\.webp|IRData/[A-Za-z]{1,2}-[0-9]{1,3}[mn]?\.[iI][rR][dD]|originals/(ICRP130\.pdf|RHRI\.pdf|Basics\.pdf|Basics\.ppt|RHRI\.pptx))?',path) or (ROOT/path[1:]).is_symlink():
            self.send_error(404)
            return
        super().do_GET()
    do_HEAD=do_GET
    def list_directory(self,path):
        self.send_error(403)
    def log_message(self,*args): pass
    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        super().end_headers()
if __name__=='__main__':
    os.chdir(ROOT)
    try:
        srv=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
    except OSError:
        srv=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    url=f'http://127.0.0.1:{srv.server_port}/'
    print('OIR Lab',url,'- Ctrl+C to stop',flush=True)
    if '--no-browser' not in sys.argv: webbrowser.open(url)
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
    finally: srv.server_close()
