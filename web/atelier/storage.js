const atelierStore=new Proxy({},{
 get(_,k){if(k==='getItem')return key=>localStorage.getItem('atelier2:'+key)
 if(k==='setItem')return (key,v)=>localStorage.setItem('atelier2:'+key,v)
 if(k==='removeItem')return key=>localStorage.removeItem('atelier2:'+key)},
 ownKeys(){return Object.keys(localStorage).filter(k=>k.startsWith('atelier2:')).map(k=>k.slice(9))},
 getOwnPropertyDescriptor(){return {configurable:true,enumerable:true}}
})
