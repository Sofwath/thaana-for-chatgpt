"""Local-only JSON adapter for plain-text operations."""
import json,subprocess
from http.server import BaseHTTPRequestHandler,HTTPServer
from . import call
METHODS={'restoreFili','stripFili','transliterate','searchKey','morphology','reviewSentence','findIslands','findAtolls','validate','toLatin','keyboardText'}
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        if self.headers.get('Host')!='127.0.0.1:'+str(self.server.server_port) or 'Origin' in self.headers:
            return self.send_error(403)
        if self.path!='/v1/text':return self.send_error(404)
        if self.headers.get_content_type()!='application/json':return self.send_error(415)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=65536:return self.send_error(413)
            req=json.loads(self.rfile.read(n))
            method,text=req['method'],req['text']
            if method not in METHODS or not isinstance(text,str) or len(text)>4096:raise ValueError()
            data=json.dumps({'result':call(method,text)}).encode()
        except (ValueError,KeyError,TypeError,RecursionError):return self.send_error(400)
        except (OSError,subprocess.TimeoutExpired):return self.send_error(503)
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
if __name__=='__main__':
    with HTTPServer(('127.0.0.1',48722),Handler) as server:server.serve_forever()
