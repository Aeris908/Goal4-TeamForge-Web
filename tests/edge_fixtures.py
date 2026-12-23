"""Ordinary synthetic Goal 4 team/manifest fixtures. No game assets, external services or real data."""
import argparse,hashlib,io,json,zipfile
from pathlib import Path
from copy import deepcopy
def make(root):
 root=Path(root);root.mkdir(parents=True,exist_ok=True)
 cases=[]
 def add(key,group,field,val):cases.append((key,group,field,val))
 for key,val in [('ru','Ёлки'),('latin','qVyZ'),('length16','А'*16),('length17','А'*17),('spaces','   '),('empty',''),('middle-space','Белый снег'),('emoji','Лев🦁'),('cjk','東京'),('combining','е\u0308'),('nfc','ё'),('tab','А\tБ'),('lf','А\nБ'),('punct','F.C. 7!')]:add('team-'+key,'team','ru',val)
 for key,val in [('length8','И'*8),('length9','И'*9),('space',' '),('empty',''),('emoji','😺'),('combining','e\u0301'),('latin','Squad')]:add('player-'+key,'player','en',val)
 for k,v in [('min','a'),('max','a'*32),('too-long','a'*33),('caps','Team'),('space','my team'),('underscore','my_team'),('unicode','команда'),('blank','')]:add('teamId-'+k,'data','id',v)
 for k,v in [('min','x'),('max','a'*48),('too-long','a'*49),('upper','Club'),('underscore','my_pack'),('space','my club'),('unicode','команда')]:add('packId-'+k,'manifest','id',v)
 for k,v in [('normal','1.2.3'),('oddMajor','03.1.0'),('minor','1.2'),('beta','1.2.3-beta'),('blank',''),('last-valid','999999999.0.0')]:add('version-'+k,'manifest','version',v)
 for k,v in [('zero',0),('max',255),('over',256),('negative',-1),('fraction',1.5),('numeric-string','15'),('hex','0x0F'),('empty',''),('spaces','  '),('bool',True),('null',None),('signed','+7'),('scientific','1e2'),('not-number','NaN')]:add('hp-'+k,'character','hp',v)
 for k,v in [('valid',3),('over',4),('null',None)]:add('speed-'+k,'character','speedClass',v)
 for k,v in [('valid',15),('over',16)]:add('weather-'+k,'environment','weather',v)
 for k,v in [('default',0),('hole',45),('hexvalid','0x2E'),('last',48),('over',49)]:add('super-'+k,'super','id',v)
 for k,v in [('exact','=1.0.0'),('interval','>=1.0.0 <2.0.0'),('invalid','latest'),('unmet','>=7.0.0')]:add('requires-'+k,'range','version',v)
 for k,v in [('legal','teams/club-1.team.json'),('space','teams/my club.json'),('unicode','teams/команда.json')]:add('file-'+k,'path','team',v)
 add('template-required-shape','bare','id','club');add('missing-classic-team-name','missing','names',None);add('format-future','manifest','format',2);add('no-requirements','manifest','requires',[]);add('duplicate-team-id','duplicate','id','club');add('different-team-id','duplicate','id','other');add('wrong-club-size','count','size',5);add('late-invalid-meta','null','names',None);add('same-display-name','player','ru','Друг')
 add('team-font-extension','font','glyph','⚽')
 idx=[]
 for name,group,key,val in cases:
  folder=root/name;folder.mkdir(exist_ok=True)
  c={'names':{'ru':'Игрок','en':'Player'},'hp':32};d={'id':'club','template':'classic/japan-1','names':{'ru':'Команда','en':'Team'},'characters':[deepcopy(c) for _ in range(6)]}
  m={'format':1,'kind':'mod','id':'sample-club','name':'Sample','version':'1.0.0','requires':[{'id':'classic','version':'>=1.0.0 <2.0.0'}],'files':[]}
  path='teams/club.team.json';more=None
  if group=='bare':d.pop('template')
  if group=='missing':d.pop(key)
  if group=='team':d['names'][key]=val
  if group=='player':d['characters'][0]['names'][key]=val
  if group=='data':d[key]=val
  if group=='manifest':m[key]=val
  if group=='character':d['characters'][0][key]=val
  if group=='environment':d['environment']={key:val}
  if group=='super':d['characters'][0]['super']={key:val}
  if group=='range':m['requires'][0][key]=val
  if group=='path':path=val
  if group=='duplicate':more=deepcopy(d);more['id']=val
  if group=='count':d['characters']=d['characters'][:val]
  if group=='null':d[key]=val
  files={}
  def enc(o):return json.dumps(o,ensure_ascii=False,separators=(',',':')).encode()
  def entry(p,obj):
   b=enc(obj);files[p]=b;m['files'].append(dict(path=p,kind='team',size=len(b),sha256=hashlib.sha256(b).hexdigest()))
  if group=='font':
   d['names']['ru']='Лев⚽';p='font/sample.json';glyph=enc({'width':8,'height':8,'glyphs':{'⚽':'007e665a5a667e00'}});files[p]=glyph;m['files'].append(dict(path=p,kind='font',size=len(glyph),sha256=hashlib.sha256(glyph).hexdigest()))
  entry(path,d)
  if more:entry('teams/other.team.json',more)
  files['manifest.json']=enc(m)
  for p,b in files.items():
   f=folder/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
  with zipfile.ZipFile(folder.with_suffix('.zip'),'w',compression=zipfile.ZIP_DEFLATED) as z:
   for p,b in files.items():z.writestr('sample/'+p,b)
  idx.append(dict(name=name,group=group))
 (root/'cases.json').write_text(json.dumps(idx));return idx
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('out');make(p.parse_args().out)

