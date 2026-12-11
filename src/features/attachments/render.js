export function createAttachmentRenderer({ $, getNote, putNote, getCurrentId, selectedAttachmentIds, getAttachmentSelectMode, setAttachmentSelectMode }) {
  const attachmentUrls = new Set();
  const formatBytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

  function renderAttachments(items){
    const root=$('attachments');
    for(const url of attachmentUrls)URL.revokeObjectURL(url);
    attachmentUrls.clear();root.replaceChildren();selectedAttachmentIds.forEach(id=>{if(!items.some(item=>item.id===id))selectedAttachmentIds.delete(id)});
    if(items.length){const toolbar=document.createElement('div');toolbar.className='attachment-row';const toggle=document.createElement('button');toggle.type='button';toggle.textContent=getAttachmentSelectMode()?'Batal pilih':'Pilih banyak';toggle.addEventListener('click',()=>{setAttachmentSelectMode(!getAttachmentSelectMode());if(!getAttachmentSelectMode())selectedAttachmentIds.clear();renderAttachments(items)});toolbar.append(toggle);if(getAttachmentSelectMode()){const count=document.createElement('span');count.textContent=selectedAttachmentIds.size+' dipilih';toolbar.append(count);const removeSelected=document.createElement('button');removeSelected.type='button';removeSelected.textContent='Hapus terpilih';removeSelected.style.color='#ff7777';removeSelected.disabled=!selectedAttachmentIds.size;removeSelected.addEventListener('click',async()=>{const n=await getNote(getCurrentId());const next=(n?.attachments||[]).filter(item=>!selectedAttachmentIds.has(item.id));selectedAttachmentIds.clear();setAttachmentSelectMode(false);const latest=await getNote(getCurrentId());if(latest){await putNote({...latest,attachments:next,updatedAt:Date.now()});renderAttachments(next)}});toolbar.append(removeSelected)}root.append(toolbar)}
    items.forEach((item,index)=>{
      const card=document.createElement('div');card.className='attachment';
      if(getAttachmentSelectMode()){const select=document.createElement('label');select.style.cssText='display:flex;align-items:center;gap:8px;margin-bottom:8px;color:#ccc;font-size:12px';const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=selectedAttachmentIds.has(item.id);checkbox.addEventListener('change',()=>{checkbox.checked?selectedAttachmentIds.add(item.id):selectedAttachmentIds.delete(item.id);renderAttachments(items)});select.append(checkbox,document.createTextNode('Pilih lampiran'));card.append(select)}
      const row=document.createElement('div');row.className='attachment-row';
      const name=document.createElement('span');name.textContent=(item.name||'Media')+' · '+formatBytes(item.blob?.size||0)+' · '+(item.type||'tipe tidak diketahui');
      row.append(name);
      const controls=document.createElement('div');controls.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap';
      const makeButton=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);controls.append(b);return b};
      const updateAttachment=async(next)=>{const n=await getNote(getCurrentId());if(!n)return;await putNote({...n,attachments:next,updatedAt:Date.now()});renderAttachments(next)};
      makeButton('↑',async()=>{if(index===0)return;const n=await getNote(getCurrentId());const next=n.attachments||[];[next[index-1],next[index]]=[next[index],next[index-1]];await updateAttachment(next)});
      makeButton('↓',async()=>{const n=await getNote(getCurrentId());const next=n?.attachments||[];if(index>=next.length-1)return;[next[index+1],next[index]]=[next[index],next[index+1]];await updateAttachment(next)});
      makeButton('Ganti',()=>{const picker=document.createElement('input');picker.type='file';picker.style.display='none';document.body.append(picker);picker.addEventListener('cancel',()=>picker.remove(),{once:true});picker.onchange=async()=>{try{const file=picker.files?.[0];if(!file)return;const n=await getNote(getCurrentId());if(!n)return;const next=(n.attachments||[]).map(x=>x.id===item.id?{...x,name:file.name,type:file.type||'application/octet-stream',blob:file,addedAt:Date.now()}:x);await updateAttachment(next)}finally{picker.remove()}};picker.click()});
      const remove=document.createElement('button');remove.type='button';remove.textContent='Hapus';remove.style.color='#ff7777';remove.addEventListener('click',async()=>{const n=await getNote(getCurrentId());await updateAttachment((n?.attachments||[]).filter(x=>x.id!==item.id))});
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

  return renderAttachments;
}
