(function(){
  const cfg = window.ttStorageConfig || {};
  const cache = new Map();

  function isDriveReady(){
    return cfg.provider === 'google-drive' && /^https:\/\//i.test(cfg.gatewayUrl || '');
  }

  async function compressImage(file, max=cfg.maxImageDimension||1280, quality=cfg.jpegQuality||0.72){
    if(!file) return null;
    const src = await new Promise((resolve,reject)=>{
      const r = new FileReader(); r.onload=()=>resolve(r.result); r.onerror=reject; r.readAsDataURL(file);
    });
    return await new Promise((resolve,reject)=>{
      const img = new Image();
      img.onload=()=>{
        let w=img.width,h=img.height;
        const scale=Math.min(1,max/Math.max(w,h));
        w=Math.max(1,Math.round(w*scale)); h=Math.max(1,Math.round(h*scale));
        const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
        canvas.getContext('2d').drawImage(img,0,0,w,h);
        resolve(canvas.toDataURL('image/jpeg',quality));
      };
      img.onerror=reject; img.src=src;
    });
  }

  async function postGateway(payload){
    if(!isDriveReady()) throw new Error('DRIVE_GATEWAY_NOT_CONFIGURED');
    const user=window.ttFirebase?.auth?.currentUser;
    if(!user) throw new Error('NOT_AUTHENTICATED');
    const idToken=await user.getIdToken();
    const res=await fetch(cfg.gatewayUrl,{
      method:'POST',
      redirect:'follow',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({...payload,idToken})
    });
    const text=await res.text();
    let data; try{data=JSON.parse(text)}catch{throw new Error('GATEWAY_INVALID_RESPONSE')}
    if(!res.ok || data.ok===false) throw new Error(data.error||`GATEWAY_${res.status}`);
    return data;
  }

  async function upload(file, meta={}){
    if(!file) return null;
    let dataUrl=await compressImage(file);
    if(isDriveReady()){
      const base64=dataUrl.split(',')[1];
      const result=await postGateway({
        action:'upload',
        fileName:meta.fileName || `${meta.recordId || 'registro'}-${Date.now()}.jpg`,
        mimeType:'image/jpeg',
        base64,
        clientId:meta.clientId||'',
        clientName:meta.clientName||'',
        plate:meta.plate||'',
        competence:meta.competence||'',
        recordType:meta.recordType||'',
        recordId:meta.recordId||''
      });
      return {provider:'google-drive',fileId:result.fileId,name:result.name||meta.fileName||'',mimeType:result.mimeType||'image/jpeg',size:result.size||null};
    }
    if(cfg.allowInlineFallback){
      dataUrl=await compressImage(file,720,0.48);
      return {provider:'inline',dataUrl,mimeType:'image/jpeg',warning:'homologacao'};
    }
    throw new Error('DRIVE_GATEWAY_NOT_CONFIGURED');
  }

  async function resolve(ref){
    if(!ref) return null;
    if(typeof ref==='string') return ref; // compatibilidade V4
    if(ref.provider==='inline') return ref.dataUrl||null;
    if(ref.provider==='google-drive' && ref.fileId){
      if(cache.has(ref.fileId)) return cache.get(ref.fileId);
      const result=await postGateway({action:'download',fileId:ref.fileId});
      const url=`data:${result.mimeType||'image/jpeg'};base64,${result.base64}`;
      cache.set(ref.fileId,url); return url;
    }
    return null;
  }

  window.ttEvidenceStorage={
    upload,
    resolve,
    compressImage,
    isDriveReady,
    modeLabel:()=>isDriveReady()?'Google Drive (gateway seguro)':(cfg.allowInlineFallback?'Homologação: inline temporário':'Google Drive pendente')
  };
})();
