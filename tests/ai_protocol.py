"""Exercise the browser's real cross-origin preflight against an isolated TLS fixture.
No external calls. A one-use self-signed localhost certificate and dummy token are created only for this test.
"""
import argparse, base64, io, json, os, ssl, subprocess, tempfile, threading, time
from functools import partial
from pathlib import Path
from http.server import BaseHTTPRequestHandler,SimpleHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image
from playwright.sync_api import sync_playwright,expect
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--site',type=Path,required=True);ap.add_argument('--out',type=Path,required=True);ap.add_argument('--firefox');a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
log=[];begin=threading.Event();release=threading.Event();buf=io.BytesIO();Image.new('RGBA',(7,5),'#d53aac').save(buf,format='PNG');png=buf.getvalue()
class Api(BaseHTTPRequestHandler):
 def do_OPTIONS(self):
  log.append(('options',self.path));self.send_response(204)
  if '/deny/' not in self.path:self.send_header('Access-Control-Allow-Origin','*');self.send_header('Access-Control-Allow-Headers','Content-Type, Authorization');self.send_header('Access-Control-Allow-Methods','POST, OPTIONS')
  self.end_headers()
 def do_POST(self):
  data=json.loads(self.rfile.read(int(self.headers['Content-Length'])));assert self.headers.get('Authorization')=='Bearer local-test-only';assert not self.headers.get('Cookie');assert set(data)=={'model','prompt','n'};log.append(('post',self.path,data['prompt']))
  if '/slow/' in self.path:begin.set();release.wait(8)
  self.send_response(200);self.send_header('Access-Control-Allow-Origin','*')
  mime,body=('image/png',png) if '/raw/' in self.path else ('application/json',json.dumps({'data':[{'b64_json':base64.b64encode(png).decode()}]}).encode())
  self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers()
  try:self.wfile.write(body)
  except (ConnectionError,ssl.SSLError):pass
 def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 t=Path(tmp);subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',str(t/'key'),'-out',str(t/'cert')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 def serve(handler):
  server=ThreadingHTTPServer(('127.0.0.1',0),handler);ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(t/'cert',t/'key');server.socket=ctx.wrap_socket(server.socket,server_side=True);threading.Thread(target=server.serve_forever,daemon=True).start();return server,'https://127.0.0.1:'+str(server.server_port)
 files,app=serve(partial(Quiet,directory=str(a.site.resolve())));api,provider=serve(Api);br=pw.firefox.launch(executable_path=a.firefox) if a.firefox else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage']);ctx=br.new_context(ignore_https_errors=True);ctx.add_cookies([dict(name='testcookie',value='not-a-secret',url=provider+'/')]);p=ctx.new_page();p.set_default_timeout(6500);p.goto(app+'/');p.evaluate('TeamForgeReady');p.locator('#aiTool').click()
 subject=p.get_by_label('Как должен выглядеть рисунок');subject.fill('Эскиз A');initial=p.evaluate('JSON.stringify(team)');frame=p.frame_locator('.aiEndpoint')
 def prepare(path):
  p.get_by_role('button',name='Подключить свой API').click();expect(frame.locator('#token')).to_have_value('');frame.locator('#endpoint').fill(provider+'/'+path);frame.locator('#model').fill('local-test');frame.locator('#token').fill('local-test-only')
 def send():
  p.once('dialog',lambda d:d.accept());frame.locator('#generate').click()
 def disabled():expect(p.get_by_role('button',name='Применить рисунок')).to_be_disabled()
 prepare('slow');send();assert begin.wait(5);subject.fill('Эскиз Б');expect(p.locator('.aiEndpoint')).to_have_count(0);release.set();p.wait_for_timeout(150);disabled();assert p.evaluate('JSON.stringify(team)')==initial
 prepare('new');send();expect(p.get_by_role('button',name='Применить рисунок')).to_be_enabled();assert log[-1][0]=='post' and 'Эскиз Б' in log[-1][2] and 'Эскиз A' not in log[-1][2]
 subject.fill('Сырой PNG');prepare('raw');send();expect(frame.locator('#status')).not_to_contain_text('Ожидаем');disabled();raw_label=frame.locator('#format').locator('option').first.inner_text();raw_error=frame.locator('#status').inner_text();assert 'JSON' in raw_error or 'PNG' in raw_error
 subject.fill('Отказ CORS');prepare('deny');send();expect(frame.locator('#status')).to_contain_text('CORS');disabled();assert not any(x[0]=='post' and '/deny/' in x[1] for x in log);assert any(x[0]=='options' and '/deny/' in x[1] for x in log);assert p.evaluate('JSON.stringify(team)')==initial
 report={'stale_prompt':'old iframe removed; late prior response not applied; new confirmed request contains only new subject','wildcard':'different loopback TLS origins, real OPTIONS and POST with ACAO *, explicitly authorized headers, no cookie sent','deny':'no ACAO: OPTIONS rejected, no POST; visible CORS error','raw_png':'not applied','raw_label':raw_label,'raw_error':raw_error}
 (a.out/'ai-protocol.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));print(json.dumps(report,indent=2,ensure_ascii=False));br.close();files.shutdown();api.shutdown()
