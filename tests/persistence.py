"""IndexedDB consistency checks using ephemeral synthetic clubs and ordinary same-origin tabs.
Only the completion callback of an already committed IndexedDB transaction is paused to
make the scheduling boundary deterministic; the database and app's write logic stay real.
Pass --expect-old to demonstrate the four failures in the 0.3.0 reference build.
"""
import argparse, io, json, os, threading, time, zipfile
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--site',required=True,type=Path);ap.add_argument('--out',required=True,type=Path);ap.add_argument('--firefox');ap.add_argument('--expect-old',action='store_true');ap.add_argument('--prior',type=Path,help='optional v0.3.0 build to exercise an already-imported IndexedDB row');args=ap.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(args.site.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();url='http://127.0.0.1:'+str(server.server_port)+'/'
helpers="""()=>{
 const req=r=>new Promise((yes,no)=>{r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)});
 window.readClubs=async()=>{let d=await req(indexedDB.open('goal4.teamforge.club-vault')),tr=d.transaction(['clubs','history']),[rows,history]=await Promise.all([req(tr.objectStore('clubs').getAll()),req(tr.objectStore('history').getAll())]);d.close();return rows.map(r=>({id:r.id,name:JSON.parse(r.json).ru,rev:r.rev,slot:r.slot,h:history.filter(x=>x.id===r.id).sort((a,b)=>a.rev-b.rev).map(x=>[x.rev,JSON.parse(x.json).ru,x.slot])}))};
 window.testState=async(name,n)=>{team.ru=name;select(n);persist();await ClubVault.flush().catch(()=>{})};
 window.testArmed='';window.testHeld='';window.testLetGo=()=>{};
 const proto=IDBTransaction.prototype,descriptor=Object.getOwnPropertyDescriptor(proto,'oncomplete');
 Object.defineProperty(proto,'oncomplete',{...descriptor,set(fn){const t=this;descriptor.set.call(t,function(evt){const a=window.testArmed,stores=Array.from(t.objectStoreNames),hold=a==='restore'?t.mode==='readwrite'&&t.testSelecting:a==='backup'?t.mode==='readonly'&&stores.includes('clubs'):false;if(!hold)return fn.call(this,evt);window.testArmed='';window.testHeld=a;window.testLetGo=()=>{window.testHeld='';fn.call(t,evt)}})}});
 const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,...rest){if(this.name==='meta'&&value.k==='active'&&window.testArmed==='restore')this.transaction.testSelecting=true;return put.call(this,value,...rest)};
}"""
def result(path):
 with zipfile.ZipFile(path) as z:
  m=json.loads(z.read('collection.json'));return [json.loads(z.read(x['path'])) for x in m['entries']]
results={};errors=[]
with sync_playwright() as pw:
 br=pw.firefox.launch(executable_path=args.firefox) if args.firefox else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
 def page(c):
  p=c.new_page();p.set_default_timeout(6500);p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url);p.evaluate('TeamForgeReady');p.evaluate(helpers);return p
 def waitjs(p,expr):
  for _ in range(250):
   if p.evaluate(expr):return
   time.sleep(.025)
  raise AssertionError('Timed out: '+expr)
 def click(p,s):p.get_by_role('button',name=s,exact=True).click()
 def change(p,name,slot=0):p.evaluate('([a,b])=>testState(a,b)',[name,slot])
 def cp(p):p.evaluate('ClubVault.checkpoint("Контрольная точка")')
 def rows(p):return p.evaluate('readClubs()')
 def library(p):p.locator('#collection').click();p.locator('.clubCard').first.wait_for()
 def state(p):return p.evaluate('[team.ru,player]')
 # Start B, confirm restoration to A, then try changing selection before the active-row callback.
 c=br.new_context();p=page(c);change(p,'Команда А');cp(p);change(p,'Команда Б');cp(p);library(p);click(p,'История команды')
 hist=p.locator('.historyRow');hist.nth(1).get_by_role('button',name='Восстановить').click()
 p.evaluate("window.testArmed='restore'");click(p,'Подтвердить');waitjs(p,"window.testHeld==='restore'")
 prior=rows(p)[0];assert prior['name']=='Команда А',prior
 box=p.locator('.rosterCell').nth(3).bounding_box();p.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
 observed=rows(p)[0]['name'];p.evaluate('testLetGo()');waitjs(p,"document.querySelector('#toast').textContent.includes('Версия восстановлена')");p.evaluate('ClubVault.flush().catch(()=>{})');p.reload();p.evaluate('TeamForgeReady')
 results['restore_interleaving']={'passed':state(p)==['Команда А',0],'after_click_before_presentation':observed,'after_reload':state(p)};c.close()
 # Two independent stale tabs attempt to save different valid drafts and keeper selections.
 c=br.new_context();a=page(c);b=page(c);d=page(c);change(a,'Утверждено',1);change(b,'Синяя',2);change(d,'Зелёная',4)
 got=a.evaluate("""()=>Object.keys(localStorage).filter(k=>k.startsWith('goal4.teamforge.v2.recovery.')).map(k=>{let v=JSON.parse(localStorage[k]);return [v.team?.ru??v.ru,v.slot??null]}).sort()""");assert rows(a)[0]['name']=='Утверждено'
 results['two_stale_tabs']={'passed':sorted(got)==sorted([['Синяя',2],['Зелёная',4]]),'recovered_drafts':got}
 if not args.expect_old:
  b.close();d.close();a.reload();a.evaluate('TeamForgeReady');library(a);recover=a.locator('button[data-recovery]');assert recover.count()==2
  recover.filter(has_text='Синяя').click();a.locator('#shade').wait_for(state='hidden');assert state(a)==['Синяя',2]
 c.close()
 # Interleave a different tab's own legitimate save/checkpoint exactly after export reads its rows.
 c=br.new_context();a=page(c);change(a,'Перед экспортом');cp(a);b=page(c);a.evaluate("window.testArmed='backup'")
 with a.expect_download() as ev:
  a.evaluate("()=>{ClubVault.backupClubs([ClubVault.active]).catch(e=>console.error(e));return true}");waitjs(a,"window.testHeld==='backup'");change(b,'После экспорта',3);cp(b);a.evaluate('testLetGo()')
 path=out/'interleaving.zip';ev.value.save_as(path);item=result(path)[0];names=[x['team']['ru'] for x in item['history']]
 results['snapshot_export']={'passed':item['team']['ru']=='Перед экспортом' and 'После экспорта' not in names,'current':item['team']['ru'],'history_newest':names[0]};c.close()
 # Fill all 24 checkpoints, including current, import without changing anything, save again.
 c=br.new_context();a=page(c)
 for i in range(1,24):change(a,'Версия '+str(i));cp(a)
 before=rows(a)[0];assert len(before['h'])==24 and before['h'][-1][1]==before['name']
 with a.expect_download() as ev:a.evaluate('ClubVault.backupClubs([ClubVault.active])')
 path=out/'full-history.zip';ev.value.save_as(path)
 # Use the same on-disk v1 wire form emitted by v0.3.0, even when testing a newer exporter.
 with zipfile.ZipFile(path) as z:files={k:z.read(k) for k in z.namelist()}
 import hashlib
 m=json.loads(files['collection.json'])
 for e in m['entries']:
  d=json.loads(files[e['path']]);d.pop('rev',None)
  for hh in d['history']:hh.pop('rev',None)
  files[e['path']]=json.dumps(d,ensure_ascii=False,separators=(',',':')).encode();e['sha256']=hashlib.sha256(files[e['path']]).hexdigest()
 files['collection.json']=json.dumps(m).encode()
 legacy=out/'old-v1.zip'
 with zipfile.ZipFile(legacy,'w',compression=zipfile.ZIP_DEFLATED) as z:
  for k,v in files.items():z.writestr(k,v)
 library(a)
 with a.expect_file_chooser() as fc:click(a,'Восстановить из копии')
 fc.value.set_files(legacy);a.locator('.clubCard:not(.current)').get_by_role('button',name='Открыть').click();a.locator('#shade').wait_for(state='hidden');a.evaluate('ClubVault.flush()')
 active=a.evaluate('ClubVault.active');assert active!=before['id'];r=next(x for x in rows(a) if x['id']==active);cp(a);after=next(x for x in rows(a) if x['id']==active)
 results['full_legacy_history']={'passed':r['h']==after['h'] and r['rev']==r['h'][-1][0],'before_checkpoint_rev':r['rev'],'latest_archive_rev':r['h'][-1][0],'oldest_after_first':after['h'][1][1],'duplicate_last':after['h'][-1][1]==after['h'][-2][1]}
 if not args.expect_old:
  entry=result(path)[0];assert entry['rev']==before['rev'] and [h['rev'] for h in entry['history']]==[v[0] for v in reversed(before['h'])]
  change(a,'Следующий',5)
  with a.expect_download() as ev:a.evaluate('ClubVault.backupClubs([ClubVault.active])')
  nextpack=out/'uncheckpointed.zip';ev.value.save_as(nextpack);j=result(nextpack)[0];assert j['rev']>j['history'][0]['rev'] and j['slot']==5
  preids={x['id'] for x in rows(a)};library(a)
  with a.expect_file_chooser() as fc:click(a,'Восстановить из копии')
  fc.value.set_files(nextpack);waitjs(a,'document.querySelectorAll(".clubCard").length===3');insert=next(v for v in rows(a) if v['id'] not in preids);assert insert['rev']==j['rev'] and insert['h']==after['h'] and insert['slot']==5
  results['explicit_archive']={'passed':True,'identity_preserved':True,'uncheckpointed_current_separate':True}
 c.close()
 if args.prior and not args.expect_old:
  import mimetypes
  c=br.new_context();a=c.new_page()
  def old_build(route):
   from urllib.parse import urlsplit,unquote
   tail=unquote(urlsplit(route.request.url).path).split('/old/',1)[1]
   f=(args.prior/tail).resolve();assert f.is_relative_to(args.prior.resolve())
   if f.is_dir():f=f/'index.html'
   route.fulfill(status=200,content_type=mimetypes.guess_type(str(f))[0] or 'text/plain',body=f.read_bytes())
  c.route(url+'old/**',old_build);a.goto(url+'old/');a.evaluate('TeamForgeReady');a.evaluate(helpers);library(a)
  with a.expect_file_chooser() as fc:click(a,'Восстановить из копии')
  fc.value.set_files(path);a.locator('.clubCard:not(.current)').get_by_role('button',name='Открыть').click();a.locator('#shade').wait_for(state='hidden');a.evaluate('ClubVault.flush()')
  a.evaluate("localStorage.setItem('goal4.teamforge.v2.recovery.'+ClubVault.active,JSON.stringify({...team,ru:'Старая копия'}))")
  oldid=a.evaluate('ClubVault.active');old=next(v for v in rows(a) if v['id']==oldid);assert old['rev']==25 and old['h'][-1][0]==24
  c.unroute(url+'old/**');a.goto(url);a.evaluate('TeamForgeReady');a.evaluate(helpers);cp(a);still=next(v for v in rows(a) if v['id']==oldid);assert still['h']==old['h'];library(a)
  rbtn=a.locator('button[data-recovery]').filter(has_text='Старая копия');rbtn.click();a.locator('#shade').wait_for(state='hidden');assert state(a)==['Старая копия',0]
  results['upgrade_already_imported']={'passed':True,'kept_all_24':True,'legacy_recovery_restored':True};c.close()
 br.close();server.shutdown()
print(json.dumps(results,indent=2,ensure_ascii=False));(out/'persistence-results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False));assert not errors,errors;assert all(i['passed'] is (not args.expect_old) for i in results.values()),results
