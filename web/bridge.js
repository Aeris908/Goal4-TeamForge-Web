'use strict';
const tc=structuredClone, tdecode=a=>new TextDecoder('utf-8',{fatal:true}).decode(a), rgb=a=>'#'+Array.from(a,x=>fmt(x)).join(''), tone=(a)=>Array.from({length:a.length/3},(_,i)=>rgb(a.slice(i*3,i*3+3))), tilepool=from64(GAME_DB.tiles), slot=(h,k)=>get(h,k);
const shared={
 parts(m,base,keeper){
  const ps=GAME_DB.poses[m], ts=GAME_DB.body[base+'/'+Number(keeper)+'/'+m];let j=0;
  return ps.map(([t,x,y,f,b])=>{if(!b)return [t,x,y,f,null];let off=ts[j++]*32;return [0,x,y,f,tilepool.subarray(off,off+32)]})
 }
};
const curPal=(q,kit=0)=>{let colors=tone(GAME_DB.palette);colors.splice(3,4,...tone(GAME_DB.kits[kit]||GAME_DB.kits[0]));colors.splice(7,5,...q.pal);return colors};
const nativeSlot=(n,src)=>{let start=8+n*8207;return {head:b64(src.slice(start,start+8192)),pal:tone(src.slice(start+8192,start+8207))}};
const startBadge=8+6*8207;
function applyArt(t,a){
 if(a.length<52425||!['KTEAMAR1','KTEAMAR2'].includes(tdecode(a.slice(0,8))))throw Error('Неизвестный формат team-art.');
 const pix=a.slice(startBadge,startBadge+3136);if(pix.some(n=>n>15))throw Error('Индекс эмблемы вне палитры.');
 t.badge=b64(pix);t.badgePal=tone(a.slice(startBadge+3136,52425));
 for(let n=0;n<6;n++)Object.assign(t.players[n],nativeSlot(n,a));
 t.drawings={};
 if(a.length===52425){if(a[7]!==49)throw Error('Ожидается KTEAMAR1.');return}
 if(a[7]!==50)throw Error('Неожиданные данные в art.');
 let z=52425;const grab=n=>{if(z+n>a.length)throw Error('Обрезанные слои');let out=a.subarray(z,z+n);z+=n;return out},u=()=>grab(1)[0],i16=()=>u()+u()*256;let count=i16(),last=-1;
 if(!count||count>3073)throw Error('Число рисунков');
 while(count--){let key=i16(),flags=u(),sz=key===3072?3136:4608;if(key<=last||key>3072||(flags&127)>8||!flags||(key===3072&&(flags&128)))throw Error('Неверные слои');last=key;
  let d=t.drawings[key]={layers:[]};if(flags&128)d.base=b64(grab(sz/2));
  for(let n=0;n<(flags&127);n++){let hdr=u(),nm=tdecode(grab(hdr&127));if((hdr&127)>96||/[\x00-\x1F\x7F]/.test(nm))throw Error('Неверное имя слоя');d.layers.push({name:nm,visible:!!(hdr&128),pixels:b64(grab(sz/2))})}
 }
 if(z!==a.length)throw Error('Лишние байты в графике.');
}
function serializeArt(t){
 let x=Array.from(utf('KTEAMAR1'));for(let q of t.players)x.push(...from64(q.head),...q.pal.flatMap(hex));
 x.push(...from64(t.badge),...t.badgePal.flatMap(hex));
 if(x.length!==52425)throw Error('Длина team-art');
 const ds=Object.entries(t.drawings||{}).filter(([,d])=>d.base||d.layers?.length).sort((a,b)=>a[0]-b[0]);if(ds.length){x[7]=50;x.push(ds.length&255,ds.length>>8);for(let [k,d] of ds){x.push(k&255,k>>8,(d.base?128:0)|d.layers.length);if(d.base)x.push(...from64(d.base));for(let l of d.layers){let n=utf(l.name);x.push(n.length|(l.visible?128:0),...n,...from64(l.pixels))}}}
 return Uint8Array.from(x)
}
function classicTeam(n){
 let t=fresh(),v=GAME_DB.teams[n],m=tc(v.meta);Object.assign(t,{base:n,ru:m.names.ru,en:m.names.en,meta:m,packId:t.id,metaPath:'teams/team.team.json',artPath:'graphics/team.art.bin',teamId:'team'});
 for(let i=0;i<6;i++)Object.assign(t.players[i],m.characters[i].names);
 applyArt(t,from64(v.art));t.colors=t.badgePal.slice(0,3);return t
}
function hm(g,h){const [bx,by,w,hg]=g.box,ms=new Int32Array(w*hg).fill(-1),cover=new Uint8Array(w*hg);
 for(const [t,x,y,f,b] of GAME_DB.poses[g.frame])if(!b)for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){let xx=x+dx-bx, yy=y+dy-by;if(xx<0||xx>=w||yy<0||yy>=hg)continue;let j=yy*w+xx,k=addr(t,dx,dy,f),v=get(h,k);if(v||!cover[j])ms[j]=k;if(v)cover[j]=1;}
 return ms
}
function indexed(t,n,f,keeper,body=true){let h=from64(t.players[n].head),ps=game.parts(f,t.base,keeper),a=bytes(4608),heads=bytes(4608),back=bytes(4608),front=bytes(4608);
 for(let [tile,x,y,attr,b] of ps)for(let r=0;r<8;r++)for(let c=0;c<8;c++){let xx=x+c,yy=y+r;if(xx<1||xx>=72||yy<1||yy>=64)continue;let v=get(b||h,addr(tile,c,r,attr)),k=yy*72+xx;if(v){if(b)back[k]=v;else heads[k]=v;a[k]=v;front[k]=b?1:0}}
 let d=t.drawings?.[n*512+(keeper?256:0)+f];if(d?.base){back=unpack(d.base);for(let i=0;i<a.length;i++){front[i]=Boolean(back[i]&&(front[i]||!heads[i]));a[i]=front[i]?back[i]:heads[i]}}
 if(d?.layers)for(let l of d.layers)if(l.visible){let pix=unpack(l.pixels);pix.forEach((v,i)=>{if(v){a[i]=v;front[i]=0;}})}
 return {a,back,heads,front}
}
function unpack(s){let b=from64(s),out=bytes(b.length*2);b.forEach((v,i)=>{out[2*i]=v&15;out[2*i+1]=v>>4});return out}
function compact(b){let a=bytes(b.length/2);for(let i=0;i<b.length;i+=2)a[i>>1]=b[i]|b[i+1]<<4;return b64(a)}
function putPixels(cv,a,pal,w,h,mirror=false){cv.width=w;cv.height=h;let ctx=cv.getContext('2d'),im=ctx.createImageData(w,h),colors=pal.map(hex);a.forEach((v,i)=>{if(!v)return;let j=4*(mirror?(i-i%w+w-1-i%w):i);im.data.set([...colors[v],255],j)});ctx.putImageData(im,0,0)}
function renderNative(cv,t,n,f,mirror=false){let q=t.players[n];putPixels(cv,indexed(t,n,f,n===5).a,curPal(q,t.kit??0),72,64,mirror)}
function activePreview(){if(p&&bank){p.head=b64(bank);renderNative($('preview'),team,player,sceneFrame,flip)}}
function hydrateOldArt(t){
 if(!t.badge){let q=classicTeam(t.base);t.badge=q.badge;t.badgePal=q.badgePal;t.drawings={};t.meta=q.meta;t.teamId='team';t.packId=t.id;t.metaPath='teams/team.team.json';t.artPath='graphics/team.art.bin'}
 return t;
}
function applyTeam(t,n=0){
 hydrateOldArt(t);team=t;ghost=false;select(n);
}
function range(v,lo,hi,label){if(!Number.isInteger(+v)||+v<lo||+v>hi)throw Error(label+': '+lo+'…'+hi);return +v}
function checkMeta(m){const q=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n;const nm=(o,n)=>{if(o&&(!q(o.ru,n)||!q(o.en,n)))throw Error('Имена RU/EN должны занимать до '+n+' символов')};
 if(!/^[a-z0-9][a-z0-9-]{0,31}$/.test(m.id))throw Error('Неверный ID команды');nm(m.names,16);
 if(m.characters){if(!Array.isArray(m.characters)||m.characters.length!==6)throw Error('Должно быть шесть игроков');
 for(let c of m.characters){nm(c.names,8);for(let [k,max] of Object.entries({hp:255,speedClass:3,aiClass:3,contact:3,skills:255}))if(k in c)range(c[k],0,max,k);
 if(c.extra && (c.extra.length!==2||(range(c.extra[0],0,255,'extra')&3)||(range(c.extra[1],0,255,'extra')&~60)))throw Error('Неверные резервные биты');
 if(c.super){if('id' in c.super && (range(c.super.id,0,48,'супер')===45||'ref' in c.super))throw Error('Неизвестный суперудар');if('power' in c.super)range(c.super.power,0,255,'сила')}}}
 const fields=(o,keys)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))throw Error('Неизвестное поле игрового JSON')};
 const vector=(v,n)=>{if(!Array.isArray(v)||v.length!==n)throw Error('Неверная длина массива');for(let x of v)range(x,0,255,'Байт')};
 fields(m,['id','template','names','behaviour','environment','series','palettes','characters','art','customSkills']);if(m.names)fields(m.names,['ru','en']);
 if(m.art){fields(m.art,['file']);if(!pathOK(m.art.file))throw Error('Неверный путь к графике')}
 if(m.behaviour){let b=m.behaviour;fields(b,['aiSet','forceFormation1','scriptPose','kickoffFlag','carrierAi']);if('aiSet'in b)range(b.aiSet,0,3,'Набор ИИ');if('carrierAi'in b)vector(b.carrierAi,2);for(let k of ['forceFormation1','scriptPose','kickoffFlag'])if(k in b&&typeof b[k]!=='boolean')throw Error('Ожидается true / false')}
 if(m.environment){let e=m.environment;fields(e,['stadium','field','weather','music']);for(let [k,v] of Object.entries(e))range(v,0,{stadium:3,field:3,weather:15,music:255}[k],k)}
 if(m.series){fields(m.series,['points']);if('points'in m.series)range(m.series.points,0,255,'Серия')}if(m.palettes)vector(m.palettes,2);
 for(let c of m.characters||[]){fields(c,['names','hp','speedClass','contact','aiClass','skills','extra','super']);if(c.names)fields(c.names,['ru','en']);if(c.super){fields(c.super,['id','ref','power']);if('ref'in c.super&&!/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]{0,31}$/.test(c.super.ref))throw Error('Неверная ссылка на супер')}}
 return m
}
function gameMeta(t){let m=tc(t.meta||{});m.id=t.teamId||'team';if(!('template' in m)&&!t.templateLess)m.template='classic/'+countries[t.base];m.names={ru:t.ru,en:t.en};m.characters=t.players.map((q,i)=>({...m.characters?.[i],names:{ru:q.ru,en:q.en}}));m.art={file:t.artPath||'graphics/team.art.bin'};return checkMeta(m)}
const pathOK=s=>typeof s==='string'&&s.length>0&&s.length<240&&!s.startsWith('/')&&!s.includes('\\')&&!s.includes(':')&&!s.split('/').some(v=>!v||v==='.'||v==='..'||['__proto__','constructor','prototype'].includes(v));
async function gameMod(t){const pk=t.packId||t.id,metaPath=t.metaPath||'teams/team.team.json',artPath=t.artPath||'graphics/team.art.bin';if(!pathOK(pk)||!pathOK(metaPath)||!pathOK(artPath))throw Error('Небезопасный путь');let m=gameMeta(t),files=Object.create(null);for(let [k,v] of Object.entries(t.other||{}))files[k]=from64(v);
 files[metaPath]=utf(JSON.stringify(m,null,2));files[artPath]=serializeArt(t);
 let man=tc(t.man||{format:1,id:pk,name:t.en,version:'1.0.0',kind:'mod',requires:[{id:'classic',version:'>=1.0.0 <2.0.0'}],files:[]});man.id=pk;for(let path in files){if(!pathOK(path))throw Error('Неверный путь');let f=man.files.find(o=>o.path===path);if(!f){man.files.push(f={path,kind:path===metaPath?'team':'team-art'})}f.size=files[path].length;f.sha256=await sha(files[path])}files['manifest.json']=utf(JSON.stringify(man,null,2));let out=Object.create(null);for(let k in files)out[pk+'/'+k]=files[k];return fflate.zipSync(out,{level:6})
}
async function inspectMod(raw){if(raw.length>24e6)throw Error('ZIP больше 24 МБ');let total=0,num=0,seen=new Set();let fs=fflate.unzipSync(raw,{filter(e){if(e.name.endsWith('/'))return false;if(!pathOK(e.name)||seen.has(e.name)||++num>500||(total+=e.originalSize)>32e6)throw Error('Неверная структура, путь или размер ZIP');seen.add(e.name);return true}});
 let manifests=Object.keys(fs).filter(s=>s==='manifest.json'||s.endsWith('/manifest.json'));if(manifests.length!==1)throw Error('Выберите один мод, не весь релиз');const mp=manifests[0],root=mp.slice(0,-13),man=JSON.parse(tdecode(fs[mp]));if(man.format!==1||man.kind!=='mod'||!Array.isArray(man.files)||!pathOK(man.id))throw Error('Требуется manifest формата 1, kind=mod');
 const filemap=new Map();for(let x of man.files){if(!pathOK(x.path)||filemap.has(x.path))throw Error('Повтор или неверный путь');const d=fs[root+x.path];if(!d||d.length!==x.size||await sha(d)!==String(x.sha256).toLowerCase())throw Error('Не совпал размер или SHA-256: '+x.path);filemap.set(x.path,d)}
 let candidates=man.files.filter(o=>o.kind==='team');if(!candidates.length)throw Error('В моде нет команды');return {candidates,select(path){let m=checkMeta(JSON.parse(tdecode(filemap.get(path)))),template=m.template;
 const parsed=candidates.map(k=>[k.path,checkMeta(JSON.parse(tdecode(filemap.get(k.path))))]),all=new Map(parsed.map(([p,q])=>[q.id,q]));if(all.size!==parsed.length)throw Error('Повтор ID команды');
 const anc=[],visited=new Set();let parent=m,n=0;while(parent){if(visited.has(parent.id))throw Error('Цикл шаблонов');visited.add(parent.id);anc.unshift(parent);if(!parent.template)break;
 if(parent.template.startsWith('classic/')){n=countries.indexOf(parent.template.slice(8));if(n<0)throw Error('Неизвестный шаблон');break}
 if(!parent.template.startsWith(man.id+'/')||!all.has(parent.template.slice(man.id.length+1)))throw Error('Нужен отдельный базовый мод: '+parent.template);parent=all.get(parent.template.slice(man.id.length+1))}
 let t=classicTeam(n),merged=tc(t.meta);
 for(let a of anc){for(let [k,v] of Object.entries(a)){if(['behaviour','environment','series'].includes(k))merged[k]={...merged[k],...v};else if(k==='characters')merged[k]=v.map((q,i)=>{let b=merged.characters[i],sup={...b.super,...q.super};if(q.super?.ref)delete sup.id;if(q.super&&'id' in q.super)delete sup.ref;return {...b,...q,super:sup}});else merged[k]=v}
 if(a.names){t.ru=a.names.ru;t.en=a.names.en}if(a.art){if(!filemap.has(a.art.file))throw Error('Нет файла графики');applyArt(t,filemap.get(a.art.file))}t.players.forEach((q,i)=>{if(a.characters?.[i]?.names)Object.assign(q,a.characters[i].names)})}
 if(!template)delete merged.template;
 let artPath=m.art?.file||'graphics/'+m.id+'.art.bin';
 if(!m.art&&filemap.has(artPath)||parsed.some(([p,q])=>p!==path&&q.art?.file===artPath)){let i=0;do{artPath='graphics/'+m.id+'-edit'+(++i)+'.bin'}while(filemap.has(artPath))}
 Object.assign(t,{meta:merged,packId:man.id,man,teamId:m.id,metaPath:path,artPath,templateLess:!template,other:Object.create(null)});
 for(const [key,d] of filemap)if(key!==path&&key!==t.artPath)t.other[key]=b64(d);return t}}
}

