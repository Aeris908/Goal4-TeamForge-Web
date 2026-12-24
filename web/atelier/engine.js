'use strict';
const $=id=>document.getElementById(id), bytes=(n)=>new Uint8Array(n), b64=a=>{let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s)}, from64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)),utf=s=>new TextEncoder().encode(s),fmt=n=>n.toString(16).padStart(2,'0').toUpperCase(),hex=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16)),sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>fmt(x)).join('').toLowerCase();
const labels=['Основной ракурс','В движении','Со спины','Переворот','Столкновение','Удар сбоку','Поворот спиной','Вспышка','Падение ничком','Лёжа вправо','Лёжа влево','Кувырок I','Кувырок II','Наклон I','Наклон II','За руками','Хмурый взгляд','Анфас','Падение на спину','Растерянность','Закрытые глаза','Группировка I','Группировка II','Группировка III','Группировка IV','Радость']
const hints=['Нарисуй лицо и причёску. Подбородок продолжится на теле.','Сохрани линию волос, измени взгляд и наклон.','Нарисуй затылок, уши и шею.','Общий рисунок с позой движения.','Наметь брови и широко открытые глаза.','Покажи ту же эмоцию с другой стороны.','Наметь ухо и край причёски.','Используй серые оттенки 12–15 для вспышки.','Виден затылок лёжа.','Голова повёрнута на бок.','Нарисуй закрытые глаза и волосы сбоку.','Голова частично скрыта руками.','Подстрой силуэт под следующую позу.','Вид снизу. Сверяйся с миниатюрой.','Сохрани причёску предыдущей позы.','Над руками видна только верхушка.','Сведи брови к центру.','Проверь симметрию и положение глаз.','Общие тайлы с позой лёжа.','Измени мимику после столкновения.','Оставь две короткие линии вместо глаз.','Заполни только видимую часть головы.','Виден край волос и щека.','Общий рисунок с группировкой I.','Общий рисунок с группировкой II.','Нарисуй радостные глаза. Рот уже на теле.']
const linked={3:1,18:10,23:21,24:22},order=G.map((_,i)=>i).filter(i=>!(i in linked)),frames=G.flatMap(g=>g.frames).sort((a,b)=>a-b);
const countries=['japan-1','japan-2','italy','germany','argentina','brazil','cameroon','mexico','mongolia','thailand','england','guinea','senegal','korea'];
const nation=['Япония 1','Япония 2','Италия','Германия','Аргентина','Бразилия','Камерун','Мексика','Монголия','Таиланд','Англия','Гвинея','Сенегал','Корея'];
const basic=['#000000','#000000','#fcfcfc','#3066c6','#183e88','#f4f6ff','#aabbd2','#f3b787','#cd885c','#a1593d','#3a272a','#744635','#909090','#9c9c9c','#a8a8a8','#b4b4b4'];
const fresh=()=>({version:1,id:'atelier-'+Array.from(crypto.getRandomValues(bytes(4)),fmt).join('').toLowerCase(),ru:'Франция',en:'France',base:3,colors:['#234ba2','#ffffff','#db3c4b'],players:['Луи','Тео','Реми','Габен','Анри','Марк'].map((ru,i)=>({ru,en:['Louis','Theo','Remi','Gabin','Henri','Marc'][i],head:LOUIS,pal:basic.slice(7,12),done:[],pose:0}))})
function addr(t,x,y,flip){return t*64+((flip&128?7-y:y)*8)+(flip&64?7-x:x)}
function get(a,k){if(k<0)return 0;let o=(k>>6)*32+((k>>3)&7),v=0;for(let p=0;p<4;p++)v|=((a[o+8*p]>>(7-(k&7)))&1)<<p;return v}
function set(a,k,v){if(k<0)return;let o=(k>>6)*32+((k>>3)&7),b=7-(k&7);for(let p=0;p<4;p++){let i=o+p*8;a[i]=(a[i]&~(1<<b))|(((v>>p)&1)<<b)}}
const maps=G.map(g=>{const [,,w,h]=g.box,m=new Int32Array(w*h).fill(-1);for(let p of g.pieces)for(let y=0;y<8;y++)for(let x=0;x<8;x++)m[(p.y+y)*w+p.x+x]=addr(p.tile,x,y,(p.flip_x?64:0)|(p.flip_y?128:0));return m});
const demo=from64(LOUIS)
// Same verified, build-time decoded v0.7.1 body/pose atlas used by the main editor.
// This is not a reconstruction of the raw BIN and is not written to localStorage.
let hostedGame=null,game=null,gameSource='example';
const nativeTone=a=>Array.from({length:a.length/3},(_,i)=>'#'+Array.from(a.slice(i*3,i*3+3),fmt).join('').toLowerCase());
try {
 if(typeof GAME_DB!=='undefined'&&GAME_DB.teams.length===14&&Object.keys(GAME_DB.poses).length===148&&Object.keys(GAME_DB.body).length===4144){
  const tilepool=from64(GAME_DB.tiles);
  hostedGame={parts(m,base,keeper){
   const ps=GAME_DB.poses[m], ts=GAME_DB.body[base+'/'+Number(keeper)+'/'+m];let j=0;
   if(!ps||!ts)throw Error('Недоступная игровая поза');
   return ps.map(([t,x,y,f,b])=>{if(!b)return [t,x,y,f,null];let off=ts[j++]*32;return [0,x,y,f,tilepool.subarray(off,off+32)]});
  }};
  game=hostedGame;gameSource='hosted';
 }
}catch(e){console.warn('Официальные ресурсы Goal 4 недоступны',e.message)}
function nativePalette(q,base){
 let a=basic.slice();if(hostedGame){a=nativeTone(GAME_DB.palette);let kit=GAME_DB.teams[base].meta.palettes[0];a.splice(3,4,...nativeTone(GAME_DB.kits[kit]||GAME_DB.kits[0]));}a.splice(7,5,...q.pal);return a;
}
function officialTeam(n){
 const t=fresh(),v=GAME_DB.teams[n],m=v.meta,art=from64(v.art);
 if(art.length!==52425||new TextDecoder().decode(art.slice(0,8))!=='KTEAMAR1')throw Error('Неверные данные команды');
 Object.assign(t,{base:n,ru:m.names.ru,en:m.names.en,colors:nativeTone(art.slice(8+6*8207+3136,8+6*8207+3136+9))});
 for(let i=0;i<6;i++){let start=8+i*8207;Object.assign(t.players[i],m.characters[i].names,{head:b64(art.slice(start,start+8192)),pal:nativeTone(art.slice(start+8192,start+8207))});}
 return validate(t);
}
function parseGame(raw){
 const b={},c={},word=i=>raw[i]|raw[i+1]<<8; let pos=9;
 for(let i=0;i<raw[8];i++){b[raw[pos]]=raw.subarray(pos+1,pos+8193);pos+=8193}
 const n=word(pos);pos+=2;for(let i=0;i<n;i++){c[word(pos)]=raw.subarray(pos+2,pos+2050);pos+=2050}
 const B=i=>b[32][i&8191],signed=x=>x>127?x-256:x;
 function parts(m,team,keeper){
  const bank=b[B(124+(m>>6))],r=(B(0x500+m)<<8|B(0x600+m))&8191,out=[];
  let ptr=[1,3,5,7].map(i=>((bank[r+i]<<8)|bank[r+i+1])&8191);
  const v=B((keeper?0x1630:0x1600)+team),body=c[(v>>4)*256+((v&15)*16+(m>>2)&255)];
  for(let i=0;i<bank[r];i++){const [t,f,x,y]=ptr.map(p=>bank[(p+i)&8191]);if(f===255)continue;out.push([t<128?((B(0x1700+m)&2)*64+t):t&63,32+signed(x),48+signed(y),f,t<128?null:body||bytes(2048)])}
  return out
 }
 return {parts}
}
async function loadGame(file){
 let a;
 if(file.size===940856)a=new Uint8Array(await file.arrayBuffer());
 else{
  const read=async(off,len)=>new Uint8Array(await file.slice(off,off+len).arrayBuffer()),n=Math.min(file.size,65557),tail=await read(file.size-n,n),v=new DataView(tail.buffer);
  let p=n-22;while(p>=0&&v.getUint32(p,true)!==0x06054b50)p--;
  if(p<0||v.getUint32(p+12,true)>8000000)throw Error('Выберите полный ZIP релиза или t358-sprites.bin');
  const dir=await read(v.getUint32(p+16,true),v.getUint32(p+12,true)),dv=new DataView(dir.buffer);
  for(let at=0;at+46<=dir.length&&dv.getUint32(at,true)===0x02014b50;){
   const u=i=>dv.getUint16(at+i,true),l=i=>dv.getUint32(at+i,true),name=new TextDecoder().decode(dir.subarray(at+46,at+46+u(28))).replaceAll('\\','/');
   if(name.endsWith('/t358-sprites.bin')&&l(24)===940856&&l(20)<=1500000){
    let h=new DataView((await read(l(42),30)).buffer),data=await read(l(42)+30+h.getUint16(26,true)+h.getUint16(28,true),l(20));
    a=u(10)===8?fflate.inflateSync(data,{out:bytes(940856)}):data;break
   }
   at+=46+u(28)+u(30)+u(32)
  }
 }
 if(!a||await sha(a)!==HASH)throw Error('Нужны данные T358 из полного релиза Goal 4 v0.7.1.');
 const parsed=parseGame(a);game=parsed;gameSource='local';try{atelierStore.setItem('t358',b64(a))}catch{}
}
function drawPlayer(canvas,head,pal,m,base,keeper,flip=false,zoom=false){
 let ctx=canvas.getContext('2d');ctx.clearRect(0,0,72,64);ctx.save();if(flip){ctx.translate(72,0);ctx.scale(-1,1)}
 const pix=(x,y,v,w=1,h=1)=>{ctx.fillStyle=pal[v];ctx.fillRect(x,y,w,h)};
 if(!game){
  const g=G.find(g=>g.frames.includes(m)),[bx,by,w,h]=g.box;
  let pieces=PARTS[m],xs=pieces.map(p=>p[1]),ys=pieces.map(p=>p[2]),cx=Math.min(...xs)+Math.floor(w/2)-1,cy=Math.max(...ys)+8;
  const i=G.indexOf(g),rot=[3,11,12,23].includes(i)?2:[8,10,22].includes(i)?3:[9,18,24].includes(i)?1:0;
  if(rot===2){cy=Math.min(...ys)}if(rot===1||rot===3){cy=Math.min(...ys)+h/2;cx=rot===1?Math.min(...xs):Math.max(...xs)+8}
  ctx.save();ctx.translate(cx,cy);ctx.rotate(rot*Math.PI/2);
  const leg=m%3,run=[1,2].includes(i),raise=i===25;
  function box(x,y,a,b,v){pix(x-1,y-1,1,a+2,b+2);pix(x,y,v,a,b)}
  for(let d of [-1,1]){let x=d===-1?-6:1,dy=run&&d===(leg===1?1:-1)?-4:0;box(x,14+dy,4,7,7);pix(x,17+dy,3,4,4);box(x-2,21+dy,6,2,4)}
  box(-6,11,12,5,5);pix(-1,14,1,1,3);pix(-6,15,6,5);pix(1,15,6,5);
  box(-6,2,12,9,keeper?5:3);pix(-6,9,4,12,2);pix(4,4,4,2,6);
  box(-5,0,9,3,7);pix(-5,-1,7,9,2);pix(-3,1,1,4);pix(-4,3,8,7);
  for(let d of [-1,1]){let x=d<0?-8:5;box(x,3,4,4,keeper?6:4);let y=raise?-2:run?(d>0?4:9):7;box(x,y,4,4,7);pix(x,y+3,8,4);pix(x+3,y,8,1,4)}
  ctx.restore()
 }
 const arr=game?game.parts(m,base,keeper):PARTS[m];
 for(let [t,x,y,f,a] of arr)for(let r=0;r<8;r++)for(let c=0;c<8;c++){let k=get(a||head,addr(t,c,r,f));if(k&&x+c>0&&y+r>0)pix(x+c,y+r,k)}
 ctx.restore()
}
function badge(a,cols){
 for(let y=0;y<56;y++)for(let x=0;x<56;x++){let k=x<19?3:x<37?4:5,d=Math.abs(x-27)+Math.abs(y-27);if(d<=17)k=d>=16?2:6;let r=(x-27)**2+(y-27)**2;if(r<=80)k=r>=60||d<=4?1:2;if(x===0||y===0||x===55||y===55)k=1;a.push(k)}
 a.push(...cols.flatMap(hex),15,32,55,...bytes(27))
}
function art(team){
 const a=Array.from(utf('KTEAMAR1'));for(let p of team.players)a.push(...from64(p.head),...p.pal.flatMap(hex));badge(a,team.colors);
 if(a.length!==52425)throw Error('Размер графики не совпадает');return new Uint8Array(a)
}
async function mod(team){
 const pack=team.id,path='graphics/team.art.bin',name='teams/team.team.json',files={};
 const teamData={id:'team',template:'classic/'+countries[team.base],names:{ru:team.ru,en:team.en},characters:team.players.map(p=>({names:{ru:p.ru,en:p.en}})),art:{file:path}};
 files[name]=utf(JSON.stringify(teamData,null,2));files[path]=art(team);
 const manifest={format:1,id:pack,name:team.en,version:'1.0.0',kind:'mod',requires:[{id:'classic',version:'>=1.0.0 <2.0.0'}],files:[]};
 for(let [path,data] of Object.entries(files))manifest.files.push({path,kind:path===name?'team':'team-art',size:data.length,sha256:await sha(data)});
 files['manifest.json']=utf(JSON.stringify(manifest,null,2));const zip={};for(let k in files)zip[pack+'/'+k]=files[k];return fflate.zipSync(zip)
}
function validate(t){
 const ok=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&/^[А-Яа-яЁёa-zA-Z0-9 -]+$/.test(v);
 const colors=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(s=>/^#[0-9a-f]{6}$/i.test(s));
 if(!t||t.version!==1||!/^atelier-[0-9a-f]{8}$/.test(t.id)||!Number.isInteger(t.base)||!nation[t.base]||!ok(t.ru,16)||!ok(t.en,16)||!colors(t.colors,3)||t.players?.length!==6)throw Error('Проверьте название команды и файл проекта');
 for(let p of t.players)if(!ok(p.ru,8)||!ok(p.en,8)||!colors(p.pal,5)||from64(p.head).length!==8192||!Array.isArray(p.done)||!p.done.every(i=>order.includes(i))||!Number.isInteger(p.pose)||!G[p.pose])throw Error('Проверьте имена игроков и данные голов');
 return t
}
