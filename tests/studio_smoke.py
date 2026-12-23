"""Exercise the built app through its web entry point. All fixtures are synthetic or made at runtime."""
import argparse, base64, io, json, os, threading, zipfile
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit,unquote
from PIL import Image
from playwright.sync_api import sync_playwright,expect
a=argparse.ArgumentParser()
a.add_argument('--site',type=Path,required=True)
a.add_argument('--prior',type=Path,help='optional v0.2.0 build on same origin, for authentic migration')
a.add_argument('--out',type=Path,required=True)
a.add_argument('--firefox',help='Firefox executable instead of Playwright Chromium')
args=a.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
class Serve(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  parts=unquote(urlsplit(path).path).lstrip('/').split('/')
  where=args.prior if parts[0]=='old' else args.site
  if not where or parts[0] not in ('old','goal4-team-editor') or '..' in parts:return '/nonexistent'
  return str(where.resolve().joinpath(*parts[1:]))
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Serve);threading.Thread(target=server.serve_forever,daemon=True).start()
root='http://127.0.0.1:'+str(server.server_port)+'/';url=root+'goal4-team-editor/'
img=Image.new('RGBA',(47,39),(225,42,197,255));img.putpixel((0,0),(0,0,0,0));bio=io.BytesIO();img.save(bio,format='PNG');png=bio.getvalue()
record={}
with sync_playwright() as pw:
 br=pw.firefox.launch(executable_path=args.firefox) if args.firefox else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
 cx=br.new_context(viewport={'width':1366,'height':940});pg=cx.new_page();pg.set_default_timeout(6000);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
 def button(s):return pg.get_by_role('button',name=s,exact=True)
 def click(s):button(s).click()
 def close():pg.locator('#close').click()
 def ready():pg.evaluate('window.TeamForgeReady');assert pg.evaluate('ClubVault.isReady()')
 def saved():pg.evaluate('ClubVault.flush()')
 def library():pg.locator('#collection').click();pg.locator('.clubCard').first.wait_for()
 def backup(): 
  with pg.expect_download() as e:click('Скачать копию коллекции')
  e.value.save_as(out/'library.zip');return zipfile.ZipFile(out/'library.zip')
 def waitCards(n):pg.wait_for_function('(n)=>document.querySelectorAll(".clubCard").length===n',arg=n)
 if args.prior:
  pg.goto(root+'old/');pg.evaluate("""()=>{loadT(classicTeam(2),5);team.ru='Миграция';set(bank,33,12);persist();render()}""");legacy=pg.evaluate("localStorage.getItem(prefix+'draft')");assert legacy
 pg.goto(url);ready();saved();pg.wait_for_function("document.querySelectorAll('.rosterCell').length===6")
 if args.prior:assert pg.evaluate("localStorage.getItem(prefix+'draft')") ==legacy and pg.evaluate("team.ru")=='Миграция' and pg.evaluate('player')==5
 if not args.prior:pg.locator('.rosterCell').nth(5).click();saved()
 library();waitCards(1);assert pg.locator('.clubBadge').count()==1 and pg.locator('.clubFaces canvas').count()==6
 click('Дублировать открытую');pg.locator('#shade').wait_for(state='hidden');library();waitCards(2)
 pg.locator('.clubCard.current').get_by_role('button',name='Назвать').click();pg.get_by_label('Локальное название',exact=True).fill('Гости');click('Сохранить название');pg.get_by_label('Поиск по командам').fill('Гости');waitCards(1);pg.get_by_label('Поиск по командам').fill('');waitCards(2);close()
 pg.locator('#bulkTool').click();orig=pg.evaluate('team.players.map(x=>x.head)')
 click('Выбрать всех шестерых');pg.get_by_label('Найти',exact=True).select_option('1');pg.get_by_label('Заменить на',exact=True).select_option('11');click('Применить к выбранным');pg.locator('#shade').wait_for(state='hidden');saved();changed=pg.evaluate('team.players.map(x=>x.head)');assert all(a!=b for a,b in zip(orig,changed))
 pg.locator('#revertTool').click();pg.wait_for_function('arr=>team.players.every((q,i)=>q.head===arr[i])',arg=orig)
 pg.locator('#bulkTool').click();pg.get_by_label('Операция').select_option('detail');pg.get_by_label('Откуда брать').select_option('1');pg.get_by_label('Отразить по горизонтали').check();pg.get_by_label('Ширина',exact=True).fill('11');pg.get_by_label('Слева, пикс.').fill('4');click('Применить к выбранным');pg.locator('#shade').wait_for(state='hidden');saved();assert pg.evaluate('team.players.slice(0,5).map(x=>x.head)')==orig[:5];assert pg.evaluate('team.players[5].head')!=orig[5]
 prev=pg.evaluate('team.players.map(q=>q.head)');pg.evaluate("()=>{team.players[0].pal[0]='#1c4529';persist()}");saved();pg.locator('#bulkTool').click();pg.get_by_label('Операция').select_option('palette');pg.get_by_label('Откуда брать').select_option('0');click('Применить к выбранным');pg.locator('#shade').wait_for(state='hidden');assert pg.evaluate("team.players[5].pal[0].toLowerCase()")=='#1c4529' and pg.evaluate('team.players.map(q=>q.head)')==prev
 pg.locator('#fitting').click();assert pg.locator('.fittingPitch canvas').count()==6
 for s in ['run','kick','fall']:
  pg.get_by_label('Движение',exact=True).select_option(s);click('Следующий кадр');assert pg.locator('.filmStatus').inner_text();assert pg.evaluate("Array.from(document.querySelectorAll('.fittingCell canvas')).every(c=>c.getContext('2d').getImageData(0,0,72,64).data.some(x=>x))")
 pg.screenshot(path=str(out/'fitting-desktop.png'));click('Проверить для игры');pg.get_by_role('heading',name='Проверка перед экспортом').wait_for();assert not pg.get_by_role('heading',name='Исправить перед экспортом').count()
 assert pg.evaluate("""()=>{let t=tc(team);t.players[0].head=b64(new Uint8Array(8192));let warn=Fitting.basicCheck(t).warnings.length;t.players.pop();return warn>0&&Fitting.basicCheck(t).errors.length>0}""")
 close();library();click('Сохранить версию');click('История команды');pg.locator('.historyRow').first.wait_for();assert pg.locator('.historyRow').count()>=3;last=pg.locator('.historyRow').last;last.get_by_role('button',name='Восстановить').click();click('Подтвердить');pg.locator('#shade').wait_for(state='hidden');saved();pg.wait_for_function('arr=>team.players.every((q,i)=>q.head===arr[i])',arg=orig)
 library();click('Выбрать все');z=backup();assert len(json.loads(z.read('collection.json'))['entries'])==2
 with pg.expect_download() as ev:click('Скачать игровые моды')
 ev.value.save_as(out/'modset.zip');mods=zipfile.ZipFile(out/'modset.zip');assert len(mods.namelist())==2 and all(any(x.endswith('manifest.json') for x in zipfile.ZipFile(io.BytesIO(mods.read(n))).namelist()) for n in mods.namelist())
 with pg.expect_file_chooser() as fc:click('Восстановить из копии')
 fc.value.set_files(out/'library.zip');waitCards(4);close();pg.reload();ready();library();waitCards(4);assert pg.locator('.clubFaces canvas').count()==24;close()
 if args.prior:assert pg.evaluate("localStorage.getItem(prefix+'draft')")==legacy
 record['collection']='Old v1 unchanged; duplicate/name/search, checkpoints and restore, 2-mod grouped ZIP, backup and additive 2→4 restore, reload.'
 # No network secrets or external traffic before explicit confirmed send to a mock provider.
 seen=[];model='test-model';sentinel='not-a-real-credential';mock='https://provider.invalid/v1/images/generations'
 def handler(route):
  req=route.request;seen.append((req.method,req.post_data_json if req.method=='POST' else None))
  hdr={'Access-Control-Allow-Origin':root.rstrip('/'),'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization,content-type'}
  if req.method=='OPTIONS':route.fulfill(status=204,headers=hdr);return
  assert req.headers.get('authorization')=='Bearer '+sentinel
  route.fulfill(status=200,headers=hdr,content_type='application/json',body=json.dumps({'data':[{'b64_json':base64.b64encode(png).decode()}]}))
 cx.route(mock,handler);pg.locator('#aiTool').click();pg.get_by_label('Как должен выглядеть рисунок').fill('Синяя молния');assert not seen
 before=pg.evaluate('JSON.stringify(team)');pg.get_by_label('Назначение').select_option('badge')
 with pg.expect_file_chooser() as fc:click('Открыть PNG с устройства')
 fc.value.set_files({'name':'test.png','mimeType':'image/png','buffer':png});button('Применить рисунок').wait_for();expect(button('Применить рисунок')).to_be_enabled(timeout=6500);assert pg.evaluate('JSON.stringify(team)')==before
 click('Отмена');assert pg.evaluate('JSON.stringify(team)')==before and not seen
 pg.locator('#aiTool').click();pg.get_by_label('Как должен выглядеть рисунок').fill('Синяя молния');click('Подключить свой API');frame=pg.frame_locator('.aiEndpoint');frame.get_by_label('Адрес HTTPS API').fill('https://provider.invalid/v1');frame.get_by_label('Модель генерации').fill(model);frame.get_by_label('Ключ только').fill(sentinel);assert not seen
 pg.once('dialog',lambda d:d.accept());frame.locator('#generate').click();expect(button('Применить рисунок')).to_be_enabled(timeout=6500)
 assert frame.locator('#token').input_value()=='' and not pg.evaluate("s=>JSON.stringify(localStorage).includes(s)||JSON.stringify(team).includes(s)",sentinel)
 body=next(data for method,data in seen if method=='POST');assert set(body)=={'model','prompt','n'} and 'Синяя молния' in body['prompt'] and 'data:image' not in body['prompt']
 pg.screenshot(path=str(out/'ai-review.png'));click('Применить рисунок');pg.locator('#shade').wait_for(state='hidden');saved();after=json.loads(pg.evaluate('JSON.stringify(team)'));b=json.loads(before);assert [i for i in range(6) if after['players'][i]['head']!=b['players'][i]['head']]==[5] and after['badge']==b['badge']
 pg.locator('#revertTool').click();saved();pg.wait_for_function('s=>JSON.stringify(team)===s',arg=before)
 pg.locator('#aiTool').click();pg.get_by_label('Назначение').select_option('badge')
 with pg.expect_file_chooser() as fc:click('Открыть PNG с устройства')
 fc.value.set_files({'name':'test.png','mimeType':'image/png','buffer':png});expect(button('Применить рисунок')).to_be_enabled(timeout=6500);click('Применить рисунок');pg.locator('#shade').wait_for(state='hidden');saved();after=json.loads(pg.evaluate('JSON.stringify(team)'));assert after['players']==b['players'] and after['badge']!=b['badge']
 # Hand the actual exported modified team to the independent native release oracle.
 pg.locator('#share').click()
 with pg.expect_download() as e:click('Скачать игровой мод · ZIP')
 e.value.save_as(out/'modified-mod.zip')
 with pg.expect_download() as e:pg.get_by_role('button',name='Скачать шаблон игры').click()
 e.value.save_as(out/'modified-sheet.png');close()
 (out/'modified-art.sha256').write_text(pg.evaluate('()=>sha(serializeArt(team))'))
 # Bad PNG and provider failure must not change any graphics; prove Cancel/secret clearing.
 pg.locator('#aiTool').click();pg.get_by_label('Как должен выглядеть рисунок').fill('Без результата');
 with pg.expect_file_chooser() as fc:click('Открыть PNG с устройства')
 fc.value.set_files({'name':'bad.png','mimeType':'image/png','buffer':b'not PNG'})
 expect(pg.get_by_text('Не применено:',exact=False)).to_be_visible();expect(button('Применить рисунок')).to_be_disabled()
 cx.unroute(mock);cx.route(mock,lambda route:route.fulfill(status=503,headers={'Access-Control-Allow-Origin':root.rstrip('/'),'Access-Control-Allow-Headers':'*'},content_type='application/json',body='{}'))
 click('Подключить свой API');frame=pg.frame_locator('.aiEndpoint');frame.locator('#endpoint').fill('https://provider.invalid/v1');frame.locator('#model').fill(model);frame.locator('#token').fill(sentinel);pg.once('dialog',lambda d:d.accept());frame.locator('#generate').click();expect(frame.locator('#status')).to_contain_text('HTTP 503');expect(button('Применить рисунок')).to_be_disabled();assert frame.locator('#token').input_value()=='';close()
 assert pg.evaluate('JSON.stringify(team)')==json.dumps(after,ensure_ascii=False,separators=(',',':'))
 assert not errs,errs;record['ai']='Offline original PNG import for badge, cancel, text-only authenticated mock for one head, undo. No live credentials.'
 mb=br.new_context(has_touch=True,is_mobile=not bool(args.firefox),viewport={'width':393,'height':852});m=mb.new_page();m.on('pageerror',lambda e:errs.append(str(e)));m.goto(url);m.evaluate('TeamForgeReady');m.locator('#collection').tap();m.locator('.clubCard').first.wait_for();assert m.evaluate('document.documentElement.scrollWidth===innerWidth');m.screenshot(path=str(out/'collection-mobile.png'));m.locator('#close').tap();m.locator('#fitting').tap();m.get_by_label('Движение').select_option('fall');m.get_by_role('button',name='Следующий кадр').tap();assert m.locator('.fittingCell canvas').count()==6 and m.evaluate('document.documentElement.scrollWidth===innerWidth');m.screenshot(path=str(out/'fitting-mobile.png'));m.locator('#close').tap();m.locator('#bulkTool').tap();m.get_by_label('Операция').select_option('detail');assert m.evaluate('document.documentElement.scrollWidth===innerWidth')
 assert not errs,errs;record['platform']='Desktop 1366x940, 393x852 touch, zero page errors';print(json.dumps(record,ensure_ascii=False,indent=2));(out/'studio-results.json').write_text(json.dumps(record,indent=2));br.close();server.shutdown()

