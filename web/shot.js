'use strict'
const ShotWorkshop=(()=>{
 const phase=()=>({speed:8,lift:0,duration:12,aim:{x:0,y:0},gravity:128,strength:2,speedLimit:true})
 const colors=['#000000','#101a26','#f7fff0','#f4bd39','#f36b48','#3ad4f4','#4c68df','#77d573']
 function initial(){
  const pix=Array.from({length:225},(_,k)=>{
   let x=k%15-7,y=Math.floor(k/15)-7,r=x*x+y*y
   return r>34?0:r>=25?1:r<=4?3:(x<0&&y<0?2:4)
  })
  return {ru:'Комета',en:'Comet',slot:player,power:12,phases:[{...phase(),lift:2},{...phase(),lift:-2,speed:14,speedLimit:false}],pix}
 }
 async function assemble(t,d){
  if(!d.ru.trim()||!d.en.trim()||d.ru.length>40||d.en.length>40)throw Error('Заполните оба названия, до 40 знаков')
  if(!d.phases.length||d.phases.length>6||!d.pix.some(Boolean))throw Error('Нужны фазы и рисунок мяча')
  range(d.power,0,255,'Сила')
  let result=tc(t),pk=t.packId||t.id,id='shot-'+fresh().id.slice(-8),path='supers/'+id+'.super.json',art='graphics/'+id+'.super.png'
  let def={format:2,id,name:{ru:d.ru.trim(),en:d.en.trim()},art:{file:art,cellWidth:16,cellHeight:16,anchorX:8,anchorY:8,looks:1},
  phases:d.phases.map((v,i)=>{
   for(let [key,low,high] of [['speed',0,32],['lift',-32,32],['duration',1,127],['strength',1,2],['gravity',0,255]])range(v[key],low,high,key)
   for(let k of ['x','y'])range(v.aim[k],-512,512,k)
   return {...v,next:i+1<d.phases.length?i+1:'end',frames:[{ticks:4,look:0}],after:'hold'}
  })}
  let pixels=bytes(289),cols=bytes(768)
  colors.forEach((v,i)=>cols.set(hex(v),i*3))
  d.pix.forEach((v,j)=>pixels[17*(1+Math.floor(j/15))+1+j%15]=v)
  let a=makePNG(17,17,pixels,cols),file=utf(JSON.stringify(def,null,2))
  result.other ||= {};result.man ||= {format:1,id:pk,name:t.en,version:'1.0.0',kind:'mod',requires:[{id:'classic',version:'>=1.0.0 <2.0.0'}],files:[]}
  for(let [name,v,kind] of [[path,file,'super'],[art,a,'super-art']]){
   if(result.other[name])throw Error('Файл с таким именем уже существует')
   result.other[name]=b64(v);result.man.files.push({path:name,kind,size:v.length,sha256:await sha(v)})
  }
  let roster=result.meta.characters||result.players.map(q=>({names:{ru:q.ru,en:q.en}}))
  roster[d.slot].super={ref:pk+'/'+id,power:d.power};result.meta.characters=roster
  let z=await gameMod(result),ins=await inspectMod(z),o=ins.select(result.metaPath||ins.candidates[0].path)
  if(o.other[path]!==result.other[path]||o.other[art]!==result.other[art]||o.meta.characters[d.slot].super.ref!==pk+'/'+id)throw Error('Ошибка повторного чтения суперудара')
  return result
 }
 function open(){
  let d=initial(),active=0,ink=3
  panel('Конструктор суперудара')
  let root=$('content'),g=group(root,'Игрок и удар','Создаётся отдельный удар формата 2. Существующие файлы мода сохранятся.')
  const slot=choose(g,'Игрок','',team.players.map((q,i)=>[i,q.ru]),player),power=qty(g,'Сила','Прибавка к удару.',d.power),ru=str(g,'Название RU','',d.ru,40),en=str(g,'Название EN','',d.en,40)
  let plot=add('canvas','','shotPlot');plot.width=450;plot.height=136
  micro(root,'Схема высоты и дистанции по фазам. Расчёт приблизительный, без столкновений и вратаря.')
  let tabs=add('div','','frow'),body=add('div'),r=add('div','','frow')
  function graph(){
   let c=plot.getContext('2d');c.clearRect(0,0,450,136)
   let points=[[0,0,0]],x=0,y=0
   d.phases.forEach((v,i)=>{x+=Math.min(v.speedLimit?8:32,v.speed)*v.duration;y=Math.max(0,y+v.lift*v.duration);points.push([x,y,i])})
   const max=Math.max(120,x),high=Math.max(55,...points.map(a=>a[1]))
   c.fillStyle='#bad6c0';c.font='12px system-ui';c.fillText('Высота',12,16);c.fillText('Дистанция →',354,130)
   c.strokeStyle='#6b9b81';c.beginPath();c.moveTo(14,108);c.lineTo(435,108);c.stroke()
   let px=14,py=108
   for(let [x,y,i] of points.slice(1)){let a=14+415*x/max,b=108-81*y/high;c.beginPath();c.moveTo(px,py);c.lineTo(a,b);c.strokeStyle=i===active?'#ceff79':'#abccfb';c.lineWidth=3;c.stroke();c.beginPath();c.arc(a,b,4,0,Math.PI*2);c.fillStyle=c.strokeStyle;c.fill();px=a;py=b}
  }
  function show(){
   tabs.replaceChildren();body.replaceChildren()
   d.phases.forEach((_,i)=>btn(''+(i+1),()=>{active=i;show()},active===i?'accent':'soft',tabs))
   let v=d.phases[active],box=group(body,'Фаза '+(active+1)+' из '+d.phases.length,'Фазы идут последовательно. После последней мяч продолжает обычный полёт.')
   for(let [obj,k,title,min,max] of [[v,'duration','Кадры',1,127],[v,'speed','Скорость',0,32],[v,'lift','Подъём',-32,32],[v,'strength','Борьба',1,2],[v.aim,'x','Цель X',-512,512],[v.aim,'y','Цель Y',-512,512],[v,'gravity','Гравитация',0,255]]){
    let el=control(box,title,min+' … '+max,'input');el.type='number';el.min=min;el.max=max;el.value=obj[k]
    el.oninput=()=>{obj[k]=el.value===''?NaN:+el.value;if(el.value&&el.validity.valid)graph()}
   }
   let limit=flags(box,'Ограничить скорость','Снимите для ускорения выше 8.',v.speedLimit);limit.onchange=()=>{v.speedLimit=limit.checked;graph()}
   plus.disabled=d.phases.length===6;minus.disabled=d.phases.length===1;graph()
  }
  const plus=btn('+ Фаза',()=>{d.phases.push(phase());active=d.phases.length-1;show()},'soft',r),minus=btn('Убрать фазу',()=>{d.phases.splice(active,1);active=Math.max(0,active-1);show()},'soft',r)
  show()
  add('h3','Мяч · 15 × 15');let grid=add('canvas','','ballGrid'),tools=add('div','','frow')
  function draw(){putPixels(grid,d.pix,colors,15,15);Array.from(tools.children).forEach((b,i)=>b.classList.toggle('active',i===ink))}
  colors.forEach((v,i)=>{let b=btn(i?'':'×',()=>{ink=i;draw()},'dotInk',tools);if(i)b.style.background=v;b.title=i?'Цвет '+i:'Стереть'})
  function mark(e){let b=grid.getBoundingClientRect(),x=Math.floor(15*(e.clientX-b.left)/b.width),y=Math.floor(15*(e.clientY-b.top)/b.height);if(x>=0&&y>=0&&x<15&&y<15){d.pix[x+y*15]=ink;draw()}}
  grid.onpointerdown=e=>{grid.setPointerCapture(e.pointerId);mark(e)};grid.onpointermove=e=>{if(grid.hasPointerCapture(e.pointerId))mark(e)};draw()
  let save=btn('Сохранить и назначить',async()=>{
   save.disabled=true
   try{
    Object.assign(d,{ru:ru.value,en:en.value,power:power(),slot:+slot.value})
    let t=team,copy=await assemble(t,d)
    if(t!==team||!save.isConnected)return
    if(ClubVault.isReady())await ClubVault.checkpoint('До создания суперудара')
    if(t!==team||!save.isConnected)return
    Object.assign(team,{other:copy.other,man:copy.man,meta:copy.meta});persist();hide();render();note('Суперудар назначен · '+team.players[d.slot].ru)
   }catch(e){note(e.message)}finally{save.disabled=false}
  },'accent')
 }
 return {initial,assemble,open}
})()
