'use strict'
const $=s=>document.querySelector(s), form=$('#form'), el=form.elements, dlg=$('#editor')
const key='inna.plan.v2', today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date())
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let data={items:[],seeded:false}, tab='Instagram', opened=null, draft, active, dirty=false, timer
const isIG=()=>tab==='Instagram'
const labels={notes:'Текст',slides:'Слайды карусели',stories:'Сторис',screen:'Надпись в Reels',voice:'Озвучка',shots:'Что снять',memo:'Для себя'}
function sections(p){
 if(p.platform==='Личное')return [['notes',p.notes||'']]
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
 if(!p||!['Instagram','Сторис','Threads','Личное'].includes(p.platform)||!validDay(p.day)||typeof p.title!=='string')throw Error()
 let q={platform:['Threads','Личное'].includes(p.platform)?p.platform:'Instagram',day:p.day,title:p.title,done:!!p.done,time:p.time||'',kind:p.kind||'Пост'}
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
 if(q.platform==='Личное')q.kind='Запись';else if(q.platform==='Threads')q.kind='Ветка'
 else if(!['Карусель','Пост','Reels','Сторис'].includes(q.kind))q.kind=/reels/i.test(q.kind)?'Reels':'Пост'
 return q
}
function row(p,i){
 let preview=p.notes||sections(p).find(x=>x[1].trim())?.[1]||''
 return `<article><button class="note" data-edit="${i}"><small>${[p.time,isIG()?p.kind:'',p.done?'Опубликовано':''].filter(Boolean).map(esc).join(' · ')}</small><b>${esc(p.title)}</b><span>${esc(preview)}</span></button><label ${tab==="Личное"?"hidden":""} class="tick"><input type="checkbox" aria-label="Опубликовано · ${esc(p.title)}" data-check="${i}" ${p.done?'checked':''}></label></article>`
}
function render(){
 $('#ig').setAttribute('aria-pressed',isIG());$('#th').setAttribute('aria-pressed',tab==='Threads');$('#mine').setAttribute('aria-pressed',tab==='Личное');$('#filter').hidden=tab==='Личное'
 let f=$('#filter').selectedIndex,q=$('#search').value.toLowerCase().trim()
 let rows=data.items.map((p,i)=>({p,i})).filter(({p})=>p.platform===tab&&(!f||p.done===(f===2))&&[p.title,p.kind,p.day,...sections(p).map(x=>x[1])].join(' ').toLowerCase().includes(q))
 rows.sort((a,b)=>(a.p.day+a.p.time).localeCompare(b.p.day+b.p.time))
 if(tab==='Личное')rows.reverse();let groups=new Map()
 for(let {p,i} of rows)groups.set(p.day,(groups.get(p.day)||'')+row(p,i))
 $('#stamp').textContent=tab==='Личное'?'Мой дневник':new Date(today()+'T12:00').toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'})
 $('#count').textContent=tab==='Личное'?'Записей · '+rows.length:rows.filter(x=>x.p.done).length+' / '+rows.length
 $('#feed').innerHTML=Array.from(groups,([d,html])=>{
 let date=new Date(d+'T12:00:00'), fmt=o=>date.toLocaleDateString('ru',o).replace('.','')
 return `<section data-date="${d}" class="${d===today()?'current':''}"><div class="date"><strong>${d.slice(-2)}</strong>${fmt({month:'short'})}<small>${fmt({weekday:'short'})}</small></div><div>${html}</div></section>`
 }).join('')||'<p>'+(q||f?'Здесь ничего нет. Попробуй другой фильтр.':'Нажми «+ Запись», чтобы добавить первую запись.')+'</p>'
}
function jump(day){
 let all=[...document.querySelectorAll('section')],s=all.find(x=>x.dataset.date>=day)||all.at(-1)
 if(tab!=='Личное'&&s&&s!==all[0])s.scrollIntoView();else window.scrollTo(0,0)
}
function reset(){opened=null;$('#search').value='';$('#filter').selectedIndex=0}
function change(t){tab=t;reset();render();jump(today())}
$('#mine').onclick=()=>change('Личное');$('#ig').onclick=()=>change('Instagram');$('#th').onclick=()=>change('Threads')
$('#today').onclick=()=>change(tab);$('#filter').onchange=render;$('#search').oninput=render
async function copy(t,b){
 try{await navigator.clipboard.writeText(t.value)}
 catch{t.focus();t.select();if(!document.execCommand('copy'))return}
 b.textContent='Скопировано';setTimeout(()=>b.textContent='Копировать',1300)
}
$('#feed').onclick=e=>{
 let b=e.target.closest('[data-edit]');if(b)edit(+b.dataset.edit)
}
$('#feed').onchange=e=>{
 let i=+e.target.dataset.check,items=data.items.slice();items[i]={...items[i],done:e.target.checked};save({...data,items});render()
}
function fit(t){
 const offset=dlg.scrollTop
 t.style.height='auto'
 t.style.height=t.scrollHeight+2+'px'
 dlg.scrollTop=offset
}
form.addEventListener('toggle',()=>fitAll(),true)
function fitAll(){if(dlg.open)form.querySelectorAll('textarea').forEach(t=>{if(t.offsetWidth)fit(t)})}
function fields(){
 draft.kind=isIG()?el.kind.value:tab==='Личное'?'Запись':'Ветка';$('.status').hidden=tab==='Личное'
 if(!draft.stories.length)draft.stories.push('')
 $('#parts').innerHTML=sections(draft).map(([k,v,n])=>{
 let name=(k==='notes'?(tab==='Threads'?'Текст ветки':isIG()?'Подпись':'Моя запись'):labels[k])+(n===undefined?'':' '+(n+1))
 const fold=['memo','shots'].includes(k);return `${fold?'<details class="extra"><summary>'+name+'</summary>':''}<div class="block" data-part="${k}"><div class="row"><span>${name}</span><button type="button" data-copy>Копировать</button></div><textarea aria-label="${name}" data-field="${k}" data-index="${n??''}" rows="1" placeholder="${k==='notes'?'Начни писать…':name}">${esc(v)}</textarea>${k==='stories'?'<button type="button" class="erase" data-del="'+n+'">Убрать</button>'+(n===draft.stories.length-1?'<button type="button" data-plus>＋ Сторис</button>':'<div style="clear:both"></div>'):''}</div>${fold?'</details>':''}`
 }).join('')
 fitAll()
}
function calendar(open){
 $('#calendar').hidden=!open
 $('#when').setAttribute('aria-expanded',String(open))
}
$('#when').onclick=()=>calendar($('#calendar').hidden)
function dateLabel(){
 $('#when').textContent=validDay(el.day.value)?new Date(el.day.value+'T12:00:00').toLocaleDateString('ru',{day:'numeric',month:'short'})+(el.time.value?' · '+el.time.value:''):'Укажи дату'
}
let wasDay
function edit(i){
 active=i;draft=structuredClone(data.items[i]||normalize({platform:tab,day:today(),title:'',time:isIG()?'18:30':'12:00'}))
 wasDay=draft.day
 $('#network').textContent=tab;$('#remove').hidden=i==null;$('#format').hidden=!isIG()
 for(let k of ['day','time','title','kind'])el[k].value=draft[k]
 el.done.checked=draft.done;dirty=false;$('#saved').textContent='';calendar(false);dateLabel()
 fields();dlg.showModal();dlg.scrollTop=0;fitAll();document.fonts.ready.then(fitAll)
 if(i==null)el.title.focus()
}
function persist(){
 if(!dirty)return true
 const p={...draft,day:el.day.value,time:el.time.value,done:el.done.checked,stories:draft.stories.filter(x=>x.trim())}
 p.title=el.title.value.trim()||sections(p).find(x=>x[1].trim())?.[1].trim().split('\n')[0].slice(0,65)
 if(!p.title&&active==null)return true
 if(!validDay(p.day)||!p.title){$('#saved').textContent='Черновик';return false}
 const items=data.items.slice(),i=active??items.length;items[i]=p
 if(!save({...data,items}))return false
 active=i;dirty=false;$('#remove').hidden=false;$('#saved').textContent='Сохранено';return true
}
function finish(){
 if(!persist()){
 if(!confirm('Не удалось сохранить. Выйти без последних изменений?'))return
 }
 const day=data.items[active]?.day;dlg.close();render()
 if(day&&day!==wasDay)jump(day)
}
$('#add').onclick=()=>edit()
form.oninput=e=>{
 let t=e.target,{field:k,index:n}=t.dataset
 if(t===el.kind)return
 if(k){if(n==='')draft[k]=t.value;else draft[k][+n]=t.value}
 if(t.tagName==='TEXTAREA')fit(t)
 if(t===el.day||t===el.time)dateLabel()
 dirty=true;persist()
}
el.kind.onchange=()=>{fields();dirty=true;persist()}
$('#parts').onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 if('copy' in b.dataset)return copy(b.closest('.block').querySelector('textarea'),b)
 const i=b.dataset.del
 if(i!=null){
 if(draft.stories[i]&&!confirm('Убрать эту сторис?'))return
 draft.stories.splice(+i,1)
 }else draft.stories.push('')
 fields();dirty=true;persist()
 if(i==null)Array.from(form.querySelectorAll('[data-field="stories"]')).at(-1).focus()
}
$('#cancel').onclick=finish
dlg.oncancel=e=>{e.preventDefault();finish()}
form.onsubmit=e=>{e.preventDefault();finish()}
window.addEventListener('resize',fitAll)
$('#remove').onclick=()=>{if(confirm('Удалить заметку?')&&save({...data,items:data.items.filter((p,i)=>i!==active)})){dirty=false;dlg.close();render()}}
$('#backup').onclick=()=>$('#copies').showModal()
$('#download').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='inna-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('#upload').onclick=()=>$('#file').click()
$('#file').onchange=async e=>{
 try{let a=JSON.parse(await e.target.files[0].text()),old=Array.isArray(a),items=(old?a:a.items).map(normalize)
 if(confirm(old?'Добавить записи из старого плана?':'Заменить план резервной копией?')&&save(old?{...data,items:data.items.concat(items)}:{items,seeded:!!a.seeded,revision:a.revision||0})){$('#copies').close();change(tab)}}
 catch{alert('Не удалось прочитать копию.')}finally{e.target.value=''}
}
window.onstorage=e=>{if(e.key===key)$('#notice').textContent='В другой вкладке есть изменения. Обнови страницу.'}
async function start(){
 const width=Number(new URLSearchParams(location.search).get('width'))
 if([320,375,390,402,430].includes(width))document.documentElement.style.setProperty('--page',width+'px')
 document.body.inert=true
 try{
 snapshot=localStorage.getItem(key)
 if(snapshot){let a=JSON.parse(snapshot);data={...a,items:a.items.map(normalize)}}
 else{let old=localStorage.getItem('inna.blog.plan.v1');if(old)data.items=JSON.parse(old).map(normalize)}
 if(data.revision!==5&&!location.hash)$('#notice').textContent='Чтобы обновить тексты, открой личную ссылку на план из чата.'
 if(data.revision!==5&&location.hash.length>1){
 let raw=Uint8Array.from(atob(location.hash.slice(1).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0))
 let k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
 let res=await fetch('winter5.bin'),buf=new Uint8Array(await res.arrayBuffer())
 let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},k,buf.slice(12))
 const pack=JSON.parse(new TextDecoder().decode(plain))
 const updated=pack.items.map(normalize),original=pack.previous.map(normalize)
 const same=(a,b)=>JSON.stringify({...a,done:false})===JSON.stringify({...b,done:false})
 const items=data.items.slice()
 for(const [i,p] of updated.entries()){
   const before=original[i]
   const j=items.findIndex(x=>same(x,before)||same(x,p)||(pack.older[i]&&same(x,normalize(pack.older[i]))))
   if(j>=0){if(!items[j].done)items[j]=p;continue}
   if(!data.seeded||!items.some(x=>x.day===p.day&&x.platform===p.platform&&x.time===p.time&&x.done))items.push(p)
 }
 const next={items,seeded:true,revision:5}
 if(!save(next))data=next
 }
 }catch{$('#notice').textContent='Не удалось загрузить план. Проверь личную ссылку и доступ к памяти браузера.'}
 document.body.inert=false;change(tab);document.fonts.ready.then(fitAll)
}
start()
