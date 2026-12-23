"""Functional file/field boundary and no-partial-save checks, using isolated browser profiles.
Use --baseline to collect 0.3.1 failures; --oracle accepts the native validator's JSON.
"""
import argparse,base64,json,io,os,re,threading,time
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
from edge_fixtures import make
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--site',required=True,type=Path);ap.add_argument('--fixtures',type=Path,required=True);ap.add_argument('--oracle',type=Path,required=True);ap.add_argument('--out',type=Path,required=True);ap.add_argument('--firefox');ap.add_argument('--baseline',action='store_true');args=ap.parse_args();args.out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(args.site.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();url='http://127.0.0.1:'+str(server.server_port)+'/'
cases=make(args.fixtures);oracle=json.loads(args.oracle.read_text());issues=[];diagnostics={};actions={};errors=[]
with sync_playwright() as pw:
 br=pw.firefox.launch(executable_path=args.firefox) if args.firefox else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage']);ctx=br.new_context();p=ctx.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url);p.evaluate('TeamForgeReady')
 for case in cases:
  k=case['name'];raw=(args.fixtures/(k+'.zip')).read_bytes();v=p.evaluate("""async raw=>{try{let mod=await inspectMod(from64(raw)),t=mod.select(mod.candidates[0].path),r=await Fitting.inspect(t);return {ok:!r.errors.length,errors:r.errors,warnings:r.warnings}}catch(e){return {ok:false,errors:[e.message],warnings:[]}}}""",base64.b64encode(raw).decode());n=oracle[k];diagnostics[k]={'native':n,'web':v}
  # The editor intentionally does not allow invisible/whitespace-only names or embedded line breaks.
  stricter=args.baseline and k in ('team-spaces','player-space','team-tab','team-lf')
  if v['ok']!=n['ok'] and not(stricter and not v['ok']):issues.append(k+': native/browser differ')
  if n['ok'] and n.get('missing') and v['ok'] and not any('шрифт' in x.lower() for x in v['warnings']):issues.append(k+': invisible glyph not flagged')
 def click(s):p.get_by_role('button',name=s,exact=True).click()
 def close():
  if p.locator('#shade').is_visible():p.locator('#close').click()
 def signature():return p.evaluate('JSON.stringify(team)')
 def toast():return p.locator('#toast').inner_text()
 def issueif(cond,key):
  if cond:issues.append(key)
 # Verify a refused advanced edit does not partially assign metadata.
 old=signature();p.locator('#teamAttrs').click();click('Игровой JSON · для авторов модов');txt=p.locator('#content textarea');obj=json.loads(txt.input_value());obj.pop('names');txt.fill(json.dumps(obj,ensure_ascii=False));click('Применить JSON');msg=toast();actions['advanced_no_names']=[old==signature(),msg];issueif(old!=signature(),'advanced: partial change on missing names');close()
 # Fresh app: testing only generated data, never a user's team.
 ctx.close();ctx=br.new_context();p=ctx.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url);p.evaluate('TeamForgeReady');old=signature()
 for k,button,file_name,typ,buf in [('bad-json','Открыть проект · JSON','test.json','application/json',b'{'),('null-json','Открыть проект · JSON','test.json','application/json',b'null'),('bad-zip','Открыть мод Goal 4 · ZIP','test.zip','application/zip',b'not a mod'),('bad-png','Импорт шаблона игры · PNG (6 игроков)','test.png','image/png',b'not png')]:
  close();p.locator('#share').click()
  with p.expect_file_chooser() as fc:click(button)
  fc.value.set_files({'name':file_name,'mimeType':typ,'buffer':buf});expect(p.locator('#toast')).to_contain_text('Ошиб');msg=toast();actions[k]=[signature()==old,msg];issueif(signature()!=old,k+': draft changed');issueif(not re.search(r'[А-Яа-яЁё]{3,}',msg.partition('.')[2] or msg.replace('Ошибка','')),k+': no human-readable Russian reason')
 # Deliberately interrupted (last 12 bytes absent) otherwise valid exported PNG.
 cut=p.evaluate("()=>{let b=gameSheet(team);try{importSheet(team,b.slice(0,-12));return 'accepted'}catch(e){return e.message}}");actions['truncated_png']=cut;issueif(cut=='accepted','incomplete PNG accepted')
 close();p.locator('#share').click()
 with p.expect_file_chooser() as fc:click('Открыть проект · JSON')
 fc.value.set_files([]);close();actions['cancel_file']=old==signature();issueif(old!=signature(),'cancel changed team')
 # Cancel a legitimate edit; switching through the roster must leave the right selected player and no lost head data.
 p.locator('#teamAttrs').click();p.get_by_label('Название RU',exact=True).fill('Не сохранять');close();issueif(signature()!=old,'cancelled form changed draft');p.evaluate("()=>[5,0,3,1,5,4].forEach(i=>document.querySelectorAll('.rosterCell')[i].click())");p.evaluate('ClubVault.flush()');p.reload();p.evaluate('TeamForgeReady');actions['rapid_slots']=p.evaluate('player');issueif(actions['rapid_slots']!=4 or p.evaluate('team.players.map(q=>q.head)')!=[q['head'] for q in json.loads(old)['players']],'rapid slot switch inconsistent')
 # Normal maximum-sized names, blank form and boundary number handling using visible inputs.
 p.locator('#rosterMeta').click();sec=p.locator('details.personDetails').nth(4);name=sec.get_by_label('Имя EN',exact=True);hp=sec.get_by_label('Здоровье',exact=True)
 name.fill('ABCDEFGH');hp.fill('255');click('Сохранить состав');p.locator('#shade').wait_for(state='hidden');p.evaluate('ClubVault.flush()');assert p.evaluate('team.players[4].en')=='ABCDEFGH';old=signature()
 for label,value in [('blank',''),('negative','-1'),('fraction','1.5'),('over','256')]:
  p.locator('#rosterMeta').click();sec=p.locator('details.personDetails').nth(4);hp=sec.get_by_label('Здоровье',exact=True);hp.fill(value);click('Сохранить состав');msg=toast();assert p.locator('#shade').is_visible();actions['num-'+label]=[signature()==old,msg];issueif(signature()!=old,'invalid HP changed club');close()
 p.locator('#rosterMeta').click();sec=p.locator('details.personDetails').nth(4);sec.get_by_label('Имя EN',exact=True).fill('  ');click('Сохранить состав');actions['blank_player']=[signature()==old,toast()];issueif(signature()!=old,'blank UI name changed team');close()
 # Simulate one normal browser write being denied for quota, not filling actual device storage.
 p.evaluate("""()=>{let orig=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,...args){if(this.name==='clubs'){IDBObjectStore.prototype.put=orig;throw new DOMException('Test quota','QuotaExceededError')}return orig.call(this,v,...args)};team.ru='Копия';select(2);persist()}""");expect(p.locator('#vaultStatus')).to_contain_text(re.compile('копия|скачайте',re.I));p.locator('#collection').click()
 with p.expect_download() as e:click('Скачать текущий JSON')
 d=args.out/'quota.json';e.value.save_as(d);q=json.loads(d.read_text());actions['quota_recoverable']=q['ru']=='Копия' and len(q['players'])==6;issueif(not actions['quota_recoverable'],'quota blocked JSON recovery')
 # A JSON with all six valid heads still has to identify a known project and pack format.
 for label,key,val in [('future-json','version',999),('bad-pack-json','packId','My Club'),('wrong-meta-zip','zip',None)]:
  cc=br.new_context();pg=cc.new_page();pg.goto(url);pg.evaluate('TeamForgeReady');initial=pg.evaluate('JSON.stringify(team)');identity=pg.evaluate('ClubVault.active');pg.locator('#share').click()
  if key=='zip':file='sample.zip';buf=(args.fixtures/'hp-null.zip').read_bytes();button='Открыть мод Goal 4 · ZIP'
  else:
   data=json.loads(initial);data[key]=val;file='sample.json';buf=json.dumps(data,ensure_ascii=False).encode();button='Открыть проект · JSON'
  with pg.expect_file_chooser() as fc:pg.get_by_role('button',name=button,exact=True).click()
  fc.value.set_files({'name':file,'mimeType':'application/octet-stream','buffer':buf})
  end=time.monotonic()+7
  while not pg.locator('#shade').is_hidden() and not pg.locator('#toast').text_content().startswith('Ошибка.') and time.monotonic()<end:pg.wait_for_timeout(20)
  stable=pg.evaluate('JSON.stringify(team)')==initial and pg.evaluate('ClubVault.active')==identity
  actions[label]=[stable,pg.locator('#toast').text_content()];issueif(not stable,label+': loaded instead of refusing without changes');cc.close()
 if not args.baseline:
  # File picker → actual game mod → form → ZIP round-trip, not just validation functions.
  cc=br.new_context(has_touch=True,is_mobile=not bool(args.firefox),viewport={'width':393,'height':852});pg=cc.new_page();pg.goto(url);pg.evaluate('TeamForgeReady')
  for case in ('team-lf','team-emoji','team-font-extension'):
   pg.locator('#share').click()
   with pg.expect_file_chooser() as fc:pg.get_by_role('button',name='Открыть мод Goal 4 · ZIP',exact=True).click()
   fc.value.set_files(args.fixtures/(case+'.zip'));pg.locator('#shade').wait_for(state='hidden');pg.evaluate('ClubVault.flush()');oldru=pg.evaluate('team.ru')
   pg.locator('#teamAttrs').tap();v=pg.get_by_label('Название RU',exact=True);box=v.locator('..');cv=box.locator('canvas')
   phex=cv.evaluate("""async el=>{const a=el.getContext('2d').getImageData(0,0,el.width,el.height).data,mono=Uint8Array.from({length:el.width*el.height},(_,i)=>Number(a[4*i]===231));return sha(mono)}""")
   assert phex==oracle[case]['titlePixels'],(case,phex,oracle[case]);assert pg.evaluate('document.documentElement.scrollWidth===innerWidth')
   if case=='team-emoji':
    assert 'квадрат' in box.locator('.glyphNotice').inner_text();pg.screenshot(path=str(args.out/'font-mobile.png'));v.fill('Ё qVyZ');assert box.locator('.glyphNotice').is_hidden();v.fill('東京');assert 'квадрат' in box.locator('.glyphNotice').inner_text();v.fill(oldru)
   if case=='team-font-extension':assert box.locator('.glyphNotice').is_hidden()
   # Save an unrelated field; LF and graphemes must not silently disappear from the original name.
   pg.get_by_role('button',name='Применить параметры',exact=True).tap();pg.locator('#shade').wait_for(state='hidden');assert pg.evaluate('team.ru')==oldru
   equality=pg.evaluate("""async()=>{let m=await inspectMod(await gameMod(team)),q=m.select(m.candidates[0].path);return q.ru===team.ru&&q.en===team.en&&q.players.every((v,i)=>v.ru===team.players[i].ru&&v.en===team.players[i].en)&&JSON.stringify(q.other)===JSON.stringify(team.other)}""");assert equality;actions['native-font-'+case]='native bitmap hash = UI; all 6 + names + attached files unchanged in exported ZIP'
  cc.close()

 ctx.close();br.close();server.shutdown()
report={'native_cases':len(cases),'native_accept':sum(v['ok'] for v in oracle.values()),'native_reject':sum(not v['ok'] for v in oracle.values()),'issues':issues,'UI':actions,'page_errors':errors,'case_detail':diagnostics};(args.out/'edge-results.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));print('Cases:',len(cases),'issues:',len(issues));print('\n'.join(issues));print(json.dumps(actions,ensure_ascii=False));assert not errors,errors
if not args.baseline:assert not issues,issues

