import { createDatabase } from './src/database/indexeddb.js';
import { resetViewportZoom } from './src/core/viewport.js';
import { parseImportFile, serializeNote } from './src/features/import-export/serialization.js';
import { selectVisibleNotes } from './src/features/notes/collection.js';
import { createAttachmentRecord } from './src/features/attachments/attachments.js';
import { restoreTrashedNote } from './src/features/trash/trash.js';
import { createEditorHistory } from './src/features/editor/history.js';
import { createDialogController } from './src/ui/dialogs.js';

(() => {
  'use strict';
  let saveQueue = Promise.resolve();
  let listFilter = 'active';
  let currentId = null;
  let saveTimer = null;
  let sortNewest = true;
  let toastTimer;
  let deleteMode = false;
  const selectedIds = new Set();
  let selectionAction = 'delete';
  const selectedAttachmentIds = new Set();
  let attachmentSelectMode = false;
  const $ = id => document.getElementById(id);
  const dialogs = createDialogController({ $ });
  const { askConfirm, askText, askLongText, showFeature: feature } = dialogs;
  const listView = $('listView');
  const editorView = $('editorView');
  const notesList = $('notesList');
  const emptyState = $('emptyState');
  const titleInput = $('titleInput');
  const bodyInput = $('bodyInput');
  const saveStatus = $('saveStatus');
  const editorHistory = createEditorHistory(100);
  let databaseReady = false;
  let databaseReadyPromise = null;
  const database = createDatabase({onQuotaExceeded:()=>showToast('Penyimpanan hampir penuh. Hapus lampiran yang tidak diperlukan.')});
  const {allNotes,getNote,putNote,deleteNote,putNotesBatch} = database;
  const formatBytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB';
  const showToast=msg=>{const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,2200)};
  const dateText=ts=>new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short'}).format(new Date(ts));
  const escapeHtml=s=>String(s).replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));
  function showList(){document.body.classList.remove('focus-mode');$('exitFocusButton').hidden=true;resetViewportZoom();editorView.hidden=true;listView.hidden=false;currentId=null;history.replaceState({notepadHome:true},'',location.pathname+location.search);renderList()}
  async function renderList(){try{const trash=listFilter==='trash';let notes=selectVisibleNotes(await allNotes(),{trash,query:$('searchInput').value,sortNewest});notesList.replaceChildren();emptyState.hidden=!!notes.length;$('trashDescription').hidden=!trash;$('addButton').hidden=deleteMode||trash;emptyState.querySelector('strong').textContent=trash?'Keranjang Sampah':'Belum ada catatan';emptyState.lastChild.textContent=trash?'Tidak ada catatan yang dihapus.':'Tekan tombol + untuk mulai menulis.';notes.forEach(n=>{const b=document.createElement('article');b.className='note-card';b.tabIndex=0;b.setAttribute('role','button');const icon=document.createElement('span');icon.className='note-icon'+(deleteMode?' select-indicator':'');icon.setAttribute('aria-hidden','true');icon.innerHTML=deleteMode?'<span class="select-dot"></span>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.75h7l4 4v12.5H7z"/><path d="M14 3.75v4h4M10 12h5M10 15.5h5"/></svg>';if(deleteMode&&selectedIds.has(n.id)){icon.classList.add('selected');icon.querySelector('.select-dot').textContent='✓';b.classList.add('is-selected')}const content=document.createElement('span');content.className='note-content';const heading=document.createElement('span');heading.className='note-heading';const title=document.createElement('span');title.className='note-title';title.textContent=n.title.trim()||'Tanpa judul';const badges=document.createElement('span');badges.className='note-badges';if(n.pinned){const pin=document.createElement('span');pin.className='note-pin-mark';pin.title='Disematkan';pin.setAttribute('aria-label','Disematkan');pin.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 8 0-1 6 3 3v2H6v-2l3-3-1-6Z"/><path d="M12 14v7"/></svg>';badges.append(pin)}const date=document.createElement('span');date.className='note-date';date.textContent=dateText(n.updatedAt);heading.append(title,badges,date);const divider=document.createElement('span');divider.className='note-divider';const preview=document.createElement('span');preview.className='note-preview';preview.textContent=(n.body||'').replace(/\s+/g,' ').trim()||'Catatan kosong';content.append(heading,divider,preview);b.append(icon,content);if(trash){const actions=document.createElement('div');actions.className='trash-actions';const restore=document.createElement('button');restore.textContent='Pulihkan';restore.addEventListener('click',async e=>{e.stopPropagation();await putNote(restoreTrashedNote(n));renderList();showToast('Catatan dipulihkan')});const del=document.createElement('button');del.className='permanent';del.textContent='Hapus Permanen';del.addEventListener('click',async e=>{e.stopPropagation();if(!await askConfirm('Hapus catatan ini secara permanen? Tindakan ini tidak dapat dibatalkan.'))return;await deleteNote(n.id);renderList();showToast('Catatan dihapus permanen')});actions.append(restore,del);content.append(actions)}let timer=null,held=false,x=0,y=0;b.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;held=false;x=e.clientX;y=e.clientY;timer=setTimeout(()=>{held=true;if(!deleteMode){history.pushState({notepadLayer:'selection'},'',location.pathname+location.search);deleteMode=true;selectionAction='delete';selectedIds.clear()}selectedIds.add(n.id);renderDeleteBar();renderList();showToast('Catatan dipilih')},1000)});const cancel=()=>{clearTimeout(timer);timer=null};b.addEventListener('pointerup',cancel);b.addEventListener('pointerleave',cancel);b.addEventListener('pointercancel',cancel);b.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-x)>10||Math.abs(e.clientY-y)>10)cancel()});b.addEventListener('click',()=>{if(held){held=false;return}if(deleteMode){selectedIds.has(n.id)?selectedIds.delete(n.id):selectedIds.add(n.id);renderDeleteBar();renderList()}else if(!trash)openEditor(n.id)});notesList.append(b)})}catch(e){showToast('Gagal membaca catatan.')}}
  async function createNote(){try{if(databaseReadyPromise)await databaseReadyPromise;if(!databaseReady)throw new Error('database not ready');const now=Date.now();const id=crypto.randomUUID?crypto.randomUUID():'note-'+now+'-'+Math.random().toString(36).slice(2);const n={id,title:'',body:'',createdAt:now,updatedAt:now};await putNote(n);await openEditor(n.id,true)}catch(e){console.error('Create note failed',e);showToast('Catatan baru gagal dibuat. Penyimpanan belum siap atau penuh.')}}
  async function openEditor(id,isNew=false){deletingIds.delete(id);const n=await getNote(id);if(!n)return showList();resetViewportZoom();currentId=id;$('deleteButton').hidden=!!n.trashed;history.pushState({notepadEditor:true,noteId:id},'','#note='+encodeURIComponent(id));listView.hidden=true;editorView.hidden=false;titleInput.value=n.title||'';bodyInput.value=n.body||'';updateLiveStats();editorHistory.reset(titleInput.value,bodyInput.value);selectedAttachmentIds.clear();attachmentSelectMode=false;renderAttachments(n.attachments||[]);saveStatus.textContent='';resizeBody();syncEditorHeader();/* Editor dibuka tanpa memfokuskan input agar keyboard tidak muncul otomatis. */}
  function resizeBody(){bodyInput.style.height='';}
  function updateLiveStats(){const value=bodyInput.value;const words=value.trim()?value.trim().split(/\s+/).length:0;const paragraphs=value.trim()?value.split(/\n+/).filter(x=>x.trim()).length:0;$('liveStats').textContent=words+' kata · '+value.length+' karakter · '+paragraphs+' paragraf';}
  function renderDeleteBar(){const bar=$('deleteBar');bar.hidden=!deleteMode;$('selectedCount').textContent=selectedIds.size+' dipilih';$('confirmDelete').textContent=selectionAction==='download'?'Unduh':'Hapus';$('confirmDelete').classList.toggle('danger',selectionAction==='delete');}
  function captureUndo(){editorHistory.capture(titleInput.value,bodyInput.value)}
  function applySnapshot(snapshot){const pair=JSON.parse(snapshot);titleInput.value=pair[0];bodyInput.value=pair[1];editorHistory.setCurrentSnapshot(snapshot);updateLiveStats();scheduleSave()}
  function undo(){const snapshot=editorHistory.undo(titleInput.value,bodyInput.value);if(!snapshot){showToast('Tidak ada perubahan untuk diurungkan');return}applySnapshot(snapshot)}
  function redo(){const snapshot=editorHistory.redo(titleInput.value,bodyInput.value);if(!snapshot){showToast('Tidak ada perubahan untuk diulangi');return}applySnapshot(snapshot)}
  async function downloadNotes(ids){
    const choice=((await askText('Unduh Catatan','Pilih format: TXT, MD, HTML, atau JSON','TXT'))||'').trim().toLowerCase();
    if(!['txt','md','html','json'].includes(choice)){if(choice)showToast('Format tidak tersedia');return false}
    for(const id of ids){
      const note=await getNote(id);if(!note)continue;
      const exported=await serializeNote(note,choice);
      const anchor=document.createElement('a'),url=URL.createObjectURL(new Blob([exported.data],{type:exported.mime}));
      anchor.href=url;anchor.download=(note.title||'catatan').replace(/[\\/:*?"<>|]/g,'_')+'.'+exported.extension;
      anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    showToast(ids.length+' catatan diunduh');return true;
  }
  async function downloadOneNote(){if(!currentId)return;await ensureSaved();const ok=await downloadNotes([currentId]);if(ok)$('editorMenu').hidden=true}
  async function recordAudio(){
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){showToast('Perekaman audio tidak didukung browser ini');return}
    let stream;
    try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){showToast(e.name==='NotAllowedError'?'Izin mikrofon ditolak':'Mikrofon tidak tersedia');return}
    const chunks=[];let canceled=false;let recorder;
    try{recorder=new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(track=>track.stop());showToast('Format rekaman tidak didukung');return}
    feature('Rekam Audio','<p id="recordState">Siap merekam. Tekan Mulai untuk mulai merekam suara.</p><p id="recordTime">00:00</p><div class="history-list"><button class="history-item" id="recordStart">Mulai Rekam</button><button class="history-item" id="recordStop" disabled>Selesai Rekam</button><button class="history-item" id="recordCancel">Batal</button></div>');
    const root=$('featureBody'),start=root.querySelector('#recordStart'),stop=root.querySelector('#recordStop'),cancel=root.querySelector('#recordCancel'),state=root.querySelector('#recordState'),time=root.querySelector('#recordTime');
    let startedAt=0,timer=null;
    const closeRecorder=()=>{canceled=true;if(recorder.state!=='inactive')recorder.stop();else stream.getTracks().forEach(track=>track.stop())};$('featureClose').addEventListener('click',closeRecorder,{once:true});
    recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
    recorder.onerror=()=>{clearInterval(timer);stream.getTracks().forEach(track=>track.stop());$('featureDialog').hidden=true;showToast('Terjadi kesalahan saat merekam')};
    recorder.onstop=async()=>{clearInterval(timer);$('featureClose').removeEventListener('click',closeRecorder);stream.getTracks().forEach(track=>track.stop());$('featureDialog').hidden=true;if(canceled){showToast('Rekaman dibatalkan');return}const type=recorder.mimeType||'audio/webm';const ext=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';const file=new File(chunks,'Rekaman-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext,{type});await addMediaFiles([file]);};
    start.onclick=()=>{if(recorder.state!=='inactive')return;recorder.start(250);startedAt=Date.now();state.textContent='Sedang merekam…';start.disabled=true;stop.disabled=false;timer=setInterval(()=>{const seconds=Math.floor((Date.now()-startedAt)/1000);time.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')},500)};
    stop.onclick=()=>{if(recorder.state!=='recording')return;recorder.stop()};
    cancel.onclick=()=>{canceled=true;if(recorder.state!=='inactive')recorder.stop();else{stream.getTracks().forEach(track=>track.stop());$('featureDialog').hidden=true}};
  }
  async function addMediaFiles(files){if(!currentId||!files.length)return;try{const n=await getNote(currentId);if(!n)return;const attachments=n.attachments||[];for(const file of files){attachments.push(createAttachmentRecord(file))}await putNote({...n,attachments,updatedAt:Date.now()});renderAttachments(attachments);showToast(files.length+' media ditambahkan')}catch(e){showToast(e.name==='QuotaExceededError'?'Penyimpanan penuh. Hapus lampiran atau buat cadangan.':'Media gagal disimpan')}}
  const attachmentUrls=new Set();
  function renderAttachments(items){
    const root=$('attachments');
    for(const url of attachmentUrls)URL.revokeObjectURL(url);
    attachmentUrls.clear();root.replaceChildren();selectedAttachmentIds.forEach(id=>{if(!items.some(item=>item.id===id))selectedAttachmentIds.delete(id)});
    if(items.length){const toolbar=document.createElement('div');toolbar.className='attachment-row';const toggle=document.createElement('button');toggle.type='button';toggle.textContent=attachmentSelectMode?'Batal pilih':'Pilih banyak';toggle.addEventListener('click',()=>{attachmentSelectMode=!attachmentSelectMode;if(!attachmentSelectMode)selectedAttachmentIds.clear();renderAttachments(items)});toolbar.append(toggle);if(attachmentSelectMode){const count=document.createElement('span');count.textContent=selectedAttachmentIds.size+' dipilih';toolbar.append(count);const removeSelected=document.createElement('button');removeSelected.type='button';removeSelected.textContent='Hapus terpilih';removeSelected.style.color='#ff7777';removeSelected.disabled=!selectedAttachmentIds.size;removeSelected.addEventListener('click',async()=>{const n=await getNote(currentId);const next=(n?.attachments||[]).filter(item=>!selectedAttachmentIds.has(item.id));selectedAttachmentIds.clear();attachmentSelectMode=false;const latest=await getNote(currentId);if(latest){await putNote({...latest,attachments:next,updatedAt:Date.now()});renderAttachments(next)}});toolbar.append(removeSelected)}root.append(toolbar)}
    items.forEach((item,index)=>{
      const card=document.createElement('div');card.className='attachment';
      if(attachmentSelectMode){const select=document.createElement('label');select.style.cssText='display:flex;align-items:center;gap:8px;margin-bottom:8px;color:#ccc;font-size:12px';const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=selectedAttachmentIds.has(item.id);checkbox.addEventListener('change',()=>{checkbox.checked?selectedAttachmentIds.add(item.id):selectedAttachmentIds.delete(item.id);renderAttachments(items)});select.append(checkbox,document.createTextNode('Pilih lampiran'));card.append(select)}
      const row=document.createElement('div');row.className='attachment-row';
      const name=document.createElement('span');name.textContent=(item.name||'Media')+' · '+formatBytes(item.blob?.size||0)+' · '+(item.type||'tipe tidak diketahui');
      row.append(name);
      const controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap';
      const makeButton=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);controls.append(b);return b};
      const updateAttachment=async(next)=>{const n=await getNote(currentId);if(!n)return;await putNote({...n,attachments:next,updatedAt:Date.now()});renderAttachments(next)};
      makeButton('↑',async()=>{if(index===0)return;const n=await getNote(currentId);const next=n.attachments||[];[next[index-1],next[index]]=[next[index],next[index-1]];await updateAttachment(next)});
      makeButton('↓',async()=>{const n=await getNote(currentId);const next=n?.attachments||[];if(index>=next.length-1)return;[next[index+1],next[index]]=[next[index],next[index+1]];await updateAttachment(next)});
      makeButton('Ganti',()=>{const picker=document.createElement('input');picker.type='file';picker.style.display='none';document.body.append(picker);picker.addEventListener('cancel',()=>picker.remove(),{once:true});picker.onchange=async()=>{try{const file=picker.files?.[0];if(!file)return;const n=await getNote(currentId);if(!n)return;const next=(n.attachments||[]).map(x=>x.id===item.id?{...x,name:file.name,type:file.type||'application/octet-stream',blob:file,addedAt:Date.now()}:x);await updateAttachment(next)}finally{picker.remove()}};picker.click()});
      const remove=document.createElement('button');remove.type='button';remove.textContent='Hapus';remove.style.color='#ff7777';remove.addEventListener('click',async()=>{const n=await getNote(currentId);await updateAttachment((n?.attachments||[]).filter(x=>x.id!==item.id))});
      const url=item.blob instanceof Blob?URL.createObjectURL(item.blob):null;if(url)attachmentUrls.add(url);
      if(url){const download=document.createElement('a');download.href=url;download.download=item.name||'lampiran';download.textContent='Unduh';download.style.cssText='color:#b9cfff;font-size:12px;text-decoration:none';controls.append(download)}
      controls.append(remove);row.append(controls);card.append(row);
      if(!url){const note=document.createElement('p');note.textContent='Data lampiran tidak tersedia. Impor ulang dari cadangan.';card.append(note);root.append(card);return}
      const type=item.type||'';
      if(type.startsWith('image/')){const img=document.createElement('img');img.loading='lazy';img.src=url;img.alt=item.name||'Gambar lampiran';img.addEventListener('click',()=>{const w=window.open('','_blank');if(w){w.document.write('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#000;display:grid;place-items:center;height:100vh}img{max-width:100%;max-height:100%;object-fit:contain}</style><img src="'+url+'">')}});card.append(img)}
      else if(type.startsWith('audio/')){const audio=document.createElement('audio');audio.controls=true;audio.src=url;audio.preload='metadata';const speed=document.createElement('select');speed.setAttribute('aria-label','Kecepatan audio');speed.innerHTML='<option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option>';speed.addEventListener('change',()=>audio.playbackRate=Number(speed.value));card.append(audio,speed)}
      else if(type.startsWith('video/')){const video=document.createElement('video');video.controls=true;video.src=url;video.playsInline=true;video.preload='metadata';const speed=document.createElement('select');speed.setAttribute('aria-label','Kecepatan video');speed.innerHTML='<option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option>';speed.addEventListener('change',()=>video.playbackRate=Number(speed.value));card.append(video,speed)}
      else if(type==='application/pdf'||(item.name||'').toLowerCase().endsWith('.pdf')){const frame=document.createElement('iframe');frame.src=url;frame.title=item.name||'Dokumen PDF';card.append(frame)}
      else{const link=document.createElement('a');link.className='attachment-file';link.href=url;const unsafeDocument=/^(text\/html|application\/xhtml\+xml|image\/svg\+xml)$/i.test(type)||/\.(html?|svg)$/i.test(item.name||'');if(unsafeDocument){link.download=item.name||'dokumen';link.textContent='📎 Unduh '+(item.name||'dokumen')}else{link.target='_blank';link.rel='noopener';link.textContent='📎 Buka '+(item.name||'lampiran')}card.append(link)}
      root.append(card);
    });
  }
  function scheduleSave(){if(!currentId)return;saveStatus.textContent='Menyimpan…';clearTimeout(saveTimer);saveTimer=setTimeout(saveCurrent,250)}
  function saveCurrent(){if(!currentId)return Promise.resolve();const id=currentId;if(deletingIds.has(id))return Promise.resolve();const title=titleInput.value,body=bodyInput.value;const task=saveQueue.catch(()=>{}).then(async()=>{if(deletingIds.has(id))return;const old=await getNote(id);if(!old||deletingIds.has(id))return;const changed=old.title!==title||old.body!==body;if(changed){const history=old.history||[];if(history.length===0||history[history.length-1].body!==old.body||history[history.length-1].title!==old.title)history.push({title:old.title,body:old.body,at:Date.now()});while(history.length>30)history.shift();if(!deletingIds.has(id))await putNote({...old,title,body,history,updatedAt:Date.now()})}if(currentId===id)saveStatus.textContent='Tersimpan';}).catch(e=>{if(currentId===id)saveStatus.textContent='Gagal menyimpan';showToast('Catatan gagal disimpan.')});saveQueue=task;return task}
  async function ensureSaved(){clearTimeout(saveTimer);await saveCurrent()}
  const deletingIds=new Set(); async function removeCurrent(){if(!currentId)return;if(!await askConfirm('Pindahkan catatan ini ke Tempat Sampah?'))return;clearTimeout(saveTimer);deletingIds.add(currentId);const id=currentId;deletingIds.add(id);await saveQueue.catch(()=>{});const n=await getNote(id);if(!n){deletingIds.delete(id);return showList()}await putNote({...n,trashed:true,trashedAt:Date.now(),updatedAt:Date.now()});showToast('Dipindahkan ke Tempat Sampah');showList()}
  $('addButton').addEventListener('click',createNote);$('backButton')?.addEventListener('click',()=>{ensureSaved().then(showList)});window.addEventListener('popstate',async()=>{if(!editorView.hidden){await ensureSaved();showList();return}if(deleteMode){deleteMode=false;selectedIds.clear();selectionAction='delete';$('deleteAllAction').textContent='Hapus';renderDeleteBar();renderList();return}if(listFilter==='trash'){resetViewportZoom();listFilter='active';$('searchInput').value='';renderList();history.replaceState({notepadHome:true},'',location.pathname+location.search);return}});window.notepadHandleBack=()=>{if(!$('confirmDialog').hidden){$('dialogCancel').click();return true}if(!$('featureDialog').hidden){$('featureDialog').hidden=true;return true}if(!$('menu').hidden){$('menu').hidden=true;return true}if(!$('editorMenu').hidden){$('editorMenu').hidden=true;return true}if(!editorView.hidden){ensureSaved().then(showList);return true}if(deleteMode){deleteMode=false;selectedIds.clear();selectionAction='delete';$('deleteAllAction').textContent='Hapus';renderDeleteBar();renderList();if(history.state?.notepadLayer==='selection')history.replaceState({notepadHome:true},'',location.pathname+location.search);return true}if(listFilter==='trash'){resetViewportZoom();listFilter='active';$('searchInput').value='';renderList();history.replaceState({notepadHome:true},'',location.pathname+location.search);return true}return false};document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&!editorView.hidden)ensureSaved()});window.addEventListener('pagehide',()=>{if(!editorView.hidden)ensureSaved()});
  $('deleteButton').addEventListener('click',()=>{$('editorMenu').hidden=true;removeCurrent()});
$('featureClose').addEventListener('click',()=>$('featureDialog').hidden=true);
  async function updateCurrent(patch){const n=await getNote(currentId);if(!n)return;await putNote({...n,...patch,updatedAt:Date.now()});}
  $('duplicateAction').addEventListener('click',async()=>{await ensureSaved();const n=await getNote(currentId);if(!n)return;const copy={...n,id:crypto.randomUUID(),title:(n.title||'Tanpa judul')+' (Salinan)',createdAt:Date.now(),updatedAt:Date.now(),attachments:(n.attachments||[]).map(a=>({...a,id:crypto.randomUUID()})),history:[]};await putNote(copy);$('editorMenu').hidden=true;showToast('Catatan diduplikasi');await openEditor(copy.id)});
  
  
  $('archiveAction').addEventListener('click',async()=>{await ensureSaved();await updateCurrent({archived:true});$('editorMenu').hidden=true;showToast('Catatan diarsipkan');showList()});$('restoreAction').addEventListener('click',async()=>{await updateCurrent({archived:false,trashed:false,trashedAt:null});$('editorMenu').hidden=true;listFilter='active';showToast('Catatan dipulihkan');showList()});$('permanentDeleteAction').addEventListener('click',async()=>{if(!await askConfirm('Hapus catatan ini secara permanen?'))return;const id=currentId;deletingIds.add(id);await saveQueue.catch(()=>{});await deleteNote(id);$('editorMenu').hidden=true;showToast('Catatan dihapus permanen');showList()});
  $('historyAction').addEventListener('click',async()=>{const n=await getNote(currentId);const h=n.history||[];feature('Riwayat Catatan',h.length?'<div class="history-list">'+h.slice().reverse().map((v,i)=>'<button class="history-item" data-revision="'+(h.length-1-i)+'"><b>'+new Date(v.at).toLocaleString('id-ID')+'</b><br>'+escapeHtml((v.title||'Tanpa judul')+' — '+(v.body||'').slice(0,100))+'</button>').join('')+'</div>':'<p>Belum ada versi sebelumnya.</p>');$('featureBody').querySelectorAll('[data-revision]').forEach(btn=>btn.addEventListener('click',async()=>{const v=h[Number(btn.dataset.revision)];if(!await askConfirm('Pulihkan versi ini? Isi saat ini akan digantikan.'))return;titleInput.value=v.title;bodyInput.value=v.body;editorHistory.reset(v.title,v.body);updateLiveStats();await saveCurrent();$('featureDialog').hidden=true;showToast('Versi dipulihkan')}));$('editorMenu').hidden=true});
  $('settingsAction').addEventListener('click',()=>{feature('Tampilan Teks','<p>Ukuran tulisan</p><input id="fontSizeSetting" type="range" min="12" max="32" value="'+parseInt(getComputedStyle(bodyInput).fontSize)+'"><p>Jarak antarbaris</p><input id="lineSetting" type="range" min="12" max="24" value="'+Math.round(parseFloat(getComputedStyle(bodyInput).lineHeight)/parseFloat(getComputedStyle(bodyInput).fontSize)*10)+'">');$('featureBody').querySelector('#fontSizeSetting').addEventListener('input',e=>{bodyInput.style.fontSize=e.target.value+'px';localStorage.setItem('notepad-font-size',e.target.value)});$('featureBody').querySelector('#lineSetting').addEventListener('input',e=>{bodyInput.style.lineHeight=(e.target.value/10);localStorage.setItem('notepad-line-height',e.target.value)});$('editorMenu').hidden=true});
  $('focusAction').addEventListener('click',()=>{document.body.classList.add('focus-mode');$('exitFocusButton').hidden=false;$('editorMenu').hidden=true});$('exitFocusButton').addEventListener('click',()=>{document.body.classList.remove('focus-mode');$('exitFocusButton').hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('focus-mode')){$('exitFocusButton').click()}});  $('voiceAction').addEventListener('click',()=>{const API=window.SpeechRecognition||window.webkitSpeechRecognition;if(!API){showToast('Dikte suara tidak didukung browser ini');return}const recognition=new API();recognition.lang='id-ID';recognition.interimResults=false;recognition.maxAlternatives=1;recognition.onresult=e=>{const text=e.results[0][0].transcript;const start=bodyInput.selectionStart,end=bodyInput.selectionEnd;bodyInput.setRangeText((start?' ':'')+text,start,end,'end');scheduleSave()};recognition.onerror=()=>showToast('Pengenalan suara gagal atau izin mikrofon ditolak');recognition.start();$('editorMenu').hidden=true;showToast('Silakan mulai berbicara')});$('downloadCurrentButton').addEventListener('click',downloadOneNote);$('attachMediaButton').addEventListener('click',()=>{$('editorMenu').hidden=true;$('mediaFile').click()});['mediaFile','imageFile','cameraFile','audioFile','videoFile','documentFile'].forEach(id=>$(id).addEventListener('change',e=>{addMediaFiles([...e.target.files]);e.target.value=''}));$('editorMenuButton').addEventListener('click',()=>{const m=$('editorMenu');m.hidden=!m.hidden;$('editorMenuButton').setAttribute('aria-expanded',String(!m.hidden))});
  $('homeSearchButton').addEventListener('click',()=>{const input=$('searchInput');$('menu').hidden=true;input.hidden=false;input.focus();input.scrollIntoView({block:'nearest',behavior:'smooth'})});
  async function syncEditorHeader(){if(!currentId)return;const n=await getNote(currentId);if(n)$('editorPinButton').setAttribute('aria-pressed',String(!!n.pinned))}
  $('editorPinButton').addEventListener('click',async()=>{if(!currentId)return;const n=await getNote(currentId);await updateCurrent({pinned:!n.pinned});await syncEditorHeader();showToast(n.pinned?'Sematan dilepas':'Catatan disematkan')});
  $('editorAttachButton').addEventListener('click',()=>$('attachMediaButton').click());
  document.addEventListener('click',e=>{if(!$('menu').hidden&&!$('menu').contains(e.target)&&!$('menuButton').contains(e.target)){$('menu').hidden=true;$('menuButton').setAttribute('aria-expanded','false')}if(!$('editorMenu').hidden&&!$('editorMenu').contains(e.target)&&!$('editorMenuButton').contains(e.target)){$('editorMenu').hidden=true;$('editorMenuButton').setAttribute('aria-expanded','false')}});
  $('featureDialog').addEventListener('click',e=>{if(e.target===$('featureDialog')&&$('featureTitle').textContent==='Tambah Media')$('featureDialog').hidden=true});
  
  titleInput.addEventListener('input',()=>{captureUndo();scheduleSave()});bodyInput.addEventListener('input',()=>{captureUndo();resizeBody();updateLiveStats();scheduleSave()});$('undoAction').addEventListener('click',()=>{undo();$('editorMenu').hidden=true});$('redoAction').addEventListener('click',()=>{redo();$('editorMenu').hidden=true});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!editorView.hidden){if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if(e.key.toLowerCase()==='y'){e.preventDefault();redo()}}});
  $('menuButton').addEventListener('click',()=>{const m=$('menu');m.hidden=!m.hidden;$('menuButton').setAttribute('aria-expanded',String(!m.hidden))});
  $('searchAction').addEventListener('click',()=>{$('menu').hidden=true;$('searchInput').hidden=false;$('searchInput').focus()});
  $('searchInput').addEventListener('input',renderList);
  $('homeBrandButton').addEventListener('click',()=>{resetViewportZoom();history.replaceState({notepadHome:true},'',location.pathname+location.search);listFilter='active';deleteMode=false;selectionAction='delete';selectedIds.clear();$('deleteBar').hidden=true;renderList()});
  function beginSelectionAction(action){if(listFilter==='trash'){showToast('Aksi ini hanya tersedia untuk catatan di beranda');return}history.pushState({notepadLayer:'selection'},'',location.pathname+location.search);selectionAction=action;deleteMode=true;selectedIds.clear();$('menu').hidden=true;$('deleteAllAction').textContent='Batal';renderDeleteBar();renderList();showToast(action==='download'?'Pilih catatan yang akan diunduh':'Pilih catatan yang akan dihapus')}
  $('homeDownloadAction').addEventListener('click',()=>beginSelectionAction('download'));
  $('sortAction').addEventListener('click',()=>{sortNewest=!sortNewest;$('sortAction').textContent='Urutkan: '+(sortNewest?'Terbaru':'Terlama');$('menu').hidden=true;renderList()});
  $('importAction').addEventListener('click',()=>{$('menu').hidden=true;$('importFile').click()});
  $('importFile').addEventListener('change',async e=>{
    const files=[...(e.target.files||[])];if(!files.length)return;
    try{
      const imported=[];
      for(const file of files){
        if(file.size>120*1024*1024)throw new Error('file too large');
        const ext=(file.name.split('.').pop()||'').toLowerCase();
        const now=Date.now();
        if(['pdf','doc','docx'].includes(ext)){
          imported.push({id:crypto.randomUUID(),title:file.name,body:'',createdAt:now,updatedAt:now,attachments:[createAttachmentRecord(file,()=>crypto.randomUUID(),now)]});
          continue;
        }
        imported.push(...await parseImportFile(file,{makeId:()=>crypto.randomUUID(),now}));
      }
      if(!imported.length)throw new Error('no notes found');
      await putNotesBatch(imported);
      showToast(imported.length+' catatan berhasil diimpor');
      listFilter='active';deleteMode=false;selectedIds.clear();$('deleteBar').hidden=true;
      renderList();
    }catch(err){console.error('Import failed',err);showToast('Impor gagal: format file tidak didukung atau isinya tidak valid')}
    finally{e.target.value=''}
  });
  $('showTrashAction').addEventListener('click',()=>{history.pushState({notepadLayer:'trash'},'',location.pathname+location.search);resetViewportZoom();listFilter='trash';deleteMode=false;selectedIds.clear();$('deleteBar').hidden=true;$('menu').hidden=true;renderList()});
  $('deleteAllAction').addEventListener('click',()=>{beginSelectionAction('delete')});
  $('cancelDelete').addEventListener('click',()=>{deleteMode=false;selectedIds.clear();selectionAction='delete';$('deleteAllAction').textContent='Hapus';if(history.state?.notepadLayer==='selection')history.back();else history.replaceState({notepadHome:true},'',location.pathname+location.search);renderDeleteBar();renderList()});
  $('confirmDelete').addEventListener('click',async()=>{if(!selectedIds.size){showToast('Pilih catatan dulu');return}const ids=[...selectedIds];if(selectionAction==='delete'){if(!await askConfirm('Hapus '+ids.length+' catatan yang dipilih?'))return;for(const id of ids){const n=await getNote(id);if(listFilter==='trash')await deleteNote(id);else if(n)await putNote({...n,trashed:true,trashedAt:Date.now(),updatedAt:Date.now()})}showToast(ids.length+' catatan dihapus')}else if(selectionAction==='download'){await downloadNotes(ids)}selectedIds.clear();deleteMode=false;selectionAction='delete';$('deleteAllAction').textContent='Hapus';if(history.state?.notepadLayer==='selection')history.back();else history.replaceState({notepadHome:true},'',location.pathname+location.search);renderDeleteBar();renderList()});
  document.addEventListener('click',e=>{if(!e.target.closest('.menu-wrap'))$('menu').hidden=true;if(!e.target.closest('.editor-menu-wrap'))$('editorMenu').hidden=true});
  

  if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
  const savedFontSize=Number(localStorage.getItem('notepad-font-size'));if(savedFontSize>=12&&savedFontSize<=32)bodyInput.style.fontSize=savedFontSize+'px';const savedLineHeight=Number(localStorage.getItem('notepad-line-height'));if(savedLineHeight>=12&&savedLineHeight<=24)bodyInput.style.lineHeight=String(savedLineHeight/10);
  databaseReadyPromise = database.open().then(async()=>{databaseReady=true;const match=location.hash.match(/^#note=(.+)$/);if(match){const id=decodeURIComponent(match[1]);const n=await getNote(id);if(n){currentId=id;editorView.hidden=false;listView.hidden=true;titleInput.value=n.title||'';bodyInput.value=n.body||'';updateLiveStats();renderAttachments(n.attachments||[]);resizeBody();history.replaceState({notepadEditor:true,noteId:id},'',location.hash);return}}renderList()}).catch(()=>{showToast('Browser tidak mendukung penyimpanan lokal yang dibutuhkan.')});
  window.notepadReady = databaseReadyPromise;
})();
