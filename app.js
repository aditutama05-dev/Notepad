import { createDatabase } from './src/database/indexeddb.js';
import { resetViewportZoom } from './src/core/viewport.js';
import { createPreferenceStore } from './src/core/preferences.js';
import { parseImportFile, serializeNote } from './src/features/import-export/serialization.js';
import { createNoteDownloader } from './src/features/import-export/download.js';
import { createNoteImporter } from './src/features/import-export/importer.js';
import { selectVisibleNotes } from './src/features/notes/collection.js';
import { createAttachmentRecord, updateNoteAttachments } from './src/features/attachments/attachments.js';
import { createAttachmentRenderer } from './src/features/attachments/render.js';
import { restoreTrashedNote } from './src/features/trash/trash.js';
import { createEditorHistory } from './src/features/editor/history.js';
import { createDialogController } from './src/ui/dialogs.js';
import { createNoteListRenderer } from './src/features/notes/render.js';
import { createAutosaveController } from './src/features/editor/autosave.js';
import { formatWritingStats } from './src/features/editor/stats.js';
import { createGoogleDriveBackup } from './src/features/cloud/google-drive-backup.js';
import { GOOGLE_OAUTH_CLIENT_ID } from './src/features/cloud/config.js';

(() => {
  'use strict';
  let listFilter = 'active';
  let currentId = null;
  let sortNewest = true;
  let toastTimer;
  let deleteMode = false;
  const selectedIds = new Set();
  let selectionAction = 'delete';
  const selectedAttachmentIds = new Set();
  let attachmentSelectMode = false;
  const $ = id => document.getElementById(id);
  const preferences = createPreferenceStore();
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
  const {allNotes,getNote,putNote,deleteNote,putNotesBatch,deleteNotesBatch} = database;
  const showToast=msg=>{const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,2200)};
  const {importFiles}=createNoteImporter({parseImportFile,putNotesBatch,showToast});
  const {downloadNotes}=createNoteDownloader({getNote,serializeNote,askText,showToast});
  const dateText=ts=>new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short'}).format(new Date(ts));
  const renderList=createNoteListRenderer({allNotes,selectVisibleNotes,notesList,emptyState,$,selectedIds,dateText,putNote,restoreTrashedNote,showToast,askConfirm,deleteNote,renderDeleteBar:()=>renderDeleteBar(),openEditor:id=>openEditor(id),getListFilter:()=>listFilter,getSortNewest:()=>sortNewest,isDeleteMode:()=>deleteMode,setDeleteMode:value=>{deleteMode=value},setSelectionAction:value=>{selectionAction=value}});
  let cloudStatusState = { state: 'setup', message: 'Belum terhubung' };
  const cloudBackup = createGoogleDriveBackup({
    database,
    getClientId: () => GOOGLE_OAUTH_CLIENT_ID || localStorage.getItem('notepad-google-client-id') || '',
    onStatus: ({state,message}) => {
      cloudStatusState = { state, message };
      const target = $('cloudBackupStatus');
      if (target) target.textContent = message || state;
      const actions = $('cloudConflictActions');
      if (actions) actions.hidden = state !== 'conflict';
      if (state === 'error' || state === 'conflict') console.warn('Notepad cloud backup:', state, message);
    },
    onRestore: count => { showToast(count + ' catatan dipulihkan dari Google Drive'); renderList(); }
  });
  const escapeHtml=s=>String(s).replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));
  let editorOpenSequence=0;
  function showList(){editorOpenSequence++;renderAttachments.dispose();document.body.classList.remove('focus-mode');$('exitFocusButton').hidden=true;resetViewportZoom();editorView.hidden=true;listView.hidden=false;currentId=null;history.replaceState({notepadHome:true},'',location.pathname+location.search);renderList()}
  async function createNote(){try{if(databaseReadyPromise)await databaseReadyPromise;if(!databaseReady)throw new Error('database not ready');const now=Date.now();const id=crypto.randomUUID?crypto.randomUUID():'note-'+now+'-'+Math.random().toString(36).slice(2);const n={id,title:'',body:'',createdAt:now,updatedAt:now};await putNote(n);await openEditor(n.id,true)}catch(e){console.error('Create note failed',e);showToast('Catatan baru gagal dibuat. Penyimpanan belum siap atau penuh.')}}
  async function openEditor(id,isNew=false){const requestSequence=++editorOpenSequence;try{deletingIds.delete(id);const n=await getNote(id);if(requestSequence!==editorOpenSequence)return;if(!n)return showList();resetViewportZoom();currentId=id;$('deleteButton').hidden=!!n.trashed;history.pushState({notepadEditor:true,noteId:id},'','#note='+encodeURIComponent(id));listView.hidden=true;editorView.hidden=false;titleInput.value=n.title||'';bodyInput.value=n.body||'';updateLiveStats();editorHistory.reset(titleInput.value,bodyInput.value);selectedAttachmentIds.clear();attachmentSelectMode=false;renderAttachments(n.attachments||[]);saveStatus.textContent='';resizeBody();syncEditorHeader();/* Editor dibuka tanpa memfokuskan input agar keyboard tidak muncul otomatis. */}catch(error){if(requestSequence!==editorOpenSequence)return;console.error('Open note failed',error);showToast('Catatan gagal dibuka.')}}
  function resizeBody(){bodyInput.style.height='';}
  function updateLiveStats(){$('liveStats').textContent=formatWritingStats(bodyInput.value)}
  function renderDeleteBar(){const bar=$('deleteBar');bar.hidden=!deleteMode;$('selectedCount').textContent=selectedIds.size+' dipilih';$('confirmDelete').textContent=selectionAction==='download'?'Unduh':'Hapus';$('confirmDelete').classList.toggle('danger',selectionAction==='delete');}
  function captureUndo(){editorHistory.capture(titleInput.value,bodyInput.value)}
  function applySnapshot(snapshot){const pair=JSON.parse(snapshot);titleInput.value=pair[0];bodyInput.value=pair[1];editorHistory.setCurrentSnapshot(snapshot);updateLiveStats();scheduleSave()}
  function undo(){const snapshot=editorHistory.undo(titleInput.value,bodyInput.value);if(!snapshot){showToast('Tidak ada perubahan untuk diurungkan');return}applySnapshot(snapshot)}
  function redo(){const snapshot=editorHistory.redo(titleInput.value,bodyInput.value);if(!snapshot){showToast('Tidak ada perubahan untuk diulangi');return}applySnapshot(snapshot)}
  async function downloadOneNote(){const id=currentId;if(!id||!await ensureSaved())return;const ok=await downloadNotes([id]);if(ok)$('editorMenu').hidden=true}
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
  async function addMediaFiles(files){if(!currentId||!files.length)return;try{if(!await ensureSaved())throw new Error('Pending note changes could not be saved');const id=currentId;const n=await getNote(id);if(!n||currentId!==id)return;const attachments=[...(n.attachments||[])];for(const file of files){attachments.push(createAttachmentRecord(file))}const updated=updateNoteAttachments(n,attachments,{title:titleInput.value,body:bodyInput.value});if(currentId!==id)return;await putNote(updated);if(currentId===id)renderAttachments(attachments);showToast(files.length+' media ditambahkan')}catch(e){showToast(e.name==='QuotaExceededError'?'Penyimpanan penuh. Hapus lampiran atau buat cadangan.':'Media gagal disimpan')}}
  const renderAttachments=createAttachmentRenderer({$,getNote,putNote,getCurrentId:()=>currentId,selectedAttachmentIds,getAttachmentSelectMode:()=>attachmentSelectMode,setAttachmentSelectMode:value=>{attachmentSelectMode=value},ensureSaved:()=>ensureSaved(),getEditorValues:()=>({title:titleInput.value,body:bodyInput.value}),showToast});
  const deletingIds=new Set();
  const autosave=createAutosaveController({
    getCurrentId:()=>currentId,
    getValues:()=>({title:titleInput.value,body:bodyInput.value}),
    getNote,
    putNote,
    isDeleting:id=>deletingIds.has(id),
    onStatus:status=>{if(currentId)saveStatus.textContent=status},
    onError:()=>showToast('Catatan gagal disimpan.')
  });
  const scheduleSave=()=>autosave.schedule();
  const saveCurrent=()=>autosave.flush();
  const ensureSaved=()=>autosave.flush();
 async function removeCurrent(){if(!currentId)return;if(!await askConfirm('Pindahkan catatan ini ke Tempat Sampah?'))return;const saved=await ensureSaved();if(!saved)return;const id=currentId;deletingIds.add(id);await autosave.whenIdle();const n=await getNote(id);if(!n){deletingIds.delete(id);return showList()}await putNote({...n,trashed:true,trashedAt:Date.now(),updatedAt:Date.now()});showToast('Dipindahkan ke Tempat Sampah');showList()}
  $('addButton').addEventListener('click',createNote);$('backButton')?.addEventListener('click',()=>{ensureSaved().then(saved=>{if(saved)showList()})});window.addEventListener('popstate',async()=>{if(!editorView.hidden){const saved=await ensureSaved();if(saved)showList();else history.pushState({notepadEditor:true,noteId:currentId},'','#note='+encodeURIComponent(currentId));return}if(deleteMode){deleteMode=false;selectedIds.clear();selectionAction='delete';$('deleteAllAction').textContent='Hapus';renderDeleteBar();renderList();return}if(listFilter==='trash'){resetViewportZoom();listFilter='active';$('searchInput').value='';renderList();history.replaceState({notepadHome:true},'',location.pathname+location.search);return}});window.notepadHandleBack=()=>{if(!$('confirmDialog').hidden){$('dialogCancel').click();return true}if(!$('featureDialog').hidden){$('featureDialog').hidden=true;return true}if(!$('menu').hidden){$('menu').hidden=true;return true}if(!$('editorMenu').hidden){$('editorMenu').hidden=true;return true}if(!editorView.hidden){ensureSaved().then(saved=>{if(saved)showList()});return true}if(deleteMode){deleteMode=false;selectedIds.clear();selectionAction='delete';$('deleteAllAction').textContent='Hapus';renderDeleteBar();renderList();if(history.state?.notepadLayer==='selection')history.replaceState({notepadHome:true},'',location.pathname+location.search);return true}if(listFilter==='trash'){resetViewportZoom();listFilter='active';$('searchInput').value='';renderList();history.replaceState({notepadHome:true},'',location.pathname+location.search);return true}return false};document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&!editorView.hidden)ensureSaved()});window.addEventListener('pagehide',()=>{if(!editorView.hidden)ensureSaved()});
  $('deleteButton').addEventListener('click',()=>{$('editorMenu').hidden=true;removeCurrent()});
$('featureClose').addEventListener('click',()=>$('featureDialog').hidden=true);
  async function updateCurrent(patch,id=currentId){if(!id)return;const n=await getNote(id);if(!n||currentId!==id)return;await putNote({...n,...patch,updatedAt:Date.now()});}
  $('duplicateAction').addEventListener('click',async()=>{const id=currentId;if(!id||!await ensureSaved()||currentId!==id)return;const n=await getNote(id);if(!n)return;const copy={...n,id:crypto.randomUUID(),title:(n.title||'Tanpa judul')+' (Salinan)',createdAt:Date.now(),updatedAt:Date.now(),attachments:(n.attachments||[]).map(a=>({...a,id:crypto.randomUUID()})),history:[]};await putNote(copy);$('editorMenu').hidden=true;showToast('Catatan diduplikasi');await openEditor(copy.id)});
  
  
  $('archiveAction').addEventListener('click',async()=>{const id=currentId;if(!id||!await ensureSaved()||currentId!==id)return;await updateCurrent({archived:true},id);$('editorMenu').hidden=true;showToast('Catatan diarsipkan');showList()});$('restoreAction').addEventListener('click',async()=>{const id=currentId;if(!id||!await ensureSaved()||currentId!==id)return;await updateCurrent({archived:false,trashed:false,trashedAt:null},id);$('editorMenu').hidden=true;listFilter='active';showToast('Catatan dipulihkan');showList()});$('permanentDeleteAction').addEventListener('click',async()=>{if(!await askConfirm('Hapus catatan ini secara permanen?'))return;const id=currentId;deletingIds.add(id);await autosave.whenIdle();await deleteNote(id);$('editorMenu').hidden=true;showToast('Catatan dihapus permanen');showList()});
  $('historyAction').addEventListener('click',async()=>{const id=currentId;if(!id||!await ensureSaved()||currentId!==id)return;const n=await getNote(id);const h=n.history||[];feature('Riwayat Catatan',h.length?'<div class="history-list">'+h.slice().reverse().map((v,i)=>'<button class="history-item" data-revision="'+(h.length-1-i)+'"><b>'+new Date(v.at).toLocaleString('id-ID')+'</b><br>'+escapeHtml((v.title||'Tanpa judul')+' — '+(v.body||'').slice(0,100))+'</button>').join('')+'</div>':'<p>Belum ada versi sebelumnya.</p>');$('featureBody').querySelectorAll('[data-revision]').forEach(btn=>btn.addEventListener('click',async()=>{const v=h[Number(btn.dataset.revision)];if(!await askConfirm('Pulihkan versi ini? Isi saat ini akan digantikan.'))return;titleInput.value=v.title;bodyInput.value=v.body;editorHistory.reset(v.title,v.body);updateLiveStats();await saveCurrent();$('featureDialog').hidden=true;showToast('Versi dipulihkan')}));$('editorMenu').hidden=true});
  $('settingsAction').addEventListener('click',()=>{feature('Tampilan Teks','<p>Ukuran tulisan</p><input id="fontSizeSetting" type="range" min="12" max="32" value="'+parseInt(getComputedStyle(bodyInput).fontSize)+'"><p>Jarak antarbaris</p><input id="lineSetting" type="range" min="12" max="24" value="'+Math.round(parseFloat(getComputedStyle(bodyInput).lineHeight)/parseFloat(getComputedStyle(bodyInput).fontSize)*10)+'">');$('featureBody').querySelector('#fontSizeSetting').addEventListener('input',e=>{bodyInput.style.fontSize=e.target.value+'px';preferences.set('notepad-font-size',e.target.value)});$('featureBody').querySelector('#lineSetting').addEventListener('input',e=>{bodyInput.style.lineHeight=(e.target.value/10);preferences.set('notepad-line-height',e.target.value)});$('editorMenu').hidden=true});
  $('focusAction').addEventListener('click',()=>{document.body.classList.add('focus-mode');$('exitFocusButton').hidden=false;$('editorMenu').hidden=true});$('exitFocusButton').addEventListener('click',()=>{document.body.classList.remove('focus-mode');$('exitFocusButton').hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('focus-mode')){$('exitFocusButton').click()}});  $('voiceAction').addEventListener('click',()=>{const API=window.SpeechRecognition||window.webkitSpeechRecognition;if(!API){showToast('Dikte suara tidak didukung browser ini');return}const recognition=new API();recognition.lang='id-ID';recognition.interimResults=false;recognition.maxAlternatives=1;recognition.onresult=e=>{const text=e.results[0][0].transcript;const start=bodyInput.selectionStart,end=bodyInput.selectionEnd;bodyInput.setRangeText((start?' ':'')+text,start,end,'end');captureUndo();updateLiveStats();scheduleSave()};recognition.onerror=()=>showToast('Pengenalan suara gagal atau izin mikrofon ditolak');recognition.start();$('editorMenu').hidden=true;showToast('Silakan mulai berbicara')});$('downloadCurrentButton').addEventListener('click',downloadOneNote);$('attachMediaButton').addEventListener('click',()=>{$('editorMenu').hidden=true;$('mediaFile').click()});['mediaFile','imageFile','cameraFile','audioFile','videoFile','documentFile'].forEach(id=>$(id).addEventListener('change',e=>{addMediaFiles([...e.target.files]);e.target.value=''}));$('editorMenuButton').addEventListener('click',()=>{const m=$('editorMenu');m.hidden=!m.hidden;$('editorMenuButton').setAttribute('aria-expanded',String(!m.hidden))});
  $('homeSearchButton').addEventListener('click',()=>{const input=$('searchInput');$('menu').hidden=true;input.hidden=false;input.focus();input.scrollIntoView({block:'nearest',behavior:'smooth'})});
  async function syncEditorHeader(){if(!currentId)return;const n=await getNote(currentId);if(n)$('editorPinButton').setAttribute('aria-pressed',String(!!n.pinned))}
  $('editorPinButton').addEventListener('click',async()=>{const id=currentId;if(!id||!await ensureSaved()||currentId!==id)return;const n=await getNote(id);if(!n||currentId!==id)return;await updateCurrent({pinned:!n.pinned},id);await syncEditorHeader();showToast(n.pinned?'Sematan dilepas':'Catatan disematkan')});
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
  $('cloudBackupAction').addEventListener('click',()=>{
    $('menu').hidden=true;
    const configured = GOOGLE_OAUTH_CLIENT_ID || localStorage.getItem('notepad-google-client-id') || '';
    feature('Cadangan Cloud',
      '<p>Cadangan otomatis pribadi di Google Drive (folder data aplikasi). Catatan dan lampiran dicadangkan ke satu file yang diperbarui.</p>'+
      '<label for="cloudClientId">Google OAuth Client ID</label><input id="cloudClientId" class="search" type="text" autocomplete="off" spellcheck="false" placeholder="xxxxx.apps.googleusercontent.com" value="'+escapeHtml(configured)+'">'+
      '<p id="cloudBackupStatus" role="status"></p>'+
      '<div class="history-list"><button class="history-item" id="cloudConnectButton">Hubungkan / Pulihkan Google Drive</button></div>'+
      '<div id="cloudConflictActions" class="history-list" hidden><p>Perubahan lokal dan cloud berbeda. Pilih satu sumber secara sadar:</p><button class="history-item" id="cloudKeepLocal">Gunakan data perangkat ini untuk mengganti cadangan cloud</button><button class="history-item" id="cloudKeepRemote">Pulihkan data cloud dan ganti data perangkat ini</button></div>'+
      '<p>Client ID adalah konfigurasi publik, bukan client secret. Untuk pemulihan setelah data browser dihapus, masukkan Client ID yang sama atau tetapkan permanen di src/features/cloud/config.js.</p>');
    $('featureBody').querySelector('#cloudBackupStatus').textContent = cloudStatusState.message;
    $('featureBody').querySelector('#cloudConflictActions').hidden = cloudStatusState.state !== 'conflict';
    $('featureBody').querySelector('#cloudKeepLocal').addEventListener('click',async()=>{
      if(!await askConfirm('Ganti cadangan cloud dengan seluruh data perangkat ini?'))return;
      try{await cloudBackup.useLocalAsCloud()}catch(error){showToast(error.message||'Pembaruan cadangan gagal')}
    });
    $('featureBody').querySelector('#cloudKeepRemote').addEventListener('click',async()=>{
      if(!await askConfirm('Ganti seluruh data perangkat ini dengan isi cadangan cloud?'))return;
      try{await cloudBackup.restoreCloudOverLocal();}catch(error){showToast(error.message||'Pemulihan cloud gagal')}
    });
    $('featureBody').querySelector('#cloudConnectButton').addEventListener('click',async()=>{
      const value=$('featureBody').querySelector('#cloudClientId').value.trim();
      if(value) localStorage.setItem('notepad-google-client-id',value);
      const button=$('featureBody').querySelector('#cloudConnectButton');
      button.disabled=true;
      try { await cloudBackup.connect(); }
      catch(error) { const target=$('featureBody').querySelector('#cloudBackupStatus'); if(target)target.textContent=error.message||'Google Drive gagal dihubungkan'; }
      finally { button.disabled=false; }
    });
  });
  $('importAction').addEventListener('click',()=>{$('menu').hidden=true;$('importFile').click()});
  $('importFile').addEventListener('change',async e=>{
    try {
      const count=await importFiles([...e.target.files||[]]);
      if(count){listFilter='active';deleteMode=false;selectedIds.clear();$('deleteBar').hidden=true;renderList()}
    } finally {
      e.target.value='';
    }
  });
  $('showTrashAction').addEventListener('click',()=>{history.pushState({notepadLayer:'trash'},'',location.pathname+location.search);resetViewportZoom();listFilter='trash';deleteMode=false;selectedIds.clear();$('deleteBar').hidden=true;$('menu').hidden=true;renderList()});
  $('deleteAllAction').addEventListener('click',()=>{beginSelectionAction('delete')});
  $('cancelDelete').addEventListener('click',()=>{deleteMode=false;selectedIds.clear();selectionAction='delete';$('deleteAllAction').textContent='Hapus';if(history.state?.notepadLayer==='selection')history.back();else history.replaceState({notepadHome:true},'',location.pathname+location.search);renderDeleteBar();renderList()});
  $('confirmDelete').addEventListener('click',async()=>{if(!selectedIds.size){showToast('Pilih catatan dulu');return}const ids=[...selectedIds];try{if(selectionAction==='delete'){if(!await askConfirm('Hapus '+ids.length+' catatan yang dipilih?'))return;if(listFilter==='trash')await deleteNotesBatch(ids);else{const notes=(await Promise.all(ids.map(getNote))).filter(Boolean);await putNotesBatch(notes.map(n=>({...n,trashed:true,trashedAt:Date.now(),updatedAt:Date.now()})))}showToast(ids.length+' catatan dihapus')}else if(selectionAction==='download'){if(!await downloadNotes(ids))return}}catch(error){console.error('Selected note action failed',error);showToast('Aksi catatan gagal. Perubahan belum diterapkan seluruhnya.');return}selectedIds.clear();deleteMode=false;selectionAction='delete';$('deleteAllAction').textContent='Hapus';if(history.state?.notepadLayer==='selection')history.back();else history.replaceState({notepadHome:true},'',location.pathname+location.search);renderDeleteBar();renderList()});
  document.addEventListener('click',e=>{if(!e.target.closest('.menu-wrap'))$('menu').hidden=true;if(!e.target.closest('.editor-menu-wrap'))$('editorMenu').hidden=true});
  

  if ('serviceWorker' in navigator) {
    const alreadyControlled = !!navigator.serviceWorker.controller;
    if (alreadyControlled) {
      navigator.serviceWorker.addEventListener('controllerchange', async () => {
        if (window.__notepadUpdateReloading) return;
        if (!editorView.hidden && !await ensureSaved()) {
          showToast('Pembaruan ditunda karena catatan belum berhasil disimpan.');
          return;
        }
        window.__notepadUpdateReloading = true;
        window.location.reload();
      });
    }
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(error => console.error('Service worker registration failed', error));
    });
  }
  const savedFontSize=Number(preferences.get('notepad-font-size'));if(savedFontSize>=12&&savedFontSize<=32)bodyInput.style.fontSize=savedFontSize+'px';const savedLineHeight=Number(preferences.get('notepad-line-height'));if(savedLineHeight>=12&&savedLineHeight<=24)bodyInput.style.lineHeight=String(savedLineHeight/10);
  databaseReadyPromise = database.open().then(async()=>{databaseReady=true;await cloudBackup.resume();const match=location.hash.match(/^#note=(.+)$/);if(match){let id=null;try{id=decodeURIComponent(match[1])}catch{}if(id){const n=await getNote(id);if(n){currentId=id;editorView.hidden=false;listView.hidden=true;titleInput.value=n.title||'';bodyInput.value=n.body||'';editorHistory.reset(titleInput.value,bodyInput.value);selectedAttachmentIds.clear();attachmentSelectMode=false;$('deleteButton').hidden=!!n.trashed;saveStatus.textContent='';updateLiveStats();renderAttachments(n.attachments||[]);resizeBody();await syncEditorHeader();history.replaceState({notepadEditor:true,noteId:id},'',location.hash);return}}}renderList()}).catch(error=>{console.error('Database initialization failed',error);showToast('Penyimpanan lokal gagal dibuka. Data catatan tidak dihapus.')});
  window.notepadReady = databaseReadyPromise;
})();
