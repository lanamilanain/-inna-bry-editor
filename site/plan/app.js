'use strict'
const $=s=>document.querySelector(s), form=$('#form'), el=form.elements, dlg=$('#editor')
const key='inna.plan.v2', today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date())
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let data={items:[],seeded:false}, tab='Instagram', opened=null, draft, active, dirty=false, timer
const isIG=()=>tab==='Instagram'
const labels={notes:'Текст поста',slides:'Слайды карусели',stories:'Сторис',screen:'Надпись в Reels',voice:'Что говорить в кадре или за кадром',shots:'Что снять',memo:'Для себя'}
function sections(p){
 const keys= p.platform==='Threads'?['notes','memo']:['notes',...(p.kind==='Карусель'?['slides']:p.kind==='Reels'?['screen','voice','shots']:[]),'stories','memo']
 return keys.flatMap(k=>Array.isArray(p[k])?p[k].map((v,i)=>[k,v,i]):[[k,p[k]||'']])
}
function toast(s){clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,2200)}
let snapshot=null
function save(next){
 try{
 if(localStorage.getItem(key)!==snapshot)throw Error('План изменился в другой вкладке. Обнови страницу перед сохранением.')
 let json=JSON.stringify(next);localStorage.setItem(key,json);snapshot=json;data=next;return true
 }catch(e){alert(e.message.includes('вкладке')?e.message:'Нет доступа к памяти браузера. Изменения не сохранены.');return false}
}
const validDay=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
function normalize(p){
 if(!p||!['Instagram','Сторис','Threads'].includes(p.platform)||!validDay(p.day)||typeof p.title!=='string')throw Error()
 let q={platform:p.platform==='Threads'?'Threads':'Instagram',day:p.day,title:p.title,done:!!p.done,time:p.time||'',kind:p.kind||'Пост'}
 if(typeof q.kind!=='string'||typeof q.time!=='string'||q.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(q.time))throw Error()
 for(let k in labels){
 let v=p[k]
 if(k==='slides' && Array.isArray(v)){
   if(v.some(x=>typeof x!=='string'))throw Error()
   q.slides=v.length>1?v.map((x,i)=>String(i+1).padStart(2,'0')+'. '+x).join('\n\n'):(v[0]||'')
  }
  else if(k==='stories'){if(v!=null&&(!Array.isArray(v)||v.some(x=>typeof x!=='string')))throw Error();q[k]=v||[]}
 else{if(v!=null&&typeof v!=='string')throw Error();q[k]=v||''}
 }
 if(p.platform==='Сторис'){q.kind='Сторис';q.stories=[p.notes||p.title];q.notes=''}
 if(q.platform==='Threads')q.kind='Ветка'
 else if(!['Карусель','Пост','Reels','Сторис'].includes(q.kind))q.kind=/reels/i.test(q.kind)?'Reels':'Пост'
 return q
}
function row(p,i){
 let expanded=opened===i, parts=sections(p).filter(x=>x[1].trim()), preview=p.notes||parts[0]?.[1]||''
 return `<article><div class="summary"><button data-open="${i}" aria-expanded="${expanded}"><span class="meta">${[p.time,p.kind,p.done?'Готово':''].filter(Boolean).map(esc).join(' · ')}</span><h3>${esc(p.title)}</h3>${!expanded&&preview!==p.title?'<p class="preview">'+esc(preview)+'</p>':''}</button><input type="checkbox" aria-label="Опубликовано · ${esc(p.title)}" data-check="${i}" ${p.done?'checked':''}></div>
 ${expanded?'<div class="detail">'+parts.map(([k,v,n])=>`<div class="part"><div class="row"><b>${labels[k]} ${n===undefined?'':n+1}</b><button data-copy>Копировать</button></div><p>${esc(v)}</p></div>`).join('')+'</div>':''}
 <div class="actions"><button data-open="${i}">${expanded?'Свернуть ↑':'Открыть ↓'}</button>${!expanded&&p.notes?'<button data-quick="'+i+'">Копировать</button>':''}<button data-edit="${i}">Изменить</button></div></article>`
}
function render(){
 $('#ig').setAttribute('aria-pressed',isIG());$('#th').setAttribute('aria-pressed',!isIG())
 let f=$('#filter').selectedIndex,q=$('#search').value.toLowerCase().trim()
 let rows=data.items.map((p,i)=>({p,i})).filter(({p})=>p.platform===tab&&(!f||p.done===(f===2))&&[p.title,p.kind,p.day,...sections(p).map(x=>x[1])].join(' ').toLowerCase().includes(q))
 rows.sort((a,b)=>(a.p.day+a.p.time).localeCompare(b.p.day+b.p.time))
 let groups=new Map()
 for(let {p,i} of rows)groups.set(p.day,(groups.get(p.day)||'')+row(p,i))
 $('#count').textContent='Записей: '+rows.length+' · Готово: '+rows.filter(x=>x.p.done).length
 $('#feed').innerHTML=Array.from(groups,([d,html])=>{
 let date=new Date(d+'T12:00:00'), fmt=o=>date.toLocaleDateString('ru',o).replace('.','')
 return `<section data-date="${d}" class="${d===today()?'current':''}"><div class="date"><strong>${d.slice(-2)}</strong>${fmt({month:'short'})}<small>${fmt({weekday:'short'})}</small><small>${d.slice(0,4)}</small></div><div>${html}</div></section>`
 }).join('')||'<p>'+(q||f?'Здесь ничего нет. Попробуй другой фильтр.':'Нажми «＋ Свой пост», чтобы добавить первую запись. Если у тебя есть личная ссылка на план, открой её в этом браузере.')+'</p>'
}
function jump(day){
 let all=[...document.querySelectorAll('section')],s=all.find(x=>x.dataset.date>=day)||all.at(-1)
 if(s&&s!==all[0])s.scrollIntoView();else window.scrollTo(0,0)
}
function reset(){opened=null;$('#search').value='';$('#filter').selectedIndex=0}
function change(t){tab=t;reset();render();jump(today())}
$('#ig').onclick=()=>change('Instagram');$('#th').onclick=()=>change('Threads')
$('#today').onclick=()=>change(tab);$('#filter').onchange=render;$('#search').oninput=render
async function copy(s){
 try{await navigator.clipboard.writeText(s);toast('Скопировано')}
 catch{let t=document.createElement('textarea');t.value=s;document.body.append(t);t.select();if(!document.execCommand('copy'))prompt('Скопируй текст',s);t.remove()}
}
$('#feed').onclick=e=>{
 let b=e.target.closest('button');if(!b)return
 let a=b.dataset
 if('open' in a){opened=opened===+a.open?null:+a.open;render();if(opened!=null){let node=$('[data-open="'+opened+'"]');if(node.getBoundingClientRect().top<68)node.closest('section').scrollIntoView()}}
 if('edit' in a)edit(+a.edit)
 if('quick' in a)copy(data.items[a.quick].notes)
 if('copy' in a)copy(b.closest('.part').querySelector('p').textContent)
}
$('#feed').onchange=e=>{
 let i=+e.target.dataset.check,items=data.items.slice();items[i]={...items[i],done:e.target.checked};save({...data,items});render()
}
function fields(){
 draft.kind=isIG()?el.kind.value:'Ветка'
 if(!draft.stories.length)draft.stories.push('')
 $('#parts').innerHTML=sections(draft).map(([k,v,n])=>{
 let arr=n!==undefined
 return `<label>${labels[k]} ${arr?n+1:''}<textarea data-field="${k}" data-index="${n??''}" rows="${k==='slides'?14:k==='voice'?9:k==='notes'?6:3}">${esc(v)}</textarea></label>`+(arr?`<div class="row"><button class="sub" type="button" data-del="${k}" data-n="${n}">Убрать</button>${n===draft[k].length-1?'<button class="sub" type="button" data-plus="'+k+'">＋ Ещё '+labels[k].toLowerCase()+'</button>':''}</div>`:'')
 }).join('')
}
function edit(i){
 active=i;draft=JSON.parse(JSON.stringify(data.items[i]||normalize({platform:tab,day:today(),title:'',time:isIG()?'18:30':'12:00'})))
 $('#network').textContent=tab;$('#remove').hidden=i==null;$('#format').hidden=!isIG()
 for(let k of ['day','time','title','kind'])el[k].value=draft[k]
 el.done.checked=draft.done;dirty=false;fields();dlg.showModal();dlg.scrollTop=0
}
$('#add').onclick=()=>edit()
form.oninput=e=>{dirty=true;let {field:k,index:n}=e.target.dataset;if(k){if(n==='')draft[k]=e.target.value;else draft[k][+n]=e.target.value}}
el.kind.onchange=fields
$('#parts').onclick=e=>{
 let {plus,del,n}=e.target.dataset;if(!plus&&!del)return
 if(plus)draft[plus].push('')
 if(del){if(draft[del][n]&&!confirm('Убрать этот текст?'))return;draft[del].splice(+n,1)}
 dirty=true;fields();if(plus)[...document.querySelectorAll('[data-field="'+plus+'"]')].at(-1).focus()
}
$('#cancel').onclick=()=>{if(!dirty||confirm('Закрыть без сохранения?'))dlg.close()}
dlg.oncancel=e=>{e.preventDefault();$('#cancel').click()}
form.onsubmit=e=>{
 e.preventDefault();let p={...draft,day:el.day.value,time:el.time.value,done:el.done.checked}
 p.title=el.title.value.trim()||sections(p).find(a=>a[1].trim())?.[1].trim().split('\n')[0].slice(0,65)
 if(!p.title||!validDay(p.day))return alert('Проверь дату и добавь название или текст.')
 p.stories=p.stories.filter(x=>x.trim())
 let items=data.items.slice(),i=active??items.length;items[i]=p
 if(save({...data,items})){dlg.close();reset();opened=i;render();jump(p.day);toast('Сохранено')}
}
$('#remove').onclick=()=>{if(confirm('Удалить запись?')&&save({...data,items:data.items.filter((p,i)=>i!==active)})){dlg.close();opened=null;render()}}
$('#backup').onclick=()=>$('#copies').showModal()
$('#download').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='inna-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('#upload').onclick=()=>$('#file').click()
$('#file').onchange=async e=>{
 try{let a=JSON.parse(await e.target.files[0].text()),old=Array.isArray(a),items=(old?a:a.items).map(normalize)
 if(confirm(old?'Добавить записи из старого плана?':'Заменить план резервной копией?')&&save(old?{...data,items:data.items.concat(items)}:{items,seeded:!!a.seeded,revision:a.revision===3?3:0})){$('#copies').close();change(tab)}}
 catch{alert('Не удалось прочитать копию.')}finally{e.target.value=''}
}
window.onstorage=e=>{if(e.key===key)$('#notice').textContent='В другой вкладке есть изменения. Обнови страницу.'}
async function start(){
 document.body.inert=true
 try{
 snapshot=localStorage.getItem(key)
 if(snapshot){let a=JSON.parse(snapshot);data={...a,items:a.items.map(normalize)}}
 else{let old=localStorage.getItem('inna.blog.plan.v1');if(old)data.items=JSON.parse(old).map(normalize)}
 if(data.seeded&&!data.revision&&!location.hash)$('#notice').textContent='Чтобы обновить тексты, открой личную ссылку на план из чата.'
 if(!data.revision&&location.hash.length>1){
 let raw=Uint8Array.from(atob(location.hash.slice(1).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0))
 let k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
 let res=await fetch('winter3.bin'),buf=new Uint8Array(await res.arrayBuffer())
 let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},k,buf.slice(12))
 const pack=JSON.parse(new TextDecoder().decode(plain))
 const updated=pack.items.map(normalize),original=pack.previous.map(normalize)
 let items=data.seeded?data.items.map(p=>{
   const i=original.findIndex(o=>o.platform===p.platform&&o.kind===p.kind&&o.title===p.title)
   if(i<0||p.done)return p
   const edited={...p}
   for(const field of Object.keys(labels)){
    if(JSON.stringify(p[field])===JSON.stringify(original[i][field]))edited[field]=updated[i][field]
   }
   return edited
 }):data.items.concat(updated)
 const next={items,seeded:true,revision:3}
 if(!save(next))data=next
 }
 }catch{$('#notice').textContent='Не удалось загрузить план. Проверь личную ссылку и доступ к памяти браузера.'}
 document.body.inert=false;change(tab)
}
start()
