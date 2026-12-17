/* Quite Image Studio — manual, button-only image generation for SillyTavern.
 * Independent OpenAI-compatible director + image artist connections.
 * Inspired by the supplied SLAYImages / Silliimages provider patterns and HUD's
 * explicit user-confirmation interaction. No generation hooks are registered.
 */
(() => {
  'use strict';
  const EXT = 'quite-image-studio';
  const DEFAULTS = {
    artist: { endpoint: 'https://relay.fast/v1', key: '', model: 'gpt-image-2.5', size: '1024x1024', quality: 'high', output_format: 'png' },
    director: { endpoint: 'https://relay.fast/v1', key: '', model: 'gpt-6.2-astra', temperature: 0.7 },
    posts: 2, directorEnabled: true, describeReference: false,
    style: '', styles: [], refs: [], faceRefs: [], detailRefs: [], wardrobe: '', description: '',
    includeStyleRefs: false, aspect: 'auto', promptPreview: true, lastPrompt: ''
  };
  let settings = structuredClone(DEFAULTS), panel, modal, busy = false;
  const ctx = () => window.SillyTavern?.getContext?.() || {};
  const $ = (s, root=document) => root.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone = v => JSON.parse(JSON.stringify(v));
  const merge = (a,b) => { for (const [k,v] of Object.entries(b||{})) a[k] = v && typeof v==='object' && !Array.isArray(v) ? merge(a[k]||{},v) : v; return a; };
  function load(){
    const c=ctx(); c.extensionSettings ||= {}; c.extensionSettings[EXT] ||= {};
    settings=merge(clone(DEFAULTS),c.extensionSettings[EXT]);
    settings.styles ||= []; settings.refs ||= []; settings.faceRefs ||= []; settings.detailRefs ||= [];
  }
  function save(){ const c=ctx(); c.extensionSettings ||= {}; c.extensionSettings[EXT]=clone(settings); c.saveSettingsDebounced?.(); }
  function endpoint(path, cfg){ return cfg.endpoint.replace(/\/+$/,'') + path; }
  function auth(cfg){ return { 'Authorization': `Bearer ${cfg.key}` }; }
  async function apiJson(url, cfg, options={}){
    if(!cfg.key.trim()) throw new Error('Добавь API-ключ в настройках подключения.');
    const r=await fetch(url,{...options,headers:{...auth(cfg),...(options.headers||{})}});
    const raw=await r.text(); let data; try{data=JSON.parse(raw)}catch{data={error:{message:raw.slice(0,800)}}}
    if(!r.ok) throw new Error(data?.error?.message || `HTTP ${r.status}: ${raw.slice(0,300)}`);
    return data;
  }
  async function refreshModels(kind){
    const cfg=settings[kind]; const data=await apiJson(endpoint('/models',cfg),cfg);
    const models=(data.data||data.models||[]).map(x=>typeof x==='string'?x:x.id).filter(Boolean).sort();
    if(!models.length) throw new Error('Сервер не вернул список моделей. Можно вписать модель вручную.');
    const select=$(`#qis-${kind}-model`); if(select){ const current=cfg.model; select.innerHTML=models.map(m=>`<option value="${esc(m)}">${esc(m)}</option>`).join(''); if(models.includes(current))select.value=current; else {cfg.model=models[0];select.value=cfg.model;} }
    save(); toast(`Получено моделей: ${models.length}`); return models;
  }
  function toast(message, error=false){
    let el=$('#qis-toast'); if(!el){el=document.createElement('div');el.id='qis-toast';document.body.append(el)}
    el.textContent=message;el.className=error?'qis-toast error':'qis-toast';el.classList.add('show');clearTimeout(el._timer);el._timer=setTimeout(()=>el.classList.remove('show'),4200);
  }
  function fileToData(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file)})}
  async function imageAsData(src){
    if(src.startsWith('data:')) return src;
    const r=await fetch(src); if(!r.ok) throw new Error(`Не удалось прочитать референс: HTTP ${r.status}`);
    return await fileToData(await r.blob());
  }
  function dataToBlob(data){const [head,b64]=data.split(',');const mime=(head.match(/data:([^;]+)/)||[])[1]||'image/png';const bin=atob(b64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return new Blob([bytes],{type:mime});}
  async function addRefs(input, bucket){
    const files=[...input.files]; for(const f of files){if(!f.type.startsWith('image/'))continue;const data=await fileToData(f);settings[bucket].push({name:f.name,data,description:''});}
    input.value='';save();renderRefs(bucket);toast('Референсы добавлены.');
  }
  function renderRefs(bucket){const box=$(`#qis-${bucket}-list`);if(!box)return;box.innerHTML=settings[bucket].map((r,i)=>`<div class="qis-ref"><img src="${r.data}"/><input data-ref-desc="${bucket}:${i}" placeholder="Что важно сохранить?" value="${esc(r.description||'')}"/><button data-remove-ref="${bucket}:${i}" title="Удалить">×</button></div>`).join('')||'<div class="qis-muted">Пока нет референсов</div>';}
  function styleOptions(){return settings.styles.map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('')}
  function renderPanel(){
    if(panel)panel.remove(); panel=document.createElement('div');panel.id='qis-panel';panel.className='qis-panel open';
    panel.innerHTML=`<div class="qis-head"><div><div class="qis-brand">🦎 Quite Image Studio</div><small>ручная генерация · OpenAI-compatible</small></div><button class="qis-close" id="qis-close">×</button></div>
    <div class="qis-tabs"><button class="active" data-tab="artist">Художник</button><button data-tab="director">Режиссёр</button><button data-tab="library">Библиотека</button></div>
    <section class="qis-tab active" data-pane="artist">
      <h3>API-подключение</h3><label>Тип API<select disabled><option>OpenAI-compatible</option></select></label>
      <label>Endpoint<input id="qis-artist-endpoint" value="${esc(settings.artist.endpoint)}" placeholder="https://.../v1"></label>
      <label>API key<input id="qis-artist-key" type="password" value="${esc(settings.artist.key)}" autocomplete="off"></label>
      <div class="qis-inline"><label class="grow">Модель<input id="qis-artist-model" list="qis-artist-model-list" value="${esc(settings.artist.model)}"></label><button id="qis-artist-refresh" class="qis-refresh" title="Обновить список моделей">🔃</button><datalist id="qis-artist-model-list"></datalist></div>
      <div class="qis-inline"><label class="grow">Размер<select id="qis-size"><option>1024x1024</option><option>1536x1024</option><option>1024x1536</option><option>auto</option></select></label><label class="grow">Качество<select id="qis-quality"><option>auto</option><option>low</option><option>medium</option><option>high</option></select></label></div>
      <p class="qis-hint">Генерация: POST /images/generations. Если добавлены референсы, используется /images/edits с multipart/form-data.</p>
    </section>
    <section class="qis-tab" data-pane="director">
      <h3>Режиссёр</h3><label class="qis-check"><input id="qis-director-enabled" type="checkbox"> Использовать текстовую модель для сборки сцены</label>
      <label>Endpoint<input id="qis-director-endpoint" value="${esc(settings.director.endpoint)}"></label><label>API key<input id="qis-director-key" type="password" value="${esc(settings.director.key)}" autocomplete="off"></label>
      <div class="qis-inline"><label class="grow">Модель<input id="qis-director-model" list="qis-director-model-list" value="${esc(settings.director.model)}"></label><button id="qis-director-refresh" class="qis-refresh">🔃</button><datalist id="qis-director-model-list"></datalist></div>
      <label>Сколько последних постов брать<input id="qis-posts" type="number" min="1" max="12" value="${settings.posts}"></label>
      <label class="qis-check"><input id="qis-describe-reference" type="checkbox"> Режим «Описать референс»</label>
      <p class="qis-hint">Режиссёр получает последние сообщения, стиль, гардероб и описания референсов. Он возвращает один цельный промпт для художника.</p>
    </section>
    <section class="qis-tab" data-pane="library">
      <h3>Библиотека стилей</h3><div class="qis-inline"><select id="qis-style-select" class="grow"><option value="">Без сохранённого стиля</option>${styleOptions()}</select><button id="qis-style-load">Загрузить</button></div>
      <label>Название стиля<input id="qis-style-name" placeholder="Например, 90s hand-drawn animation"></label><label>Описание стиля<textarea id="qis-style-text" rows="4" placeholder="English style prompt..."></textarea></label><button id="qis-style-save" class="qis-secondary">＋ Сохранить стиль</button>
      <div class="qis-divider"></div><h3>Референсы</h3><p class="qis-muted">Лицо и детали персонажа — отдельные группы. Общие референсы можно прикрепить к сцене.</p>
      <label>Лицо<input type="file" id="qis-face-files" accept="image/*" multiple></label><div id="qis-faceRefs-list" class="qis-ref-list"></div>
      <label>Детали<input type="file" id="qis-detail-files" accept="image/*" multiple></label><div id="qis-detailRefs-list" class="qis-ref-list"></div>
      <label>Общие референсы сцены<input type="file" id="qis-refs-files" accept="image/*" multiple></label><div id="qis-refs-list" class="qis-ref-list"></div>
      <label class="qis-check"><input type="checkbox" id="qis-style-refs"> Использовать референсы как референсы стиля</label>
    </section>
    <div class="qis-work"><h3>Сцена</h3><label>Гардероб персонажей<textarea id="qis-wardrobe" rows="2" placeholder="Leon: dark jacket, ..."></textarea></label><label>Описание / уточнение сцены<textarea id="qis-description" rows="3" placeholder="Дополнительные пожелания к кадру..."></textarea></label>
      <label>Текущий стиль<textarea id="qis-style-current" rows="2" placeholder="Выбери стиль в библиотеке или впиши здесь"></textarea></label>
      <div class="qis-inline"><label class="qis-check"><input type="checkbox" id="qis-preview"> Предпросмотр промпта перед отправкой</label></div>
      <button id="qis-run" class="qis-primary"><span>🦎</span> Создать изображение</button><div class="qis-status" id="qis-status">Генерация запускается только этой кнопкой.</div>
    </div>`;
    document.body.append(panel);
    $('#qis-size').value=settings.artist.size;$('#qis-quality').value=settings.artist.quality;$('#qis-director-enabled').checked=settings.directorEnabled;$('#qis-describe-reference').checked=settings.describeReference;$('#qis-posts').value=settings.posts;$('#qis-style-refs').checked=settings.includeStyleRefs;$('#qis-wardrobe').value=settings.wardrobe;$('#qis-description').value=settings.description;$('#qis-style-current').value=settings.style;$('#qis-preview').checked=settings.promptPreview;
    ['faceRefs','detailRefs','refs'].forEach(renderRefs);
    panel.addEventListener('click',onPanelClick);panel.addEventListener('change',onPanelChange);panel.addEventListener('input',onPanelInput);
  }
  function switchTab(name){panel.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));panel.querySelectorAll('[data-pane]').forEach(p=>p.classList.toggle('active',p.dataset.pane===name));}
  function collectPanel(){
    for(const kind of ['artist','director']){settings[kind].endpoint=$(`#qis-${kind}-endpoint`).value.trim();settings[kind].key=$(`#qis-${kind}-key`).value.trim();settings[kind].model=$(`#qis-${kind}-model`).value.trim();}
    settings.artist.size=$('#qis-size').value;settings.artist.quality=$('#qis-quality').value;settings.directorEnabled=$('#qis-director-enabled').checked;settings.describeReference=$('#qis-describe-reference').checked;settings.posts=Math.max(1,Math.min(12,Number($('#qis-posts').value)||2));settings.includeStyleRefs=$('#qis-style-refs').checked;settings.wardrobe=$('#qis-wardrobe').value;settings.description=$('#qis-description').value;settings.style=$('#qis-style-current').value;settings.promptPreview=$('#qis-preview').checked;save();
  }
  function onPanelInput(e){if(e.target.matches('input,textarea,select'))collectPanel();}
  async function onPanelChange(e){
    const t=e.target;
    if(t.type==='file'){const bucket={ 'qis-face-files':'faceRefs','qis-detail-files':'detailRefs','qis-refs-files':'refs'}[t.id];if(bucket)try{await addRefs(t,bucket)}catch(err){toast(err.message,true)} }
    if(t.dataset.refDesc){const [b,i]=t.dataset.refDesc.split(':');settings[b][Number(i)].description=t.value;save();}
    collectPanel();
  }
  async function onPanelClick(e){
    const b=e.target.closest('button');if(!b)return;
    if(b.id==='qis-close'){panel.remove();panel=null;return}
    if(b.dataset.tab){switchTab(b.dataset.tab);return}
    if(b.dataset.removeRef){const [bucket,index]=b.dataset.removeRef.split(':');settings[bucket].splice(Number(index),1);save();renderRefs(bucket);return}
    if(b.id.endsWith('-refresh')){collectPanel();const kind=b.id.includes('artist')?'artist':'director';try{b.disabled=true;const models=await refreshModels(kind);$(`#qis-${kind}-model-list`).innerHTML=models.map(m=>`<option value="${esc(m)}"></option>`).join('')}catch(err){toast(err.message,true)}finally{b.disabled=false}return}
    if(b.id==='qis-style-save'){collectPanel();const name=$('#qis-style-name').value.trim(),text=$('#qis-style-text').value.trim();if(!name||!text){toast('Укажи название и описание стиля.',true);return}settings.styles.push({name,text});save();renderPanel();switchTab('library');toast('Стиль сохранён.');return}
    if(b.id==='qis-style-load'){const i=Number($('#qis-style-select').value);if(Number.isInteger(i)&&settings.styles[i]){$('#qis-style-current').value=settings.styles[i].text;settings.style=settings.styles[i].text;save()}return}
    if(b.id==='qis-run'){collectPanel();runFromPanel();return}
  }
  function latestPosts(count,endIndex=null){const chat=ctx().chat||[];const out=[];for(let i=(Number.isInteger(endIndex)?Math.min(endIndex,chat.length-1):chat.length-1);i>=0&&out.length<count;i--){const m=chat[i];if(m.is_user||m.is_system||m.is_group)continue;const text=String(m.mes||'').replace(/<[^>]*>/g,' ').trim();if(text)out.unshift({name:m.name||'Character',text});}return out;}
  function buildDirectorInput(posts){return `You are the visual director for a roleplay comic/illustration. Create ONE coherent, detailed English image-generation prompt from the supplied recent roleplay posts. Preserve canon character identities and the actual events; do not invent actions or characters. Translate visual details into clear staging, camera, lighting, composition and expressions. Use the supplied wardrobe and reference descriptions. The selected style is authoritative. Do not output analysis, JSON, or alternatives; output only the final image prompt.\n\nMODE: ${settings.describeReference?'Describe the attached reference faithfully, then adapt only where the scene details require it.':'Illustrate the events of the recent roleplay posts.'}\n\nSTYLE:\n${settings.style||'(none)'}\n\nWARDROBE:\n${settings.wardrobe||'(not specified)'}\n\nUSER SCENE NOTES:\n${settings.description||'(none)'}\n\nRECENT POSTS:\n${posts.map((p,i)=>`POST ${i+1} — ${p.name}:\n${p.text}`).join('\n\n')}`;}
  async function callDirector(posts){
    const cfg=settings.director;const refs=refsForGeneration();
    const content=[{type:'text',text:buildDirectorInput(posts)+'\n\nAttached reference images are visual sources. Respect their relevant identities, features and details; do not invent what is not visible.'+(settings.includeStyleRefs?'\nThe attached references are also authoritative visual-style references; match their rendering, palette, linework and texture.':'')}];
    for(let i=0;i<refs.length;i++)content.push({type:'text',text:`Reference ${i+1}${refs[i].description?': '+refs[i].description:''}`},{type:'image_url',image_url:{url:refs[i].data}});
    const body={model:cfg.model,messages:[{role:'system',content:'You are a professional visual director and prompt engineer. Return only a polished English image prompt.'},{role:'user',content}],temperature:Number(cfg.temperature)||0.7};
    const data=await apiJson(endpoint('/chat/completions',cfg),cfg,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const prompt=data.choices?.[0]?.message?.content;if(!prompt)throw new Error('Режиссёр вернул пустой ответ.');return typeof prompt==='string'?prompt:prompt.map(x=>x.text||'').join('\n');
  }
  function refsForGeneration(){return [...settings.faceRefs,...settings.detailRefs,...settings.refs].filter(x=>x.data);}
  async function callArtist(prompt){
    const cfg=settings.artist,refs=refsForGeneration();
    if(!cfg.key)throw new Error('Не задан API-ключ художника.');
    const params={model:cfg.model,prompt,size:cfg.size,quality:cfg.quality,n:1};
    if(!refs.length){const data=await apiJson(endpoint('/images/generations',cfg),cfg,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params)});return unpackImage(data);}
    const form=new FormData();Object.entries(params).forEach(([k,v])=>form.append(k,String(v)));
    for(let i=0;i<refs.length;i++){const data=refs[i].data;form.append('image[]',dataToBlob(data),`reference-${i+1}.png`);if(refs[i].description)form.append('prompt',`${prompt}\nReference ${i+1}: ${refs[i].description}`);}
    const data=await apiJson(endpoint('/images/edits',cfg),cfg,{method:'POST',body:form});return unpackImage(data);
  }
  function unpackImage(data){const item=data.data?.[0]||data.images?.[0];if(item?.b64_json)return `data:image/${settings.artist.output_format||'png'};base64,${item.b64_json}`;if(item?.url)return item.url;if(item?.image_url)return item.image_url;throw new Error('Сервер ответил, но не вернул изображение (ожидались data[0].b64_json или data[0].url).');}
  async function runFromPanel(){
    if(busy)return;busy=true;const status=$('#qis-status');const run=$('#qis-run');run.disabled=true;
    try{
      let prompt='';if(settings.directorEnabled){status.textContent='Режиссёр собирает сцену…';prompt=await callDirector(latestPosts(settings.posts,settings.targetMessageIndex));}else{prompt=[settings.description,settings.wardrobe].filter(Boolean).join('\n');if(!prompt)throw new Error('Включи режиссёра или добавь описание сцены.');}
      if(settings.style)prompt+=`\n\nVisual style: ${settings.style}`;
      if(settings.wardrobe&&!settings.directorEnabled)prompt+=`\nWardrobe: ${settings.wardrobe}`;
      settings.lastPrompt=prompt;save();
      if(settings.promptPreview){const accepted=await promptModal(prompt);if(!accepted)return;prompt=$('#qis-prompt-edit')?.value||prompt;}
      status.textContent='Художник создаёт изображение…';const image=await callArtist(prompt);status.textContent='Изображение готово.';showResult(image,prompt);toast('Генерация завершена.');
    }catch(err){status.textContent='Ошибка: '+err.message;toast(err.message,true)}finally{busy=false;run.disabled=false;}
  }
  function promptModal(prompt){return new Promise(resolve=>{modal?.remove();modal=document.createElement('div');modal.className='qis-modal-backdrop';modal.innerHTML=`<div class="qis-modal"><div class="qis-head"><b>Предпросмотр промпта</b><button id="qis-modal-close">×</button></div><textarea id="qis-prompt-edit" rows="14">${esc(prompt)}</textarea><div class="qis-modal-actions"><button id="qis-cancel">Отмена</button><button id="qis-confirm" class="qis-primary">🦎 Отправить художнику</button></div></div>`;document.body.append(modal);modal.addEventListener('click',e=>{if(e.target.id==='qis-confirm'){resolve(true);modal.remove();modal=null}else if(['qis-cancel','qis-modal-close'].includes(e.target.id)||e.target===modal){resolve(false);modal.remove();modal=null}});});}
  function showResult(src,prompt){modal?.remove();modal=document.createElement('div');modal.className='qis-modal-backdrop';modal.innerHTML=`<div class="qis-result"><div class="qis-head"><b>Готовое изображение</b><button id="qis-result-close">×</button></div><img src="${src}"/><div class="qis-modal-actions"><button id="qis-copy-prompt">Копировать промпт</button><button id="qis-insert-image" class="qis-primary">Вставить в последний ответ бота</button></div></div>`;document.body.append(modal);modal.addEventListener('click',async e=>{if(e.target.id==='qis-result-close'||e.target===modal){modal.remove();modal=null}else if(e.target.id==='qis-copy-prompt'){await navigator.clipboard?.writeText(prompt);toast('Промпт скопирован.')}else if(e.target.id==='qis-insert-image'){await insertIntoLastBotMessage(src);modal.remove();modal=null;}});}
  async function insertIntoLastBotMessage(src){
    const c=ctx(),chat=c.chat||[];let index=-1;for(let i=chat.length-1;i>=0;i--)if(!chat[i].is_user&&!chat[i].is_system){index=i;break;}if(index<0){toast('Не найден ответ бота для вставки.',true);return;}
    const html=`<div class="qis-generated-image"><img src="${src}" alt="Generated image" /></div>`;chat[index].mes=(chat[index].mes||'')+'\n'+html;
    if(typeof c.saveChat==='function')await c.saveChat();
    const mes=document.querySelectorAll('.mes')[index];const target=mes?.querySelector('.mes_text');if(target){const wrap=document.createElement('div');wrap.className='qis-generated-image';const img=document.createElement('img');img.src=src;img.alt='Generated image';wrap.append(img);target.append(wrap);}toast('Изображение добавлено к последнему ответу бота.');
  }
  function addMessageButtons(){
    // Explicit button only. No message-generation interception or automatic image creation.
    document.querySelectorAll('.mes:not([data-qis-button])').forEach(m=>{
      if(m.classList.contains('user_mes'))return;const text=m.querySelector('.mes_text');if(!text)return;
      m.dataset.qisButton='1';const btn=document.createElement('button');btn.className='qis-message-button';btn.type='button';btn.innerHTML='<span>🦎</span> Нарисовать эту сцену';btn.title='Создать изображение по кнопке';btn.addEventListener('click',()=>{openPanel();const idx=[...document.querySelectorAll('.mes')].indexOf(m);settings.targetMessageIndex=idx;settings.posts=Math.max(1,Math.min(12,settings.posts));settings.description=settings.description||'';save();});
      const block=m.querySelector('.mes_buttons')||m.querySelector('.mes_block')||m;text.append(btn); 
    });
  }
  function openPanel(){if(!panel||!document.body.contains(panel))renderPanel();else panel.classList.add('open');}
  function installEvents(){
    const c=ctx(),ev=c.eventSource,types=c.event_types||{};if(!ev?.on)return;
    for(const name of ['CHARACTER_MESSAGE_RENDERED','CHAT_CHANGED','MESSAGE_UPDATED','MESSAGE_RECEIVED'])if(types[name])ev.on(types[name],()=>setTimeout(addMessageButtons,80));
    setTimeout(addMessageButtons,800);
  }
  function installLauncher(){const host=document.querySelector('#extensions_settings');if(!host)return;const b=document.createElement('button');b.className='qis-launcher';b.innerHTML='🦎 Quite Image Studio';b.addEventListener('click',openPanel);host.append(b);}
  function init(){load();installLauncher();installEvents();console.info('[Quite Image Studio] loaded — manual button-only mode');}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
