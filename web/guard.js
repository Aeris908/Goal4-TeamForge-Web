if(typeof GAME_DB==='undefined'){
 const msg=document.createElement('main')
 msg.innerHTML='<h1>Графика недоступна</h1><p>Для запуска нужен файл данных с goal3.nekketsu.site. Проверьте подключение и перезагрузите страницу.</p><button class="accent">Повторить</button>'
 msg.querySelector('button').onclick=()=>location.reload()
 document.body.replaceChildren(msg)
}
