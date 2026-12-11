import { updateNoteAttachments } from './attachments.js';

export function createAttachmentRenderer({ $, getNote, putNote, getCurrentId, selectedAttachmentIds, getAttachmentSelectMode, setAttachmentSelectMode, ensureSaved, getEditorValues, showToast }) {
  const attachmentUrls = new Set();
  const formatBytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

  async function mutateAttachments(transform) {
    const id = getCurrentId();
    if (!id || !await ensureSaved() || getCurrentId() !== id) return null;
    const note = await getNote(id);
    if (!note || getCurrentId() !== id) return null;
    const next = transform([...(note.attachments || [])]);
    await putNote(updateNoteAttachments(note, next, getEditorValues()));
    return { id, attachments: next };
  }

  async function commitAttachments(transform) {
    const result = await mutateAttachments(transform);
    if (result && getCurrentId() === result.id) renderAttachments(result.attachments);
    return result;
  }

  async function runAction(action) {
    try { return await action(); }
    catch (error) {
      console.error('Attachment action failed', error);
      showToast('Lampiran gagal diperbarui.');
      return null;
    }
  }

  function renderAttachments(items){
    const root=$('attachments');
    for(const url of attachmentUrls)URL.revokeObjectURL(url);
    attachmentUrls.clear();root.replaceChildren();selectedAttachmentIds.forEach(id=>{if(!items.some(item=>item.id===id))selectedAttachmentIds.delete(id)});
    if(items.length){const toolbar=document.createElement('div');toolbar.className='attachment-row';const toggle=document.createElement('button');toggle.type='button';toggle.textContent=getAttachmentSelectMode()?'Batal pilih':'Pilih banyak';toggle.addEventListener('click',()=>{setAttachmentSelectMode(!getAttachmentSelectMode());if(!getAttachmentSelectMode())selectedAttachmentIds.clear();renderAttachments(items)});toolbar.append(toggle);if(getAttachmentSelectMode()){const count=document.createElement('span');count.textContent=selectedAttachmentIds.size+' dipilih';toolbar.append(count);const removeSelected=document.createElement('button');removeSelected.type='button';removeSelected.textContent='Hapus terpilih';removeSelected.style.color='#ff7777';removeSelected.disabled=!selectedAttachmentIds.size;removeSelected.addEventListener('click',()=>runAction(async()=>{const selected=new Set(selectedAttachmentIds);const result=await mutateAttachments(items=>items.filter(item=>!selected.has(item.id)));if(!result)return;selectedAttachmentIds.clear();setAttachmentSelectMode(false);if(getCurrentId()===result.id)renderAttachments(result.attachments)}));toolbar.append(removeSelected)}root.append(toolbar)}
    items.forEach((item,index)=>{
      const card=document.createElement('div');card.className='attachment';
      if(getAttachmentSelectMode()){const select=document.createElement('label');select.style.cssText='display:flex;align-items:center;gap:8px;margin-bottom:8px;color:#ccc;font-size:12px';const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=selectedAttachmentIds.has(item.id);checkbox.addEventListener('change',()=>{checkbox.checked?selectedAttachmentIds.add(item.id):selectedAttachmentIds.delete(item.id);renderAttachments(items)});select.append(checkbox,document.createTextNode('Pilih lampiran'));card.append(select)}
      const row=document.createElement('div');row.className='attachment-row';
      const name=document.createElement('span');name.textContent=(item.name||'Media')+' · '+formatBytes(item.blob?.size||0)+' · '+(item.type||'tipe tidak diketahui');
      row.append(name);
      const controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap';
      const makeButton=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>runAction(action));controls.append(b);return b};
      makeButton('↑',()=>commitAttachments(items=>{const at=items.findIndex(entry=>entry.id===item.id);if(at<=0)return items;[items[at-1],items[at]]=[items[at],items[at-1]];return items}));
      makeButton('↓',()=>commitAttachments(items=>{const at=items.findIndex(entry=>entry.id===item.id);if(at<0||at>=items.length-1)return items;[items[at+1],items[at]]=[items[at],items[at+1]];return items}));
      makeButton('Ganti',()=>{const picker=document.createElement('input');picker.type='file';picker.style.display='none';document.body.append(picker);picker.addEventListener('cancel',()=>picker.remove(),{once:true});picker.onchange=()=>runAction(async()=>{try{const file=picker.files?.[0];if(!file)return;await commitAttachments(items=>items.map(x=>x.id===item.id?{...x,name:file.name,type:file.type||'application/octet-stream',blob:file,addedAt:Date.now()}:x))}finally{picker.remove()}});picker.click()});
      const remove=document.createElement('button');remove.type='button';remove.textContent='Hapus';remove.style.color='#ff7777';remove.addEventListener('click',()=>runAction(()=>commitAttachments(items=>items.filter(x=>x.id!==item.id))));
      const url=item.blob instanceof Blob?URL.createObjectURL(item.blob):null;if(url)attachmentUrls.add(url);
      if(url){const download=document.createElement('a');download.href=url;download.download=item.name||'lampiran';download.textContent='Unduh';download.style.cssText='color:#b9cfff;font-size:12px;text-decoration:none';controls.append(download)}
      controls.append(remove);row.append(controls);card.append(row);
      if(!url){const note=document.createElement('p');note.textContent='Data lampiran tidak tersedia. Impor ulang dari cadangan.';card.append(note);root.append(card);return}
      const type=item.type||'';
      if(type.startsWith('image/')){const img=document.createElement('img');img.loading='lazy';img.src=url;img.alt=item.name||'Gambar lampiran';img.addEventListener('click',()=>{window.open(url,'_blank','noopener,noreferrer')});card.append(img)}
      else if(type.startsWith('audio/')){const audio=document.createElement('audio');audio.controls=true;audio.src=url;audio.preload='metadata';const speed=document.createElement('select');speed.setAttribute('aria-label','Kecepatan audio');speed.innerHTML='<option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option>';speed.addEventListener('change',()=>audio.playbackRate=Number(speed.value));card.append(audio,speed)}
      else if(type.startsWith('video/')){const video=document.createElement('video');video.controls=true;video.src=url;video.playsInline=true;video.preload='metadata';const speed=document.createElement('select');speed.setAttribute('aria-label','Kecepatan video');speed.innerHTML='<option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option>';speed.addEventListener('change',()=>video.playbackRate=Number(speed.value));card.append(video,speed)}
      else if(type==='application/pdf'||(item.name||'').toLowerCase().endsWith('.pdf')){const frame=document.createElement('iframe');frame.src=url;frame.title=item.name||'Dokumen PDF';card.append(frame)}
      else{const link=document.createElement('a');link.className='attachment-file';link.href=url;const unsafeDocument=/^(text\/html|application\/xhtml\+xml|image\/svg\+xml)$/i.test(type)||/\.(html?|svg)$/i.test(item.name||'');if(unsafeDocument){link.download=item.name||'dokumen';link.textContent='📎 Unduh '+(item.name||'dokumen')}else{link.target='_blank';link.rel='noopener';link.textContent='📎 Buka '+(item.name||'lampiran')}card.append(link)}
      root.append(card);
    });
  }

  renderAttachments.dispose = () => {
    for (const url of attachmentUrls) URL.revokeObjectURL(url);
    attachmentUrls.clear();
    $('attachments').replaceChildren();
    selectedAttachmentIds.clear();
    setAttachmentSelectMode(false);
  };

  return renderAttachments;
}
