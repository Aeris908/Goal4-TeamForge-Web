const aligned={"1":[0,0,0,0],"2":[0,0,-1,-1],"4":[0,0,0,0],"5":[0,2,0,0],"6":[2,0,-2,1],"7":[0,2,-1,0],"8":[2,3,-1,1],"9":[0,5,-1,0],"10":[0,3,1,-1],"11":[0,0,-1,-5],"12":[0,0,0,-6],"13":[0,6,-2,-4],"14":[0,6,-2,-4],"15":[0,4,-1,-4],"16":[0,0,0,0],"17":[0,0,0,0],"19":[0,0,-2,0],"20":[0,0,0,0],"21":[0,0,-1,1],"22":[0,3,-1,1],"25":[0,0,-1,0]}
// Map a pose back into the 24 x 16 reference frame. Align the mask on this player's silhouette.
const ForgeTransfer=(()=>{
 function inverse(r,dx,dy,x,y){
  let a=r&1?y:x,b=r&1?x:y
  return [(r&2?23-a:a)+dx,(r&4?15-b:b)+dy]
 }
 function read(h,i){let g=G[i],map=hm(g,h);return {w:g.box[2],height:g.box[3],map,a:map.map(k=>get(h,k))}}
 function registration(source,dest,i,src){
  let [,r,ox,oy]=aligned[i]
  if(src===0&&[6,8].includes(i)){ox--;oy--}
  let best=-Infinity,chosen
  for(let dx=ox-2;dx<=ox+2;dx++)for(let dy=oy-2;dy<=oy+2;dy++){
   let score=-6*(Math.abs(dx-ox)+Math.abs(dy-oy)),mapping=[]
   for(let j=0;j<dest.map.length;j++){
    const [u,v]=inverse(r,dx,dy,j%dest.w,Math.floor(j/dest.w)),k=u>=0&&u<24&&v>=0&&v<16?24*v+u:-1
    mapping.push(k)
    if(dest.map[j]<0)continue
    let a=source.a[k]||0,b=dest.a[j]
    if(a&&b)score+=a===b?4:2
    else if(a||b)score-=2
   }
   if(score>best){best=score;chosen=mapping}
  }
  return chosen
 }
 function propose(ref,h,done,src=0,all=false,previous={}){
  const origin=read(ref,src),live=read(h,src),out=[],changed=live.a.map((v,i)=>v!==origin.a[i]?1:0)
  for(const i of order){
   if(i===src||i===0||src===2&&![6,8].includes(i)||src===17&&![16,19,20,25].includes(i)||src===1&&![4,5,7,9,10,11,12,13,14,15,21,22].includes(i))continue
   const dest=read(ref,i),now=read(h,i),untouched=now.a.every((v,j)=>v===dest.a[j]),blank=!now.a.some(Boolean)
   const keep=done.includes(i)||(!untouched&&!blank&&previous[i]!==b64(Uint8Array.from(now.a)))
   if(keep){out.push({i,locked:true});continue}
   const indices=registration(origin,dest,i,src),patch=new Map()
   let clipped=0
   for(let j=0;j<indices.length;j++){
    const s=indices[j],k=now.map[j];if(k<0||s<0)continue
    let val=live.a[s],old=origin.a[s],under=dest.a[j],y=Math.floor(s/24)
    if(!changed[s]&&!all&&!blank)continue
    if([2,6,8].includes(i)&&src!==2&&y>8)continue
    if(!all&&[4,5,16,19,20,25].includes(i)&&y>=9&&old!==under)continue
    if(!all&&!blank&&old&&under!==old&&val===0)continue
    if(!changed[s]&&blank&&!all)val=under
    if(i===7&&val&&val<12)val=val===1?13:val>=10?14:15
    if(val!==now.a[j])patch.set(k,val)
   }
   const a=h.slice();for(const [k,v] of patch)set(a,k,v)
   const result=read(a,i)
   if(result.a.filter(Boolean).length<8)patch.clear()
   if(patch.size)out.push({i,patch,a,hard:[2,6,7,8,11,12,13,14,15,21,22].includes(i)})
  }
  return out
 }
 function inspect(t){
  let issues=[]
  t.players.forEach((q,n)=>{
   let h=from64(q.head),ref=q.reference?.length===10924?from64(q.reference):from64(GAME_DB.teams[t.base].art).slice(8+8207*n,8200+8207*n)
   for(let i of order){
    let {w,a}=read(h,i),count=a.filter(Boolean).length
    let native=read(ref,i).a,loose=a.some((v,j)=>v&&v!==native[j]&&!(j%w&&a[j-1]||j%w<w-1&&a[j+1]||a[j-w]||a[j+w]))
    let reason=count<8?'Меньше 8 пикселей':a.some((v,j)=>v>=3&&v<=6&&v!==native[j])?'Цвет формы на голове':loose?'Одиночный пиксель':q.generated?.[i]&&!q.done.includes(i)?'Проверить перенос':''
    if(reason)issues.push({n,i,reason})
   }
  });return issues
 }
 return {read,propose,inspect}
})()
