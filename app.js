const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const { auth, db, FieldValue } = window.ttFirebase;

const DATA = { vehicles: [], records: [] };
let currentView = 'dashboard';
let unsubscribers = [];
let appReady = false;

const MUSIC_PREF_KEY = 'transtour_frota_music_enabled';
const ambientAudio = $('#ambientAudio');
let musicEnabled = localStorage.getItem(MUSIC_PREF_KEY) !== 'off';

function updateAudioButton(){
  const btn = $('#audioToggle');
  if(!btn)return;
  btn.textContent = musicEnabled ? '🔊 Música' : '🔇 Silenciado';
  btn.setAttribute('aria-pressed', String(musicEnabled));
  btn.title = musicEnabled ? 'Silenciar trilha ambiente' : 'Ativar trilha ambiente';
}
async function startAmbientMusic(){
  if(!ambientAudio || !musicEnabled)return;
  ambientAudio.volume = 0.14;
  try{ await ambientAudio.play(); }catch(err){ /* Autoplay pode ser bloqueado até a primeira interação. */ }
}
function stopAmbientMusic(){
  if(!ambientAudio)return;
  ambientAudio.pause();
}
function setMusicEnabled(enabled){
  musicEnabled = !!enabled;
  localStorage.setItem(MUSIC_PREF_KEY, musicEnabled ? 'on' : 'off');
  updateAudioButton();
  if(musicEnabled) startAmbientMusic(); else stopAmbientMusic();
}
function playCompletionChime(){
  if(!musicEnabled)return;
  try{
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if(!AudioCtx)return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25,659.25,783.99].forEach((freq,i)=>{
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type='sine'; osc.frequency.value=freq;
      gain.gain.setValueAtTime(0.0001, now+i*0.09);
      gain.gain.exponentialRampToValueAtTime(0.055, now+i*0.09+0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now+i*0.09+0.16);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now+i*0.09); osc.stop(now+i*0.09+0.18);
    });
    setTimeout(()=>ctx.close().catch(()=>{}),700);
  }catch(err){}
}
function armAmbientOnInteraction(){
  if(!musicEnabled)return;
  const resume=()=>{startAmbientMusic();};
  document.addEventListener('pointerdown',resume,{once:true});
  document.addEventListener('keydown',resume,{once:true});
}
updateAudioButton();
armAmbientOnInteraction();

const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const carChecklist = [
 ['Identificação e painel',['Nível de combustível','Luzes de advertência - painel','Extintor de incêndio','Banco (danos)','Tapetes','Rádio / multimídia','Alarme','Acendedor / tomada 12V','Documentos do veículo','Retirada de pertences pessoais','Antena','Rack']],
 ['Dianteira e laterais',['Pneus dianteiros','Calotas dianteiras','Vidros das portas','Faróis dianteiros','Faróis traseiros','Piscas dianteiras','Faróis de neblina']],
 ['Motor e níveis',['Abrir o capô e verificar os níveis','Fluido de freio','Líquido de arrefecimento','Fluido da direção hidráulica','Bateria - controle visual','Amortecedores','Palhetas','Portinhola do tanque de combustível']],
 ['Traseira e equipamentos',['Pneus traseiros','Calotas traseiras','Pastilhas de freio','Sensor de estacionamento','Ponteira do escapamento','Baú / compartimento de carga - danos internos','Estepe','Triângulo','Chave de roda','Macaco','Lanternas traseiras','Piscas traseiras']]
];
const motoChecklist = [
 ['Painel e comandos',['Nível de combustível','Luzes de advertência - painel','Buzina','Comandos do guidão','Chave / ignição','Documentos do veículo']],
 ['Segurança e iluminação',['Farol dianteiro','Lanterna traseira','Luz de freio','Piscas dianteiros','Piscas traseiros','Retrovisores','Pneus','Rodas / aros']],
 ['Mecânica',['Freio dianteiro','Freio traseiro','Nível de óleo','Corrente / transmissão','Tensão e lubrificação da corrente','Suspensão dianteira','Suspensão traseira','Bateria - controle visual','Vazamentos aparentes']],
 ['Estrutura e operação',['Banco','Carenagens','Descanso lateral / central','Baú / bagageiro','Fixação do baú','Placa e lacre','Estado geral / avarias']]
];
const washChecklist = [
 ['Serviço de lavagem',['Lavagem simples','Lavagem a seco','Lavagem com cera','Vitrificação','Espelhamento','Cristalização do vidro','Limpeza técnica do motor','Higienização','Impermeabilização']],
 ['Inspeção externa',['Pneus dianteiros','Calotas dianteiras','Vidros das portas','Recuperação do farol','Faróis traseiros','Manchas da pintura','Riscos detectáveis','Faróis dianteiros','Para-brisa dianteiro','Para-brisa traseiro','Retrovisores']],
 ['Inspeção interna e traseira',['Bancos','Pneus traseiros','Calotas traseiras','Farol de milha','Painel','Baú / compartimento de carga','Teto','Estepe','Triângulo','Chave de roda','Macaco','Lanternas traseiras','Piscas traseiras']]
];

function vehicles(){ return DATA.vehicles; }
function records(){ return DATA.records; }
function uid(prefix='ID'){ return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`; }
function formatDateTime(iso){ const d=new Date(iso); return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}); }
function weeksInMonth(y,m){ return Math.ceil(new Date(y,m+1,0).getDate()/7); }
function currentCompetence(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; }
function escapeHtml(v=''){ return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c])); }
function toast(msg, kind=''){ const t=$('#toast'); t.textContent=msg; t.className=`toast show ${kind}`; clearTimeout(window.__toast); window.__toast=setTimeout(()=>t.classList.remove('show'),3200); }
function statusColor(p){ if(p>=100)return 'green'; if(p>33)return 'yellow'; return 'red'; }
function recordNCCount(r){ return Object.values(r.items||{}).filter(v=>v.status==='no').length; }
function getVehicle(id){ return vehicles().find(v=>v.id===id); }
function userLabel(){ const u=auth.currentUser; if(!u)return ''; return u.displayName || (u.email||'').split('@')[0].replace(/[._-]+/g,' '); }
function normalizeDoc(doc, type){
  const d=doc.data()||{};
  let createdAt=d.createdAt;
  if(createdAt?.toDate) createdAt=createdAt.toDate().toISOString();
  if(!createdAt) createdAt=d.createdAtClient || d.updatedAtClient || new Date().toISOString();
  return {...d,id:d.id||doc.id,type:d.type||type,createdAt};
}
function recordDocId(type, plate, competence, week){
  const base=String(plate).replace(/[^A-Z0-9]/gi,'').toUpperCase();
  const comp=String(competence).replace('-','');
  return type==='wash' ? `LAV_${base}_${comp}_W${String(week).padStart(2,'0')}` : `CHK_${base}_${comp}`;
}

function updateClock(){ const d=new Date(); $('#clockDate').textContent=d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short',year:'numeric'}); $('#clockTime').textContent=d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}); }
setInterval(updateClock,1000); updateClock();

const viewMeta={dashboard:['Dashboard da Frota','Acompanhe lavagens semanais e inspeções mensais em uma única visão.'],novo:['Novo registro','Registre lavagem, checklist, evidências e responsável.'],frota:['Cadastro da Frota','Mantenha a base de veículos centralizada por placa.'],historico:['Histórico e rastreabilidade','Consulte, filtre e gere relatórios dos registros realizados.'],config:['Administração','Conexão Firebase, estrutura dos checklists e ambiente.']};
function go(view){
  currentView=view;
  $$('.view').forEach(v=>v.classList.remove('active'));
  $(`#view-${view}`)?.classList.add('active');
  $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  $('#pageTitle').textContent=viewMeta[view][0]; $('#pageSubtitle').textContent=viewMeta[view][1];
  renderCurrent(); window.scrollTo({top:0,behavior:'smooth'});
}
function renderCurrent(){
  if(!appReady)return;
  if(currentView==='dashboard')renderDashboard();
  if(currentView==='frota')renderFleet();
  if(currentView==='historico')renderHistory();
  if(currentView==='novo'){ populateVehicleSelect(); renderRecordForm(); }
  if(currentView==='config')renderConfig();
}
$$('.nav-item').forEach(b=>b.onclick=()=>go(b.dataset.view));
$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));

function populateDashboardFilters(preserve=true){
  const now=new Date(); const yPrev=$('#dashYear')?.value; const mPrev=$('#dashMonth')?.value;
  const ys=new Set([now.getFullYear()-1,now.getFullYear(),now.getFullYear()+1]); records().forEach(r=>r.competence&&ys.add(Number(r.competence.slice(0,4))));
  $('#dashYear').innerHTML=[...ys].sort().map(y=>`<option value="${y}">${y}</option>`).join('');
  $('#dashMonth').innerHTML=MONTHS.map((m,i)=>`<option value="${i}">${m}</option>`).join('');
  $('#dashYear').value=preserve&&yPrev?yPrev:String(now.getFullYear()); $('#dashMonth').value=preserve&&mPrev!==''?mPrev:String(now.getMonth());
  const modelPrev=$('#dashModel').value; const models=[...new Set(vehicles().map(v=>v.model).filter(Boolean))].sort();
  $('#dashModel').innerHTML='<option value="">Todos</option>'+models.map(m=>`<option>${escapeHtml(m)}</option>`).join(''); if(models.includes(modelPrev))$('#dashModel').value=modelPrev;
}
function filteredVehicles(){ const type=$('#dashType').value,model=$('#dashModel').value; return vehicles().filter(v=>v.status==='ativo'&&(!type||v.type===type)&&(!model||v.model===model)); }
function progressFor(v,type,y,m){ const comp=`${y}-${String(m+1).padStart(2,'0')}`; const rs=records().filter(r=>r.vehicleId===v.id&&r.type===type&&r.competence===comp); if(type==='wash'){const target=weeksInMonth(y,m);const done=new Set(rs.map(r=>Number(r.week))).size;return{done,target,pct:Math.min(100,done/target*100),rs}}const done=rs.length?1:0;return{done,target:1,pct:done?100:0,rs}; }
function progressStatus(p){ return p.pct>=100?'concluido':p.pct>0?'andamento':'pendente'; }
function renderDashboard(){
  populateDashboardFilters(true); populateVehicleSelect(); const y=Number($('#dashYear').value),m=Number($('#dashMonth').value),status=$('#dashStatus').value; let vs=filteredVehicles();
  if(status)vs=vs.filter(v=>progressStatus(progressFor(v,'wash',y,m))===status||progressStatus(progressFor(v,'check',y,m))===status);
  const comp=`${y}-${String(m+1).padStart(2,'0')}`; const rs=records().filter(r=>r.competence===comp&&vs.some(v=>v.id===r.vehicleId)); const wash=rs.filter(r=>r.type==='wash'),check=rs.filter(r=>r.type==='check');
  const ncs=rs.reduce((a,r)=>a+recordNCCount(r),0); const pendingWash=vs.filter(v=>progressFor(v,'wash',y,m).pct<100).length; const pendingCheck=vs.filter(v=>progressFor(v,'check',y,m).pct<100).length;
  $('#kpiGrid').innerHTML=[['Frota ativa',vs.length,'veículos no filtro'],['Lavagens no mês',wash.length,`${pendingWash} veículo(s) pendente(s)`],['Checklists no mês',check.length,`${pendingCheck} veículo(s) pendente(s)`],['Não conformidades',ncs,'itens marcados como NC'],['Registros totais',rs.length,MONTHS[m]+' / '+y]].map(x=>`<div class="card kpi"><span class="kpi-label">${x[0]}</span><div class="kpi-value">${x[1]}</div><span class="kpi-foot">${x[2]}</span></div>`).join('');
  renderProgressList('#washProgressList',vs,'wash',y,m); renderProgressList('#checkProgressList',vs,'check',y,m); renderTypeChart(wash,check); renderNC(rs);
}
function renderProgressList(sel,vs,type,y,m){ const el=$(sel); if(!vs.length){el.innerHTML='<div class="empty-state">Cadastre veículos para iniciar o acompanhamento.</div>';return} el.innerHTML=vs.map(v=>{const p=progressFor(v,type,y,m);const color=statusColor(p.pct);return `<div class="progress-row"><div class="progress-main"><div class="vehicle-icon">${v.type==='moto'?'🏍️':'🚐'}</div><div class="progress-name"><strong>${escapeHtml(v.model)}</strong><small>${escapeHtml(v.plate)} • ${escapeHtml(v.client||'Sem operação vinculada')}</small></div></div><div class="meter-wrap"><div class="mk-meter"><div class="mk-fill ${color}" style="height:${p.pct}%"></div></div><div class="meter-text"><strong>${p.done}/${p.target}</strong><small>${p.pct>=100?'Concluído':p.pct>0?'Em andamento':'Pendente'}</small></div></div></div>`}).join(''); }
function renderTypeChart(wash,check){ const data=[['Lavagem',wash.length],['Checklist',check.length]]; const max=Math.max(1,...data.map(x=>x[1])); $('#typeChart').innerHTML=data.map(([l,n])=>`<div class="bar-row"><strong>${l}</strong><div class="bar-track"><div class="bar-fill" style="width:${n/max*100}%"></div></div><span>${n}</span></div>`).join(''); }
function renderNC(rs){ const rows=[]; rs.forEach(r=>Object.entries(r.items||{}).forEach(([item,v])=>{if(v.status==='no')rows.push({r,item,note:v.note})})); $('#ncList').innerHTML=rows.length?rows.slice(0,8).map(x=>{const v=getVehicle(x.r.vehicleId);return `<div class="nc-item"><span><strong>${escapeHtml(v?.plate||'-')}</strong> — ${escapeHtml(x.item)}<br><small>${escapeHtml(x.note||'Sem observação')}</small></span><span>${formatDateTime(x.r.createdAt)}</span></div>`}).join(''):'<div class="empty-state">Nenhuma não conformidade encontrada nesta competência.</div>'; }
['dashYear','dashMonth','dashType','dashModel','dashStatus'].forEach(id=>$('#'+id).addEventListener('change',renderDashboard));
$('#clearFilters').onclick=()=>{populateDashboardFilters(false);$('#dashType').value='';$('#dashModel').value='';$('#dashStatus').value='';renderDashboard()};

function populateVehicleSelect(){ const list=vehicles().filter(v=>v.status==='ativo').sort((a,b)=>a.plate.localeCompare(b.plate)); $('#recordVehicle').innerHTML='<option value="">Selecione...</option>'+list.map(v=>`<option value="${v.id}">${escapeHtml(v.plate)} — ${escapeHtml(v.model)}</option>`).join(''); }
function renderRecordForm(){
  const type=$('#recordType').value; $('#weekField').classList.toggle('hidden',type!=='wash'); $('#photosArea').classList.toggle('hidden',type!=='wash'); $('#periodicityText').textContent=type==='wash'?'Lavagem: 1 registro por semana.':'Checklist/manutenção: 1 registro por mês.';
  const comp=$('#recordCompetence').value||currentCompetence(); $('#recordCompetence').value=comp; const [y,mm]=comp.split('-').map(Number); const target=weeksInMonth(y,mm-1); const oldWeek=$('#recordWeek').value; $('#recordWeek').innerHTML=Array.from({length:target},(_,i)=>`<option value="${i+1}">Semana ${i+1} de ${target}</option>`).join(''); if(oldWeek&&Number(oldWeek)<=target)$('#recordWeek').value=oldWeek;
  const v=getVehicle($('#recordVehicle').value); const groups=type==='wash'?washChecklist:(v?.type==='moto'?motoChecklist:carChecklist); $('#dynamicChecklist').innerHTML=groups.map(([title,items],gi)=>`<div class="check-section"><div class="check-section-title">${escapeHtml(title)}</div>${items.map((item,ii)=>checkRow(item,gi,ii)).join('')}</div>`).join(''); updateVehicleSide(); checkDuplicate();
}
function checkRow(item,gi,ii){ const k=`g${gi}i${ii}`; return `<div class="check-row" data-item="${escapeHtml(item)}"><div class="check-label"><strong>${escapeHtml(item)}</strong><small>Marque a condição verificada</small></div><div class="status-options"><input type="radio" id="${k}y" name="${k}" value="yes"><label class="status-yes" for="${k}y">✓ Sim</label><input type="radio" id="${k}n" name="${k}" value="no"><label class="status-no" for="${k}n">✕ Não</label><input type="radio" id="${k}a" name="${k}" value="na"><label class="status-na" for="${k}a">— N/A</label></div><div class="nc-note"><input type="text" placeholder="Descreva a não conformidade / ação necessária"></div></div>`; }
$('#dynamicChecklist').addEventListener('change',e=>{if(e.target.type==='radio'){const row=e.target.closest('.check-row');row.querySelector('.nc-note').classList.toggle('show',e.target.value==='no')}});
// Permite desmarcar a opção atual clicando novamente no mesmo botão.
$('#dynamicChecklist').addEventListener('click',e=>{
  const label=e.target.closest('.status-options label');
  if(!label)return;
  const input=document.getElementById(label.htmlFor);
  if(input?.checked){
    e.preventDefault();
    input.checked=false;
    const row=input.closest('.check-row');
    row?.querySelector('.nc-note')?.classList.remove('show');
    const note=row?.querySelector('.nc-note input');
    if(note)note.value='';
  }
});
function updateVehicleSide(){ const v=getVehicle($('#recordVehicle').value); const w=$('#mascotWrap'); if(!v){w.className='mascot-wrap empty';w.innerHTML='<span>Selecione um veículo</span>';$('#vehicleSummary').innerHTML='<p>Os dados do veículo aparecerão aqui automaticamente.</p>';return} w.className='mascot-wrap'; w.innerHTML=`<img src="assets/${v.type==='moto'?'tourzinho-moto.jpg':'tourzinho-carro.jpg'}" alt="Tourzinho ${v.type}">`; $('#vehicleSummary').innerHTML=`<h3>${escapeHtml(v.model)}</h3><p><strong>Placa:</strong> ${escapeHtml(v.plate)} • <strong>Marca:</strong> ${escapeHtml(v.brand)}</p><p><strong>Tipo:</strong> ${v.type==='moto'?'Motocicleta':'Carro / Utilitário'} • <strong>Ano:</strong> ${escapeHtml(v.year||'-')}</p><p><strong>Operação:</strong> ${escapeHtml(v.client||'Não vinculada')}</p>`; $('#recordKm').value=v.km||''; }
function checkDuplicate(){ const v=$('#recordVehicle').value,type=$('#recordType').value,comp=$('#recordCompetence').value,week=$('#recordWeek').value; const dup=records().find(r=>r.vehicleId===v&&r.type===type&&r.competence===comp&&(type!=='wash'||String(r.week)===String(week))); const box=$('#duplicateWarning'); if(dup){box.textContent=type==='wash'?'Já existe uma lavagem deste veículo registrada nesta semana. Um novo salvamento seria duplicado.':'Já existe um checklist deste veículo nesta competência. Um novo salvamento seria duplicado.';box.classList.remove('hidden')}else box.classList.add('hidden'); return !!dup; }
['recordType','recordVehicle','recordCompetence','recordWeek'].forEach(id=>$('#'+id).addEventListener('change',renderRecordForm));

async function fileToDataURL(file,max=900,quality=.58){
  if(!file)return null; const src=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file)});
  return await new Promise(resolve=>{const im=new Image();im.onload=()=>{let w=im.width,h=im.height;const sc=Math.min(1,max/Math.max(w,h));w=Math.round(w*sc);h=Math.round(h*sc);const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);resolve(c.toDataURL('image/jpeg',quality))};im.src=src});
}
async function previewPhotos(){ const ext=$('#photoExternal').files[0],inn=$('#photoInternal').files[0],arr=[]; if(ext)arr.push(await fileToDataURL(ext,650,.55)); if(inn)arr.push(await fileToDataURL(inn,650,.55)); $('#photoPreview').innerHTML=arr.map(s=>`<img src="${s}">`).join(''); }
$('#photoExternal').onchange=previewPhotos; $('#photoInternal').onchange=previewPhotos;

$('#recordForm').onsubmit=async e=>{
  e.preventDefault(); const type=$('#recordType').value,v=getVehicle($('#recordVehicle').value); if(!v)return toast('Selecione um veículo.','error'); if(checkDuplicate())return toast('Registro duplicado bloqueado.','error');
  const rows=$$('.check-row'),items={}; let missing=0; rows.forEach(row=>{const checked=row.querySelector('input[type=radio]:checked');if(!checked){missing++;return}const item=row.dataset.item;items[item]={status:checked.value,note:checked.value==='no'?row.querySelector('.nc-note input').value.trim():''}}); if(missing)return toast(`Faltam ${missing} item(ns) do checklist.`,'error');
  let photos={}; if(type==='wash'){const ext=$('#photoExternal').files[0],inn=$('#photoInternal').files[0];if(!ext||!inn)return toast('Anexe as duas fotos obrigatórias da lavagem.','error');photos.external=await fileToDataURL(ext);photos.internal=await fileToDataURL(inn);const size=(photos.external.length+photos.internal.length)*0.75;if(size>720000){photos.external=await fileToDataURL(ext,700,.48);photos.internal=await fileToDataURL(inn,700,.48)}}
  const now=new Date(), competence=$('#recordCompetence').value,week=type==='wash'?Number($('#recordWeek').value):null,code=type==='wash'?`LAV-${v.plate}-${competence.replace('-','')}-W${String(week).padStart(2,'0')}`:`CHK-${v.plate}-${competence.replace('-','')}`,id=recordDocId(type,v.plate,competence,week);
  const rec={id,code,type,vehicleId:v.id,vehiclePlate:v.plate,vehicleModel:v.model,km:Number($('#recordKm').value),responsible:$('#recordResponsible').value.trim()||userLabel(),competence,week,items,photos,notes:$('#recordNotes').value.trim(),createdAt:now.toISOString(),createdAtClient:now.toISOString(),createdBy:auth.currentUser.uid,createdByEmail:auth.currentUser.email||''};
  const collectionName=type==='wash'?'lavagens':'checklists', ref=db.collection(collectionName).doc(id), vehicleRef=db.collection('veiculos').doc(v.id);
  try{
    await db.runTransaction(async tx=>{const existing=await tx.get(ref);if(existing.exists)throw new Error('DUPLICATE');tx.set(ref,{...rec,createdAt:FieldValue.serverTimestamp()});tx.set(vehicleRef,{km:rec.km,updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});});
    toast(`Registro ${code} salvo no Firebase.`,'success'); playCompletionChime(); resetRecordForm(); go('historico');
  }catch(err){console.error(err);toast(err.message==='DUPLICATE'?'Este registro já existe no Firebase.':'Não foi possível salvar. Verifique a conexão e as regras do Firestore.','error')}
};
function resetRecordForm(){ const responsible=$('#recordResponsible').value||userLabel(); $('#recordForm').reset(); $('#recordResponsible').value=responsible; $('#recordCompetence').value=currentCompetence(); $('#photoPreview').innerHTML=''; renderRecordForm(); }
$('#resetRecord').onclick=resetRecordForm;

function renderFleet(){ const vs=[...vehicles()].sort((a,b)=>a.plate.localeCompare(b.plate)); $('#fleetList').innerHTML=vs.length?`<table class="data-table"><thead><tr><th>Placa</th><th>Veículo</th><th>Tipo</th><th>Operação</th><th>KM</th><th>Status</th><th></th></tr></thead><tbody>${vs.map(v=>`<tr><td><strong>${escapeHtml(v.plate)}</strong></td><td>${escapeHtml(v.brand)} ${escapeHtml(v.model)}</td><td>${v.type==='moto'?'Moto':'Carro/Util.'}</td><td>${escapeHtml(v.client||'-')}</td><td>${Number(v.km||0).toLocaleString('pt-BR')}</td><td><span class="badge ${v.status==='ativo'?'active':'inactive'}">${v.status}</span></td><td><div class="table-actions"><button class="btn btn-ghost btn-small" onclick="editVehicle('${v.id}')">Editar</button><button class="btn btn-ghost btn-small" onclick="vehicleTimeline('${v.id}')">Histórico</button></div></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum veículo cadastrado. Use “Cadastrar veículo” para iniciar.</div>'; }
function clearVehicleForm(){ $('#vehicleForm').reset(); $('#vehicleId').value=''; $('#vehicleStatus').value='ativo'; $('#vehicleType').value='carro'; $('#vehicleFormTitle').textContent='Novo veículo'; }
$('#newVehicleBtn').onclick=clearVehicleForm; $('#cancelVehicle').onclick=clearVehicleForm;
$('#vehicleForm').onsubmit=async e=>{
  e.preventDefault(); const id=$('#vehicleId').value||uid('VEI'),plate=$('#vehiclePlate').value.toUpperCase().replace(/[^A-Z0-9]/g,''); if(vehicles().some(v=>v.plate===plate&&v.id!==id))return toast('Já existe um veículo com esta placa.','error');
  const obj={id,plate,type:$('#vehicleType').value,brand:$('#vehicleBrand').value.trim(),model:$('#vehicleModel').value.trim(),year:$('#vehicleYear').value.trim(),fleetNumber:$('#vehicleFleetNumber').value.trim(),client:$('#vehicleClient').value.trim(),status:$('#vehicleStatus').value,km:Number($('#vehicleKm').value||0),notes:$('#vehicleNotes').value.trim(),updatedAtClient:new Date().toISOString(),updatedBy:auth.currentUser.uid};
  try{await db.collection('veiculos').doc(id).set({...obj,updatedAt:FieldValue.serverTimestamp()},{merge:true});toast('Veículo salvo no Firebase.','success');clearVehicleForm();}catch(err){console.error(err);toast('Não foi possível salvar o veículo.','error')}
};
window.editVehicle=id=>{const v=getVehicle(id);if(!v)return;Object.entries({vehicleId:v.id,vehiclePlate:v.plate,vehicleType:v.type,vehicleBrand:v.brand,vehicleModel:v.model,vehicleYear:v.year,vehicleFleetNumber:v.fleetNumber,vehicleClient:v.client,vehicleStatus:v.status,vehicleKm:v.km,vehicleNotes:v.notes}).forEach(([id,val])=>$('#'+id).value=val??'');$('#vehicleFormTitle').textContent=`Editar ${v.plate}`;$('#vehicleFormCard').scrollIntoView({behavior:'smooth'})};
window.vehicleTimeline=id=>{go('historico');const v=getVehicle(id);$('#historySearch').value=v?.plate||'';renderHistory()};

function renderHistory(){ const term=$('#historySearch').value.toLowerCase(),type=$('#historyType').value,month=$('#historyMonth').value,ncf=$('#historyNc').value; const rs=records().filter(r=>{const v=getVehicle(r.vehicleId)||{};const text=`${r.vehiclePlate} ${r.vehicleModel} ${v.brand||''}`.toLowerCase();const nc=recordNCCount(r)>0;return(!term||text.includes(term))&&(!type||r.type===type)&&(!month||r.competence===month)&&(!ncf||(ncf==='nc'?nc:!nc))}).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)); $('#historyTable').innerHTML=rs.length?`<table class="data-table"><thead><tr><th>Código</th><th>Data/hora</th><th>Tipo</th><th>Veículo</th><th>KM</th><th>Responsável</th><th>NC</th><th></th></tr></thead><tbody>${rs.map(r=>`<tr><td><strong>${escapeHtml(r.code)}</strong></td><td>${formatDateTime(r.createdAt)}</td><td>${r.type==='wash'?'Lavagem':'Checklist'}</td><td>${escapeHtml(r.vehiclePlate)} — ${escapeHtml(r.vehicleModel)}</td><td>${Number(r.km).toLocaleString('pt-BR')}</td><td>${escapeHtml(r.responsible)}</td><td><span class="badge ${recordNCCount(r)?'nc':'ok'}">${recordNCCount(r)}</span></td><td><button class="btn btn-ghost btn-small" onclick="openReport('${r.id}')">Ver / PDF</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum registro encontrado com os filtros informados.</div>'; }
['historySearch','historyType','historyMonth','historyNc'].forEach(id=>$('#'+id).addEventListener(id==='historySearch'?'input':'change',renderHistory));
window.openReport=id=>{const r=records().find(x=>x.id===id);if(!r)return;const v=getVehicle(r.vehicleId)||{},items=Object.entries(r.items||{});$('#modalContent').innerHTML=`<div class="report"><div class="report-header"><img src="assets/logo-transtour.png" alt="TransTour Logística" class="report-logo"><div><p class="eyebrow">TransTour Logística • Registro eletrônico</p><h2>${r.type==='wash'?'Checklist de Lavagem':'Checklist / Manutenção'}</h2></div></div><div class="report-meta"><div><small>Código</small><strong>${escapeHtml(r.code)}</strong></div><div><small>Veículo</small><strong>${escapeHtml(r.vehiclePlate)} — ${escapeHtml(r.vehicleModel)}</strong></div><div><small>Tipo</small><strong>${v.type==='moto'?'Motocicleta':'Carro / Utilitário'}</strong></div><div><small>KM</small><strong>${Number(r.km).toLocaleString('pt-BR')}</strong></div><div><small>Responsável</small><strong>${escapeHtml(r.responsible)}</strong></div><div><small>Data/hora</small><strong>${formatDateTime(r.createdAt)}</strong></div></div><div class="report-items">${items.map(([k,x])=>`<div class="report-item"><span>${escapeHtml(k)}${x.note?`<br><small>${escapeHtml(x.note)}</small>`:''}</span><strong>${x.status==='yes'?'SIM':x.status==='no'?'NÃO':'N/A'}</strong></div>`).join('')}</div>${r.notes?`<p class="report-notes"><strong>Observações:</strong> ${escapeHtml(r.notes)}</p>`:''}${r.photos?.external?`<div class="report-photos"><img src="${r.photos.external}"><img src="${r.photos.internal}"></div>`:''}<div class="report-signature"><span>Responsável pelo registro</span><strong>${escapeHtml(r.responsible)}</strong><small>${formatDateTime(r.createdAt)}</small></div><div class="report-actions"><button class="btn btn-primary" onclick="window.print()">Gerar / Imprimir PDF</button></div></div>`;$('#modal').classList.remove('hidden')};
$('#modalClose').onclick=()=>$('#modal').classList.add('hidden'); $('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))$('#modal').classList.add('hidden')});
$('#exportCsvBtn').onclick=()=>{const rs=records();if(!rs.length)return toast('Não há registros para exportar.');const rows=[['Código','Data','Tipo','Placa','Modelo','KM','Responsável','Competência','Semana','Não conformidades','Observações'],...rs.map(r=>[r.code,r.createdAt,r.type,r.vehiclePlate,r.vehicleModel,r.km,r.responsible,r.competence,r.week||'',recordNCCount(r),r.notes||''])];const csv='\ufeff'+rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(';')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='transtour_registros_frota.csv';a.click();URL.revokeObjectURL(a.href)};

function renderConfig(){
  $('#configStats').innerHTML=[['Carro',carChecklist.reduce((a,x)=>a+x[1].length,0)],['Moto',motoChecklist.reduce((a,x)=>a+x[1].length,0)],['Lavagem',washChecklist.reduce((a,x)=>a+x[1].length,0)]].map(([l,n])=>`<div class="config-stat"><strong>${n}</strong><span>${l}</span></div>`).join('');
  $('#firebaseInfo').innerHTML=`<div class="firebase-ok"><span class="status-dot"></span><div><strong>Firebase conectado</strong><small>Projeto: trans-tour-gestao-de-frota</small></div></div><div class="env-grid"><div><small>Usuário</small><strong>${escapeHtml(auth.currentUser?.email||'-')}</strong></div><div><small>Veículos</small><strong>${vehicles().length}</strong></div><div><small>Registros</small><strong>${records().length}</strong></div><div><small>Modo das fotos</small><strong>Firestore (homologação)</strong></div></div>`;
}

function subscribeData(){
  unsubscribers.forEach(fn=>fn()); unsubscribers=[];
  unsubscribers.push(db.collection('veiculos').onSnapshot(s=>{DATA.vehicles=s.docs.map(d=>normalizeDoc(d));afterDataChange();},firebaseError));
  unsubscribers.push(db.collection('lavagens').onSnapshot(s=>{const washes=s.docs.map(d=>normalizeDoc(d,'wash'));DATA.records=[...DATA.records.filter(r=>r.type!=='wash'),...washes];afterDataChange();},firebaseError));
  unsubscribers.push(db.collection('checklists').onSnapshot(s=>{const checks=s.docs.map(d=>normalizeDoc(d,'check'));DATA.records=[...DATA.records.filter(r=>r.type!=='check'),...checks];afterDataChange();},firebaseError));
}
function firebaseError(err){console.error(err);toast('Erro ao sincronizar com o Firebase. Confira as regras e a conexão.','error')}
function afterDataChange(){ if(!appReady){appReady=true;$('#loadingState')?.classList.add('hidden');} populateDashboardFilters(true);populateVehicleSelect();renderCurrent(); }

async function ensureUserProfile(user){
  const ref=db.collection('usuarios').doc(user.uid); const snap=await ref.get(); if(!snap.exists){await ref.set({email:user.email||'',nome:userLabel(),createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()})} else {await ref.set({email:user.email||'',updatedAt:FieldValue.serverTimestamp()},{merge:true})}
}
function showLogin(show){ $('#loginScreen').classList.toggle('hidden',!show); $('.app-shell').classList.toggle('auth-locked',show); }
$('#loginForm').onsubmit=async e=>{e.preventDefault();startAmbientMusic();const email=$('#loginEmail').value.trim(),password=$('#loginPassword').value;$('#loginError').textContent='';$('#loginBtn').disabled=true;try{await auth.signInWithEmailAndPassword(email,password)}catch(err){console.error(err);$('#loginError').textContent='E-mail ou senha inválidos, ou acesso não autorizado.'}finally{$('#loginBtn').disabled=false}};
$('#audioToggle').onclick=()=>setMusicEnabled(!musicEnabled);
$('#logoutBtn').onclick=()=>auth.signOut();

auth.onAuthStateChanged(async user=>{
  if(!user){DATA.vehicles=[];DATA.records=[];appReady=false;unsubscribers.forEach(fn=>fn());unsubscribers=[];stopAmbientMusic();showLogin(true);return}
  try{await ensureUserProfile(user)}catch(err){console.warn('Perfil não pôde ser atualizado:',err)}
  showLogin(false); $('#userEmail').textContent=user.email||'Usuário'; $('#recordResponsible').value=userLabel(); $('#recordCompetence').value=currentCompetence(); updateAudioButton(); startAmbientMusic(); subscribeData();
});

$('#recordCompetence').value=currentCompetence(); renderConfig();
