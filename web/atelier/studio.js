const aligned={"1":[0,0,0,0],"2":[0,0,-1,-1],"4":[0,0,0,0],"5":[0,2,0,0],"6":[2,0,-2,1],"7":[0,2,-1,0],"8":[2,3,-1,1],"9":[0,5,-1,0],"10":[0,3,1,-1],"11":[0,0,-1,-5],"12":[0,0,0,-6],"13":[0,6,-2,-4],"14":[0,6,-2,-4],"15":[0,4,-1,-4],"16":[0,0,0,0],"17":[0,0,0,0],"19":[0,0,-2,0],"20":[0,0,0,0],"21":[0,0,-1,1],"22":[0,3,-1,1],"25":[0,0,-1,0]}
let playing=false,seq=[0,1,2,1],speed=170,pos=0,clock
function pause(){playing=false;clearInterval(clock);$('play').textContent='▶'}
function play(){pause();playing=true;$('play').textContent='Ⅱ';clock=setInterval(()=>{if($('shade').hidden){sceneFrame=seq[pos++%seq.length];preview()}},speed)}
$('play').onclick=()=>playing?pause():play()
$('preview').style.pointerEvents='auto'
$('cycle').onclick=()=>{
 pause();panel('Движение','<p>Пробные циклы. Порядок и скорость подобраны для просмотра. Пауза позволяет открыть текущую голову.</p>')
 let row=add('div','','split')
 for(let ms of [320,170,95])btn(ms===320?'½×':ms===170?'1×':'2×',()=>{speed=ms;$('cycle').click()},ms===speed?'accent':'',row)
 for(let [label,a] of Object.entries({'Движение':[0,1,2,1],'Спиной':[12,13],'Кувырок':[240,241,242,243],'Поворот':[76,77,78,79,77],'Радость':[252,253],'Этот ракурс':G[index].frames})){
 btn(label,()=>{seq=a;pos=0;hide();$('cycle').textContent=label;play()})}
 btn('Рисовать кадр '+fmt(sceneFrame),()=>go(G.findIndex(g=>g.frames.includes(sceneFrame))),'accent')
 btn('Вернуть текущий ракурс',()=>go(index))
}
function locker(){
 let grid=add('div','','locker'),cards=team.players.map((q,i)=>{
 let b=btn('',()=>{resetView();select(i)},i===player?'active':'',grid),c=add('canvas','','',b)
 c.width=72;c.height=64;add('b',q.ru,'',b);add('small',(i===5?'ВР · ':'')+q.done.length+'/22','',b)
 let a=from64(q.head);return m=>drawPlayer(c,a,pal(q),m,team.base,i===5)})
 let j=0;function show(){cards.forEach(fn=>fn([0,1,2,1][j%4]));j++}show();loop=setInterval(show,230)
}
function clonePlayer(){panel('Кому передать внешность?');let q=p;team.players.forEach((v,n)=>{if(v!==q)btn(v.ru,()=>ask('Копирование',q.ru+' → '+v.ru+'. Будут заменены голова и палитра. Имя сохранится.',()=>{select(n);record();bank=from64(q.head);p.pal=q.pal.slice();p.done=[];go(0)}))})}
function draft(){
 if(maps[0].filter(k=>get(bank,k)).length<8){go(0);note('Сначала нарисуйте основной ракурс');return}
 let a=bank.slice(),changes=[]
 for(let i of order.slice(1)){
 let map=maps[i],w=G[i].box[2]
 if(p.done.includes(i)||map.some(k=>get(bank,k))&&!map.every(k=>get(bank,k)===get(demo,k)))continue
 let [src,r,dx,dy]=aligned[i]
 map.forEach((k,j)=>{
 if(k<0)return
 let x=j%w,y=Math.floor(j/w),u=r&1?y:x,v=r&1?x:y
 u=(r&2?23-u:u)+dx;v=(r&4?15-v:v)+dy
 let key=u>=0&&u<24&&v>=0&&v<16?maps[src][24*v+u]:-1
 let before=get(demo,key),target=get(demo,k),custom=get(a,key)
 let value=custom===before?target:custom
 if(i===2&&y>=9&&custom!==10&&custom!==11)value=target
 if(i===7&&value&&value<12)value=value===1?13:value>=10?14:15
 set(a,k,value)
 })
 changes.push(i)
 }
 panel('Заготовки','<p>Переносим отличия от Луи с основного ракурса и затылка. Проверьте глаза, контур и повороты. Ручные правки и готовые позы защищены.</p>')
 if(!changes.length){add('p','Нет свободных ракурсов. Очистите нужный рисунок для повторной сборки.');return}
 btn('Применить · '+changes.length,()=>{record();bank=a;go(changes[0]);note('Можно отменить одним нажатием')},'accent')
 let grid=add('div','','locker')
 for(let i of changes){let b=add('div','','',grid),cv=add('canvas','','',b);cv.width=72;cv.height=64;drawPlayer(cv,a,pal(),G[i].frame,team.base,player===5);add('small',labels[i],'',b)}
}
$('auto').onclick=draft
let tx=0,ty=0,points=new Map(),gesture=null
function scaleTo(z,x,y){zoom=Math.max(1,Math.min(5,z));let c=$('paint'),a=c.offsetWidth*(zoom-1)/2,b=c.offsetHeight*(zoom-1)/2;tx=Math.max(-a,Math.min(a,x));ty=Math.max(-b,Math.min(b,y));c.style.transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')';$('mag').textContent=zoom.toFixed(1).replace('.0','')+'×'}
function resetView(){scaleTo(1,0,0);pause()}
$('mag').onclick=()=>scaleTo(zoom>=3?1:Math.floor(zoom)+1,0,0)
let cv=$('paint')
function distance(){let [a,b]=[...points.values()];return [Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2]}
cv.onpointerdown=e=>{
 points.set(e.pointerId,e);cv.setPointerCapture(e.pointerId)
 if(points.size===1&&!gesture){paint(e,true);return}
 if(points.size===2){
 if(stroke){stroke=null;let old=undo.pop();bank=from64(old.head);$('glass').style.display='none';draw()}
 gesture=[...distance(),zoom,tx,ty]
 }}
cv.onpointermove=e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,e)
 if(gesture&&points.size===2){let [d,x,y]=distance(),[d0,x0,y0,z,a,b]=gesture;scaleTo(z*d/d0,a+x-x0,b+y-y0)}
 else if(!gesture&&stroke?.id===e.pointerId)paint(e,false)}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{points.delete(e.pointerId);if(!points.size)gesture=null;end(e)}
function region(){
 panel('Фрагмент','<p>Коснитесь двух углов прямоугольника. Стрелками переместите выделение.</p>')
 let {w,h,a}=readGrid(),c=add('canvas');c.width=w*12;c.height=h*12;c.style='width:100%;background:#34464c;touch-action:none'
 let start=null,box=null,dx=0,dy=0,out
 function update(){
 let ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);out=a.slice()
 if(box){let [x,y,X,Y]=box;for(let j=y;j<=Y;j++)for(let i=x;i<=X;i++)out[j*w+i]=0
 for(let j=y;j<=Y;j++)for(let i=x;i<=X;i++)if(a[j*w+i])out[(j+dy)*w+i+dx]=a[j*w+i]}
 out.forEach((v,j)=>{if(v&&maps[index][j]>=0){ctx.fillStyle=pal()[v];ctx.fillRect(j%w*12,Math.floor(j/w)*12,12,12)}})
 if(box){let [x,y,X,Y]=box;ctx.strokeStyle='#c1ff75';ctx.lineWidth=2;ctx.strokeRect((x+dx)*12,(y+dy)*12,(X-x+1)*12,(Y-y+1)*12)}}
 c.onpointerdown=e=>{let x=Math.floor(e.offsetX*w/c.clientWidth),y=Math.floor(e.offsetY*h/c.clientHeight);dx=dy=0
 if(!start){start=[x,y];box=[x,y,x,y]}else{box=[Math.min(x,start[0]),Math.min(y,start[1]),Math.max(x,start[0]),Math.max(y,start[1])];start=null}update()}
 update();let row=add('div','','split')
 for(let [s,x,y] of [['←',-1,0],['↑',0,-1],['↓',0,1],['→',1,0]])btn(s,()=>{if(box&&box[0]+dx+x>=0&&box[1]+dy+y>=0&&box[2]+dx+x<w&&box[3]+dy+y<h){dx+=x;dy+=y;update()}},'',row)
 btn('Применить',()=>{hide();applyGrid((x,y)=>out[y*w+x])},'accent')
}
function replaceInk(){panel('Заменить цвет','<p>Сначала выберите исходный цвет, затем новый.</p>');let from=null,row=add('div','','swatches');pal().forEach((col,i)=>{if(i){let b=btn('',()=>{if(!from){from=i;b.textContent='✓';return}ask('Все ракурсы','Заменить цвет '+from+' на '+i+' у игрока '+p.ru+'?',()=>{record();for(let k of new Set(maps.flatMap(m=>Array.from(m))))if(get(bank,k)===from)set(bank,k,i);p.done=[];persist();render()})},'',row);b.style.background=col;b.style.minHeight='40px'}})}
function importPNG(){panel('Импорт PNG');let {w,h,map}=layers();add('p','Выберите PNG '+w+'×'+h+' для этой позы или полосу 624×24 из Ателье для замены всех поз. Цвета будут подобраны по палитре игрока.')
btn('Выбрать PNG',()=>inputFile('image/png',async f=>{
 if(f.size>2000000)throw Error('PNG до 2 МБ')
 let img=await createImageBitmap(f),all=img.width===624&&img.height===24
 if(!all&&(img.width!==w||img.height!==h))throw Error('Проверьте размер PNG')
 let c=document.createElement('canvas');c.width=img.width;c.height=img.height;let ctx=c.getContext('2d');ctx.drawImage(img,0,0);img.close()
 let data=ctx.getImageData(0,0,c.width,c.height).data,colors=pal().map(hex),a=bank.slice()
 for(let i of all?order:[index]){let width=G[i].box[2];maps[i].forEach((k,j)=>{if(k<0)return
 let n=4*(Math.floor(j/width)*c.width+j%width+(all?i*24:0)),best=Infinity,v=0
 if(data[n+3]>=128)for(let l=1;l<16;l++){let d=colors[l].reduce((s,z,t)=>s+(z-data[n+t])**2,0);if(d<best){best=d;v=l}}
 set(a,k,v)})}
 ask('Применить PNG?',all?'Заменить все ракурсы игрока?':'Заменить текущий ракурс?',()=>{record();bank=a;if(all)p.done=[];changed()})
}))}
function importMod(swap){inputFile('*/*',async f=>{
 if(f.size>500000)throw Error('Нужен ZIP команды Ателье')
 let total=0,z=fflate.unzipSync(new Uint8Array(await f.arrayBuffer()),{filter:e=>{total+=e.originalSize;return total<200000&&/^atelier-[0-9a-f]{8}\/(teams\/team.team.json|graphics\/team.art.bin)$/.test(e.name)}})
 let k=Object.keys(z).find(k=>k.endsWith('.json'));if(!k)throw Error('Нужен ZIP из Ателье')
 let a=z[k.split('/')[0]+'/graphics/team.art.bin'],t=fresh(),d=JSON.parse(new TextDecoder().decode(z[k]))
 if(!a||a.length!==52425||new TextDecoder().decode(a.slice(0,8))!=='KTEAMAR1')throw Error('Неверная графика')
 Object.assign(t,d.names);t.base=countries.indexOf(d.template.split('/')[1])
 const color=o=>'#'+Array.from(a.slice(o,o+3),v=>fmt(v)).join('')
 t.players.forEach((q,i)=>{let o=8+i*8207;q.ru=d.characters[i].names.ru;q.en=d.characters[i].names.en;q.head=b64(a.slice(o,o+8192));q.pal=q.pal.map((_,j)=>color(o+8192+3*j))})
 t.colors=t.colors.map((_,j)=>color(52386+3*j));validate(t)
 if(art(t).some((v,i)=>v!==a[i]))throw Error('Нестандартная эмблема. Импорт отменён')
 swap(t);hide();note('Команда открыта как копия')
})}
function partsShelf(){
 panel('Мои детали','<p>Сохраните часть текущего рисунка. При наложении прозрачные пиксели сохраняют фон. Используется палитра выбранного игрока. Детали хранятся на устройстве.</p>')
 let {a,w,h}=readGrid(),items=JSON.parse(atelierStore.getItem('parts2')||'[]')
 function save(){try{atelierStore.setItem('parts2',JSON.stringify(items));partsShelf()}catch{note('Недостаточно места')}}
 let title=textField($('content'),'Название',p.ru,18),row=add('div','','split')
 for(let [label,filter] of [['Волосы',v=>v===10||v===11],['Глаза',(v,y)=>y>=h/2&&(v===1||v===2)],['Всё',v=>v]])btn(label,()=>{
 let pixels=Array.from(a,(v,j)=>filter(v,Math.floor(j/w))?v:0)
 if(!pixels.some(Boolean))return note('Нет пикселей для этой детали')
 items.unshift({name:title.value+' · '+label,w,h,pixels});save()},'',row)
 add('p','Волосы берутся из двух оттенков волос. Глаза включают чёрные и белые пиксели нижней половины, в том числе контур.')
 items.forEach((v,i)=>{let line=add('div','','split'),c=add('canvas','','',line);c.width=v.w;c.height=v.h;c.style='width:65px;object-fit:contain;image-rendering:pixelated;background:#50636d'
 let ctx=c.getContext('2d');v.pixels.forEach((n,j)=>{if(n){ctx.fillStyle=pal()[n];ctx.fillRect(j%v.w,Math.floor(j/v.w),1,1)}})
 btn(v.name,()=>{hide();applyGrid((x,y,old)=>{let u=x+(v.w-w)/2,t=y+v.h-h;return (u>=0&&u<v.w&&t>=0&&t<v.h&&v.pixels[t*v.w+u])||old[y*w+x]})},'',line)
 btn('×',()=>ask('Удалить деталь?',v.name,()=>{items.splice(i,1);save()}),'warn',line)})
}
