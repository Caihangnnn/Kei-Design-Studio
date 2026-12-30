"""Single-user disk mode. Localhost only, explicit asset paths, no game writes."""
import argparse, json, mimetypes, os, secrets, subprocess, sys, threading, time, urllib.parse, urllib.request, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT/'workspace'
FILE = WORK/'design.json'
BACKUPS = WORK/'backups'
TOKEN = secrets.token_urlsafe(28)
LOCK = threading.Lock()
UPDATE = threading.Lock()
LAST_TOUCH = time.monotonic()
LAST_COPY = -301.
MAX_BYTES=16*1024*1024
def rev():
    return str(FILE.stat().st_mtime_ns) if FILE.is_file() else '0'
def state():
    if not FILE.exists():return None
    return json.loads(FILE.read_text(encoding="utf-8-sig"))
def save(data):
    global LAST_COPY
    if not isinstance(data,dict) or data.get('schema')!=1 or not isinstance(data.get('boards'),list) or not data['boards']:
        raise ValueError('工作区结构不完整')
    raw=json.dumps(data,ensure_ascii=False,indent=2,allow_nan=False)
    if len(raw.encode('utf8'))>MAX_BYTES:raise ValueError('工作区已超出 16 MB，请减少上传的图像。')
    WORK.mkdir(exist_ok=True)
    if FILE.exists() and time.monotonic()-LAST_COPY>=300:
        state()  # Never replace an unreadable design.
        BACKUPS.mkdir(exist_ok=True)
        target=BACKUPS/time.strftime('design-%Y%m%d-%H%M%S.json')
        if not target.exists():target.write_bytes(FILE.read_bytes())
        LAST_COPY=time.monotonic()
        for path in sorted(BACKUPS.glob('design-????????-??????.json'))[:-40]:
            if path.is_file() and not path.is_symlink():path.unlink()
    tmp=WORK/('design-'+secrets.token_hex(7)+'.tmp')
    try:
        with tmp.open('x',encoding='utf8') as fp:
            fp.write(raw)
            fp.flush()
            os.fsync(fp.fileno())
        os.replace(tmp,FILE)
    finally:
        tmp.unlink(missing_ok=True)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def reply(self,data,code=200,mime='application/json',etag=None):
        if isinstance(data,(dict,list)):data=json.dumps(data,ensure_ascii=False)
        if isinstance(data,str):data=data.encode('utf8')
        self.send_response(code)
        self.send_header('Content-Type',mime+('; charset=utf-8' if mime.startswith(('application/json','text/','application/javascript')) else ''))
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','private, no-cache' if etag else 'no-store')
        if etag:self.send_header('ETag',etag)
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Referrer-Policy','no-referrer')
        self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass
    def accept_local(self):
        global LAST_TOUCH
        host='127.0.0.1:'+str(self.server.server_port)
        origin=self.headers.get('Origin')
        if self.headers.get('Host')!=host or (origin and origin!='http://'+host) or self.headers.get('Sec-Fetch-Site')=='cross-site':
            self.reply('仅限本机访问',403,'text/plain');return False
        LAST_TOUCH=time.monotonic()
        return True
    def do_GET(self):
        if not self.accept_local():return
        path=urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if path=='/studio/ping':return self.reply(dict(studio='kei-studio-v1'))
        if path=='/studio/state':
            try:
                with LOCK:return self.reply(dict(studio=1,project=state(),revision=rev(),token=TOKEN))
            except (ValueError,OSError):return self.reply('本地设计文件读取失败',500,'text/plain')
        if path=='/studio/history':
            files=list(reversed(sorted(BACKUPS.glob('design-????????-??????.json'))))
            return self.reply([{'name':x.name,'time':int(x.stat().st_mtime*1000),'size':x.stat().st_size} for x in files if x.is_file() and not x.is_symlink()])
        if path.startswith('/studio/history/'):
            name=path.split('/')[-1]
            if name in {f.name for f in BACKUPS.glob('design-????????-??????.json') if f.is_file() and not f.is_symlink()}:
                return self.reply((BACKUPS/name).read_bytes())
            return self.reply('未找到备份',404,'text/plain')
        rel=path[1:] or 'index.html'
        if '\\' in rel or ':' in rel or '..' in rel or '\x00' in rel:return self.reply('Not found',404,'text/plain')
        p=(ROOT/rel).resolve()
        allowed=(p==ROOT/'index.html') or any(p.is_relative_to(ROOT/b) for b in ('app','media','data'))
        if not allowed or not p.is_file() or p.suffix not in {'.html','.js','.css','.svg','.png','.webp','.txt','.jpg'}:
            return self.reply('Not found',404,'text/plain')
        mime={'.js':'application/javascript','.svg':'image/svg+xml','.webp':'image/webp'}.get(p.suffix,mimetypes.guess_type(str(p))[0] or 'application/octet-stream')
        tag=None
        if mime.startswith('image/') and rel.startswith('media/'):
            stat=p.stat()
            tag=f'"{stat.st_mtime_ns}-{stat.st_size}"'
            if self.headers.get('If-None-Match')==tag:return self.reply(b'',304,mime,tag)
        self.reply(p.read_bytes(),mime=mime,etag=tag)
    def do_POST(self):
        if not self.accept_local():return
        if self.headers.get('X-Studio-Token')!=TOKEN or self.headers.get_content_type()!='application/json':
            return self.reply('本地会话已过期，请导出备份并刷新',403,'text/plain')
        try:
            length=int(self.headers.get('Content-Length','0'))
            if length<=0 or length>MAX_BYTES:return self.reply('工作区过大',413,'text/plain')
            data=json.loads(self.rfile.read(length))
            if self.path=='/studio/save':
                with LOCK:
                    if data['revision']!=rev():return self.reply('版本冲突',409,'text/plain')
                    save(data['project'])
                    return self.reply(dict(revision=rev()))
            if self.path=='/studio/rebuild':
                if not UPDATE.acquire(blocking=False):return self.reply('资料正在更新',429,'text/plain')
                try:
                    result=subprocess.run([sys.executable,'-B','-X','utf8',str(ROOT/'tools/build.py')],cwd=ROOT,capture_output=True,timeout=150,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
                    if result.returncode:return self.reply(result.stderr.decode('utf8','replace')[-400:],500,'text/plain')
                    return self.reply({'ok':True})
                finally:UPDATE.release()
            return self.reply('Not found',404,'text/plain')
        except (ValueError,KeyError,TypeError,OSError,subprocess.TimeoutExpired) as e:
            return self.reply('操作失败：'+str(e)[:170],400,'text/plain')
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--port',type=int,default=18742)
    ap.add_argument('--no-open',action='store_true')
    ap.add_argument('--idle',type=int,default=300)
    args=ap.parse_args()
    for port in range(args.port,args.port+5):
        url=f'http://127.0.0.1:{port}/'
        try:
            server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
            break
        except OSError:
            try:
                if json.load(urllib.request.urlopen(url+'studio/ping',timeout=1)).get('studio')=='kei-studio-v1':
                    if not args.no_open:webbrowser.open(url)
                    return
            except Exception:pass
    else:raise RuntimeError("无法开启本地端口")
    if not args.no_open:webbrowser.open(url)
    if sys.stdout:print(url,flush=True)
    server.timeout=1
    while args.idle<=0 or time.monotonic()-LAST_TOUCH<args.idle or UPDATE.locked():
        server.handle_request()
    server.server_close()
if __name__=='__main__':main()

