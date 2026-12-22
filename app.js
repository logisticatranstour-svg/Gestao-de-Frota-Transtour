const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const { auth, db, FieldValue } = window.ttFirebase;
const storage = window.ttEvidenceStorage;

const BOOTSTRAP_MASTER_EMAIL = 'roberto.cardoso@transtour.com.br';
const DATA = { vehicles: [], records: [], clients: [], users: [], preprofiles: [] };
const SNAP = { vehicles:{}, lavagens:{}, checklists:{} };
const SESSION = { profile:null };
let currentView = 'dashboard';
let dashboardQuickFilter = ''; // fleet | wash | check | nc | total
let dashboardPendingFilter = ''; // wash | check
let unsubscribers = [];
let appReady = false;
let vehicleFormOpen=false;

const ROLE_LABELS = {
  master:'Master', coordenacao:'Coordenação', supervisor:'Supervisor / Gestor',
  operador:'Operador / Inspetor', cliente:'Cliente', consulta:'Consulta', pendente:'Pendente'
};
const OPERATE_ROLES = ['master','coordenacao','supervisor','operador'];
const FLEET_ROLES = ['master','coordenacao'];

const MUSIC_PREF_KEY = 'transtour_frota_music_enabled';
const THEME_PREF_KEY = 'transtour_frota_theme';
const COMPACT_PREF_KEY = 'transtour_frota_compact';
const ambientAudio = $('#ambientAudio');
const MUSIC_PLAYLIST = ['assets/audio/gentle-talk.mp3','assets/audio/under-the-super-moon.mp3'];
let musicTrack = Number(localStorage.getItem('transtour_frota_music_track')||0) % MUSIC_PLAYLIST.length;
let musicEnabled = localStorage.getItem(MUSIC_PREF_KEY) !== 'off';
function loadMusicTrack(){ if(!ambientAudio)return; const src=MUSIC_PLAYLIST[musicTrack]; if(!ambientAudio.src.endsWith(src)){ambientAudio.src=src;ambientAudio.load()} }
function updateAudioButton(){ const btn=$('#audioToggle'); if(!btn)return; btn.textContent=musicEnabled?'🔊 Música':'🔇 Silenciado'; btn.setAttribute('aria-pressed',String(musicEnabled)); btn.title=musicEnabled?'Silenciar trilha ambiente':'Ativar trilha ambiente'; }
async function startAmbientMusic(){ if(!ambientAudio||!musicEnabled)return; loadMusicTrack(); ambientAudio.volume=.14; try{await ambientAudio.play()}catch(err){} }
function stopAmbientMusic(){ if(ambientAudio)ambientAudio.pause(); }
function setMusicEnabled(v){ musicEnabled=!!v; localStorage.setItem(MUSIC_PREF_KEY,musicEnabled?'on':'off'); updateAudioButton(); musicEnabled?startAmbientMusic():stopAmbientMusic(); }
ambientAudio?.addEventListener('ended',()=>{musicTrack=(musicTrack+1)%MUSIC_PLAYLIST.length;localStorage.setItem('transtour_frota_music_track',String(musicTrack));loadMusicTrack();startAmbientMusic()});
function applyDisplayPrefs(){const theme=localStorage.getItem(THEME_PREF_KEY)||'light',compact=localStorage.getItem(COMPACT_PREF_KEY)==='on';document.body.classList.toggle('dark-theme',theme==='dark');document.body.classList.toggle('compact-preview',compact);const tb=$('#themeToggle'),cb=$('#compactToggle');if(tb){tb.textContent=theme==='dark'?'☀️':'🌙';tb.title=theme==='dark'?'Usar tema claro':'Usar tema escuro'}if(cb){cb.textContent=compact?'🖥️':'📱';cb.title=compact?'Voltar à versão desktop':'Visualizar versão compacta/celular'}}
function toggleTheme(){localStorage.setItem(THEME_PREF_KEY,document.body.classList.contains('dark-theme')?'light':'dark');applyDisplayPrefs()}
function toggleCompact(){localStorage.setItem(COMPACT_PREF_KEY,document.body.classList.contains('compact-preview')?'off':'on');applyDisplayPrefs()}
function playCompletionChime(){ if(!musicEnabled)return; try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C(),now=ctx.currentTime;[523.25,659.25,783.99].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,now+i*.09);g.gain.exponentialRampToValueAtTime(.055,now+i*.09+.015);g.gain.exponentialRampToValueAtTime(.0001,now+i*.09+.16);o.connect(g);g.connect(ctx.destination);o.start(now+i*.09);o.stop(now+i*.09+.18)});setTimeout(()=>ctx.close().catch(()=>{}),700)}catch(err){} }
function armAmbientOnInteraction(){ if(!musicEnabled)return; const resume=()=>startAmbientMusic();document.addEventListener('pointerdown',resume,{once:true});document.addEventListener('keydown',resume,{once:true}); }
updateAudioButton(); armAmbientOnInteraction();

const MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const carChecklist=[
 ['Identificação e painel',['Nível de combustível','Luzes de advertência - painel','Extintor de incêndio','Banco (danos)','Tapetes','Rádio / multimídia','Alarme','Acendedor / tomada 12V','Documentos do veículo','Retirada de pertences pessoais','Antena','Rack']],
 ['Dianteira e laterais',['Pneus dianteiros','Calotas dianteiras','Vidros das portas','Faróis dianteiros','Faróis traseiros','Piscas dianteiras','Faróis de neblina']],
 ['Motor e níveis',['Abrir o capô e verificar os níveis','Fluido de freio','Líquido de arrefecimento','Fluido da direção hidráulica','Bateria - controle visual','Amortecedores','Palhetas','Portinhola do tanque de combustível']],
 ['Traseira e equipamentos',['Pneus traseiros','Calotas traseiras','Pastilhas de freio','Sensor de estacionamento','Ponteira do escapamento','Baú / compartimento de carga - danos internos','Estepe','Triângulo','Chave de roda','Macaco','Lanternas traseiras','Piscas traseiras']]
];
const motoChecklist=[
 ['Painel e comandos',['Nível de combustível','Luzes de advertência - painel','Buzina','Comandos do guidão','Chave / ignição','Documentos do veículo']],
 ['Segurança e iluminação',['Farol dianteiro','Lanterna traseira','Luz de freio','Piscas dianteiros','Piscas traseiros','Retrovisores','Pneus','Rodas / aros']],
 ['Mecânica',['Freio dianteiro','Freio traseiro','Nível de óleo','Corrente / transmissão','Tensão e lubrificação da corrente','Suspensão dianteira','Suspensão traseira','Bateria - controle visual','Vazamentos aparentes']],
 ['Estrutura e operação',['Banco','Carenagens','Descanso lateral / central','Baú / bagageiro','Fixação do baú','Placa e lacre','Estado geral / avarias']]
];
const washChecklist=[
 ['Serviço de lavagem',['Lavagem simples','Lavagem a seco','Lavagem com cera','Vitrificação','Espelhamento','Cristalização do vidro','Limpeza técnica do motor','Higienização','Impermeabilização']],
 ['Inspeção externa',['Pneus dianteiros','Calotas dianteiras','Vidros das portas','Recuperação do farol','Faróis traseiros','Manchas da pintura','Riscos detectáveis','Faróis dianteiros','Para-brisa dianteiro','Para-brisa traseiro','Retrovisores']],
 ['Inspeção interna e traseira',['Bancos','Pneus traseiros','Calotas traseiras','Farol de milha','Painel','Baú / compartimento de carga','Teto','Estepe','Triângulo','Chave de roda','Macaco','Lanternas traseiras','Piscas traseiras']]
];

function vehicles(){return DATA.vehicles}
function records(){return DATA.records}
function clients(){return DATA.clients}
function role(){return SESSION.profile?.role||'pendente'}
function isMaster(){return role()==='master'}
function canOperate(){return OPERATE_ROLES.includes(role())}
function canManageFleet(){return FLEET_ROLES.includes(role())}
function allowedClientIds(){return isMaster()?clients().map(c=>c.id):(SESSION.profile?.clientesPermitidos||[])}
function clientName(id){return clients().find(c=>c.id===id)?.name||id||'Sem cliente'}
function uid(prefix='ID'){return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`}
function slugify(v=''){return String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)}
function formatDateTime(iso){const d=new Date(iso);return Number.isNaN(d.getTime())?'-':d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}
function weeksInMonth(y,m){return Math.ceil(new Date(y,m+1,0).getDate()/7)}
function currentCompetence(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`}
function escapeHtml(v=''){return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]))}
function toast(msg,kind=''){const t=$('#toast');t.textContent=msg;t.className=`toast show ${kind}`;clearTimeout(window.__toast);window.__toast=setTimeout(()=>t.classList.remove('show'),3600)}
function statusColor(p){if(p>=100)return'green';if(p>33)return'yellow';return'red'}
function recordNCCount(r){return Object.values(r.items||{}).filter(v=>v.status==='no').length}
function getVehicle(id){return vehicles().find(v=>v.id===id)}
function userLabel(){const u=auth.currentUser;if(!u)return'';return SESSION.profile?.nome||u.displayName||(u.email||'').split('@')[0].replace(/[._-]+/g,' ')}
function normalizeDoc(doc,type){const d=doc.data()||{};let createdAt=d.createdAt;if(createdAt?.toDate)createdAt=createdAt.toDate().toISOString();if(!createdAt)createdAt=d.createdAtClient||d.updatedAtClient||new Date().toISOString();return{...d,id:d.id||doc.id,type:d.type||type,createdAt}}
function recordDocId(type,plate,competence,week){const base=String(plate).replace(/[^A-Z0-9]/gi,'').toUpperCase(),comp=String(competence).replace('-','');return type==='wash'?`LAV_${base}_${comp}_W${String(week).padStart(2,'0')}`:`CHK_${base}_${comp}`}
function selectedDashboardClient(){return $('#dashClient')?.value||''}

function updateClock(){const d=new Date();$('#clockDate').textContent=d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short',year:'numeric'});$('#clockTime').textContent=d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
setInterval(updateClock,1000);updateClock();

const viewMeta={dashboard:['Dashboard da Frota','Acompanhe lavagens semanais e inspeções mensais em uma única visão.'],novo:['Novo registro','Registre lavagem, checklist, fotos e responsável.'],frota:['Cadastro da Frota','Mantenha a base de veículos centralizada por placa e cliente.'],historico:['Histórico e rastreabilidade','Consulte registros, evidências e relatórios da operação.'],config:['Administração','Clientes, perfis, segurança e ambiente.']};
function viewAllowed(view){if(view==='novo')return canOperate();if(view==='config')return isMaster();return true}
function go(view){if(!viewAllowed(view))view='dashboard';currentView=view;$$('.view').forEach(v=>v.classList.remove('active'));$(`#view-${view}`)?.classList.add('active');$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$('#pageTitle').textContent=viewMeta[view][0];$('#pageSubtitle').textContent=viewMeta[view][1];renderCurrent();window.scrollTo({top:0,behavior:'smooth'})}
function renderCurrent(){if(!appReady)return;if(currentView==='dashboard')renderDashboard();if(currentView==='frota')renderFleet();if(currentView==='historico')renderHistory();if(currentView==='novo'){populateVehicleSelect();renderRecordForm()}if(currentView==='config')renderConfig()}
$$('.nav-item').forEach(b=>b.onclick=()=>go(b.dataset.view));$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));

function applyPermissionsUI(){
  const r=role();
  $$('.nav-item[data-view="novo"], [data-go="novo"]').forEach(el=>el.classList.toggle('hidden',!canOperate()));
  $$('.nav-item[data-view="config"]').forEach(el=>el.classList.toggle('hidden',!isMaster()));
  $('#newVehicleBtn')?.classList.toggle('hidden',!canManageFleet());
  $('#vehicleFormCard')?.classList.toggle('hidden',!canManageFleet()||!vehicleFormOpen);
  $('#exportCsvBtn')?.classList.toggle('hidden',r==='cliente');
  $('#userRole').textContent=ROLE_LABELS[r]||r;
  const names=isMaster()?['Todas as operações']:(SESSION.profile?.clientesPermitidos||[]).map(clientName);
  $('#userScope').textContent=names.join(' • ')||'Sem operação vinculada';
  $('#dashClientField').classList.toggle('hidden',r==='cliente' && (SESSION.profile?.clientesPermitidos||[]).length===1);
  const footer=$('.sidebar-footer'); if(footer){ const strong=footer.querySelector('strong'), small=footer.querySelector('small'); if(isMaster()){ if(strong)strong.textContent='Firebase online'; if(small)small.textContent='Sincronização em nuvem'; } else { if(strong)strong.textContent='Sincronização em nuvem'; if(small)small.textContent=''; footer.classList.add('cloud-simple'); } }
}

function populateClientControls(){
  const permitted=isMaster()?clients():clients().filter(c=>(SESSION.profile?.clientesPermitidos||[]).includes(c.id));
  const prev=$('#dashClient')?.value||'';
  if($('#dashClient')){
    const allLabel=isMaster()?'Todos os clientes':'Todos permitidos';
    $('#dashClient').innerHTML=`<option value="">${allLabel}</option>`+permitted.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if(permitted.some(c=>c.id===prev))$('#dashClient').value=prev;
    if(role()==='cliente'&&permitted.length===1)$('#dashClient').value=permitted[0].id;
  }
  if($('#vehicleClient')){
    const old=$('#vehicleClient').value;
    $('#vehicleClient').innerHTML='<option value="">Selecione...</option>'+permitted.filter(c=>c.status!=='inativo').map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if(permitted.some(c=>c.id===old))$('#vehicleClient').value=old;
  }
  if($('#profileClients')){
    $('#profileClients').innerHTML=clients().filter(c=>c.status!=='inativo').map(c=>`<label class="client-check"><input type="checkbox" value="${c.id}"><span>${escapeHtml(c.name)}</span></label>`).join('')||'<span class="muted">Cadastre clientes antes de criar perfis.</span>';
  }
}

function populateDashboardFilters(preserve=true){
  populateClientControls();const now=new Date(),yPrev=$('#dashYear')?.value,mPrev=$('#dashMonth')?.value;
  const ys=new Set([now.getFullYear()-1,now.getFullYear(),now.getFullYear()+1]);records().forEach(r=>r.competence&&ys.add(Number(r.competence.slice(0,4))));
  $('#dashYear').innerHTML=[...ys].sort().map(y=>`<option value="${y}">${y}</option>`).join('');
  $('#dashMonth').innerHTML=MONTHS.map((m,i)=>`<option value="${i}">${m}</option>`).join('');
  $('#dashYear').value=preserve&&yPrev?yPrev:String(now.getFullYear());$('#dashMonth').value=preserve&&mPrev!==''?mPrev:String(now.getMonth());
  const modelPrev=$('#dashModel').value,selectedClient=selectedDashboardClient();
  const models=[...new Set(vehicles().filter(v=>!selectedClient||v.clientId===selectedClient).map(v=>v.model).filter(Boolean))].sort();
  $('#dashModel').innerHTML='<option value="">Todos</option>'+models.map(m=>`<option>${escapeHtml(m)}</option>`).join('');if(models.includes(modelPrev))$('#dashModel').value=modelPrev;
}
function filteredVehicles(){const type=$('#dashType').value,model=$('#dashModel').value,clientId=selectedDashboardClient();return vehicles().filter(v=>v.status==='ativo'&&(!clientId||v.clientId===clientId)&&(!type||v.type===type)&&(!model||v.model===model))}
function progressFor(v,type,y,m){const comp=`${y}-${String(m+1).padStart(2,'0')}`,rs=records().filter(r=>r.vehicleId===v.id&&r.type===type&&r.competence===comp);if(type==='wash'){const target=weeksInMonth(y,m),done=new Set(rs.map(r=>Number(r.week))).size;return{done,target,pct:Math.min(100,done/target*100),rs}}const done=rs.length?1:0;return{done,target:1,pct:done?100:0,rs}}
function progressStatus(p){return p.pct>=100?'concluido':p.pct>0?'andamento':'pendente'}
function renderDashboard(){
  populateDashboardFilters(true);populateVehicleSelect();const y=Number($('#dashYear').value),m=Number($('#dashMonth').value),status=$('#dashStatus').value;let vs=filteredVehicles();
  if(status)vs=vs.filter(v=>progressStatus(progressFor(v,'wash',y,m))===status||progressStatus(progressFor(v,'check',y,m))===status);
  const comp=`${y}-${String(m+1).padStart(2,'0')}`,rs=records().filter(r=>r.competence===comp&&vs.some(v=>v.id===r.vehicleId)),wash=rs.filter(r=>r.type==='wash'),check=rs.filter(r=>r.type==='check');
  const ncs=rs.reduce((a,r)=>a+recordNCCount(r),0),pendingWash=vs.filter(v=>progressFor(v,'wash',y,m).pct<100).length,pendingCheck=vs.filter(v=>progressFor(v,'check',y,m).pct<100).length;
  const cards=[
    {key:'fleet',label:'Frota ativa',value:vs.length,foot:'veículos no filtro'},
    {key:'wash',label:'Lavagens no mês',value:wash.length,foot:`${pendingWash} veículo(s) pendente(s)`,pending:'wash'},
    {key:'check',label:'Checklists no mês',value:check.length,foot:`${pendingCheck} veículo(s) pendente(s)`,pending:'check'},
    {key:'nc',label:'Não conformidades',value:ncs,foot:'itens marcados como NC'},
    {key:'total',label:'Registros totais',value:rs.length,foot:MONTHS[m]+' / '+y}
  ];
  $('#kpiGrid').innerHTML=cards.map(x=>`<div class="card kpi kpi-clickable ${dashboardQuickFilter===x.key&&!dashboardPendingFilter?'active-filter':''}" data-kpi="${x.key}" role="button" tabindex="0" aria-pressed="${dashboardQuickFilter===x.key&&!dashboardPendingFilter}"><span class="kpi-label">${x.label}</span><div class="kpi-value">${x.value}</div><span class="kpi-foot ${x.pending?'kpi-pending':''}" ${x.pending?`data-pending="${x.pending}" role="button" tabindex="0"`:''}>${x.foot}</span></div>`).join('');
  renderDashboardDetail(vs,rs,wash,check,y,m);
  renderProgressList('#washProgressList',vs,'wash',y,m);renderProgressList('#checkProgressList',vs,'check',y,m);renderTypeChart(wash,check);renderNC(rs);
}

function setDashboardQuickFilter(key){
  dashboardPendingFilter='';dashboardQuickFilter=dashboardQuickFilter===key?'':key;renderDashboard();
}
function setDashboardPendingFilter(type){
  dashboardQuickFilter='';dashboardPendingFilter=dashboardPendingFilter===type?'':type;renderDashboard();
}
function renderDashboardDetail(vs,rs,wash,check,y,m){
  const box=$('#dashboardDetail');if(!box)return;
  let title='Visão consolidada',subtitle='Clique em um indicador acima para detalhar os dados.',html='';
  if(dashboardPendingFilter){
    const type=dashboardPendingFilter;const pending=vs.filter(v=>progressFor(v,type,y,m).pct<100);
    title=type==='wash'?'Veículos com lavagem pendente':'Veículos com checklist pendente';
    subtitle=`${pending.length} veículo(s) ainda não atingiram a meta de ${MONTHS[m]} / ${y}.`;
    html=pending.length?`<div class="quick-detail-grid">${pending.map(v=>{const p=progressFor(v,type,y,m);return`<div class="quick-detail-item"><div><strong>${escapeHtml(v.plate)}</strong><span>${escapeHtml(v.model)} • ${escapeHtml(v.clientName||clientName(v.clientId))}</span></div><span class="badge ${p.pct?'inactive':'nc'}">${p.done}/${p.target}</span></div>`}).join('')}</div>`:'<div class="empty-state">Nenhuma pendência encontrada. Meta cumprida para todos os veículos do filtro.</div>';
  } else if(dashboardQuickFilter==='fleet'){
    title='Frota ativa no filtro';subtitle=`${vs.length} veículo(s) no escopo selecionado.`;
    html=vs.length?`<div class="quick-detail-grid">${vs.map(v=>`<div class="quick-detail-item"><div><strong>${escapeHtml(v.plate)}</strong><span>${escapeHtml(v.model)} • ${escapeHtml(v.clientName||clientName(v.clientId))}</span></div><span class="badge active">Ativo</span></div>`).join('')}</div>`:'<div class="empty-state">Nenhum veículo encontrado.</div>';
  } else if(['wash','check','total'].includes(dashboardQuickFilter)){
    const list=dashboardQuickFilter==='wash'?wash:dashboardQuickFilter==='check'?check:rs;
    title=dashboardQuickFilter==='wash'?'Lavagens realizadas':dashboardQuickFilter==='check'?'Checklists realizados':'Registros do período';subtitle=`${list.length} registro(s) conforme os filtros superiores.`;
    html=list.length?`<div class="quick-detail-grid">${list.slice().sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)).map(r=>{const v=getVehicle(r.vehicleId);return`<div class="quick-detail-item quick-record" data-record-id="${r.id}"><div><strong>${escapeHtml(v?.plate||'-')}</strong><span>${r.type==='wash'?'Lavagem':'Checklist / manutenção'} • ${escapeHtml(v?.model||'-')} • ${formatDateTime(r.createdAt)}</span></div><button class="btn btn-ghost btn-small" type="button" data-open-record="${r.id}" onclick="window.openReport(\'${r.id}\')">Ver</button></div>`}).join('')}</div>`:'<div class="empty-state">Nenhum registro encontrado.</div>';
  } else if(dashboardQuickFilter==='nc'){
    const rows=[];rs.forEach(r=>Object.entries(r.items||{}).forEach(([item,v])=>{if(v.status==='no')rows.push({r,item,note:v.note})}));title='Não conformidades do período';subtitle=`${rows.length} item(ns) marcado(s) como não conforme.`;
    html=rows.length?`<div class="quick-detail-grid">${rows.map(x=>{const v=getVehicle(x.r.vehicleId);return`<div class="quick-detail-item"><div><strong>${escapeHtml(v?.plate||'-')} — ${escapeHtml(x.item)}</strong><span>${escapeHtml(x.note||'Sem observação')} • ${formatDateTime(x.r.createdAt)}</span></div><span class="badge nc">NC</span></div>`}).join('')}</div>`:'<div class="empty-state">Nenhuma não conformidade encontrada.</div>';
  }
  box.classList.toggle('hidden',!dashboardQuickFilter&&!dashboardPendingFilter);
  if(!box.classList.contains('hidden'))box.innerHTML=`<div class="section-head quick-detail-head"><div><p class="eyebrow">Filtro rápido</p><h2>${title}</h2><p class="muted quick-detail-subtitle">${subtitle}</p></div><button class="btn btn-ghost btn-small" id="clearQuickFilter" type="button">Remover filtro</button></div>${html}`;
}
$('#kpiGrid')?.addEventListener('click',e=>{const pending=e.target.closest('[data-pending]');if(pending){e.stopPropagation();setDashboardPendingFilter(pending.dataset.pending);return}const card=e.target.closest('[data-kpi]');if(card)setDashboardQuickFilter(card.dataset.kpi)});
$('#kpiGrid')?.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const pending=e.target.closest('[data-pending]');if(pending){e.preventDefault();setDashboardPendingFilter(pending.dataset.pending);return}const card=e.target.closest('[data-kpi]');if(card){e.preventDefault();setDashboardQuickFilter(card.dataset.kpi)}});
$('#dashboardDetail')?.addEventListener('click',e=>{if(e.target.closest('#clearQuickFilter')){dashboardQuickFilter='';dashboardPendingFilter='';renderDashboard();return}const btn=e.target.closest('[data-open-record]');if(btn){e.preventDefault();e.stopPropagation();window.openReport(btn.dataset.openRecord)}});

function renderProgressList(sel,vs,type,y,m){const el=$(sel);if(!vs.length){el.innerHTML='<div class="empty-state">Nenhum veículo disponível neste escopo.</div>';return}el.innerHTML=vs.map(v=>{const p=progressFor(v,type,y,m),color=statusColor(p.pct);return`<div class="progress-row progress-clickable" data-progress-vehicle="${v.id}" data-progress-type="${type}" data-progress-year="${y}" data-progress-month="${m}" title="Clique para ver os detalhes"><div class="progress-main"><div class="vehicle-icon">${v.type==='moto'?'🏍️':'🚐'}</div><div class="progress-name"><strong>${escapeHtml(v.model)}</strong><small>${escapeHtml(v.plate)} • ${escapeHtml(v.clientName||v.client||clientName(v.clientId))}</small></div></div><div class="meter-wrap"><div class="mk-meter"><div class="mk-fill ${color}" style="height:${p.pct}%"></div></div><div class="meter-text"><strong>${p.done}/${p.target}</strong><small>${p.pct>=100?'Concluído':p.pct>0?'Em andamento':'Pendente'}</small></div></div></div>`}).join('')}
function renderTypeChart(wash,check){const data=[['Lavagem',wash.length,'wash'],['Checklist',check.length,'check']],max=Math.max(1,...data.map(x=>x[1]));$('#typeChart').innerHTML=data.map(([l,n,key])=>`<div class="bar-row bar-clickable" data-chart-filter="${key}" title="Filtrar ${l.toLowerCase()}"><strong>${l}</strong><div class="bar-track"><div class="bar-fill" style="width:${n/max*100}%"></div></div><span>${n}</span></div>`).join('')}
function renderNC(rs){const rows=[];rs.forEach(r=>Object.entries(r.items||{}).forEach(([item,v])=>{if(v.status==='no')rows.push({r,item,note:v.note})}));$('#ncList').innerHTML=rows.length?rows.slice(0,8).map(x=>{const v=getVehicle(x.r.vehicleId);return`<div class="nc-item"><span><strong>${escapeHtml(v?.plate||'-')}</strong> — ${escapeHtml(x.item)}<br><small>${escapeHtml(x.note||'Sem observação')}</small></span><span>${formatDateTime(x.r.createdAt)}</span></div>`}).join(''):'<div class="empty-state">Nenhuma não conformidade encontrada nesta competência.</div>'}
$('#washProgressList')?.addEventListener('click',e=>openProgressDetail(e));
$('#checkProgressList')?.addEventListener('click',e=>openProgressDetail(e));
function openProgressDetail(e){const row=e.target.closest('[data-progress-vehicle]');if(!row)return;const v=getVehicle(row.dataset.progressVehicle),type=row.dataset.progressType,y=Number(row.dataset.progressYear),m=Number(row.dataset.progressMonth),p=progressFor(v,type,y,m),box=$('#dashboardDetail');const missing=type==='wash'?Array.from({length:p.target},(_,i)=>i+1).filter(w=>!p.rs.some(r=>Number(r.week)===w)):p.done?[]:['Checklist mensal'];box.classList.remove('hidden');box.innerHTML=`<div class="section-head quick-detail-head"><div><p class="eyebrow">Detalhes do veículo</p><h2>${escapeHtml(v.plate)} — ${escapeHtml(v.model)}</h2><p class="muted">${escapeHtml(v.clientName||clientName(v.clientId))} • ${type==='wash'?'Lavagem semanal':'Checklist mensal'} • ${MONTHS[m]} / ${y}</p></div><button class="btn btn-ghost btn-small" id="clearQuickFilter" type="button">Fechar</button></div><div class="vehicle-detail-summary"><div><small>Realizado</small><strong>${p.done}/${p.target}</strong></div><div><small>Status</small><strong>${p.pct>=100?'Concluído':p.pct>0?'Em andamento':'Pendente'}</strong></div><div><small>Último KM</small><strong>${Number(v.km||0).toLocaleString('pt-BR')}</strong></div></div>${missing.length?`<div class="pending-box"><strong>Falta cumprir:</strong> ${missing.map(x=>typeof x==='number'?`Semana ${x}`:x).join(' • ')}</div>`:'<div class="access-readonly">Meta concluída para o período.</div>'}<div class="quick-detail-grid">${p.rs.length?p.rs.map(r=>`<div class="quick-detail-item"><div><strong>${escapeHtml(r.code)}</strong><span>${formatDateTime(r.createdAt)} • ${escapeHtml(r.driver||r.responsible||'-')}</span></div><button class="btn btn-ghost btn-small" data-open-record="${r.id}" onclick="window.openReport(\'${r.id}\')">Ver</button></div>`).join(''):'<div class="empty-state">Nenhum registro realizado neste período.</div>'}</div>`;box.scrollIntoView({behavior:'smooth',block:'start'});}
$('#typeChart')?.addEventListener('click',e=>{const row=e.target.closest('[data-chart-filter]');if(row)setDashboardQuickFilter(row.dataset.chartFilter)});
['dashClient','dashYear','dashMonth','dashType','dashModel','dashStatus'].forEach(id=>$('#'+id)?.addEventListener('change',renderDashboard));
$('#clearFilters').onclick=()=>{dashboardQuickFilter='';dashboardPendingFilter='';populateDashboardFilters(false);$('#dashClient').value=role()==='cliente'&&allowedClientIds().length===1?allowedClientIds()[0]:'';$('#dashType').value='';$('#dashModel').value='';$('#dashStatus').value='';renderDashboard()};

function populateVehicleSelect(){const list=vehicles().filter(v=>v.status==='ativo').sort((a,b)=>a.plate.localeCompare(b.plate));$('#recordVehicle').innerHTML='<option value="">Selecione...</option>'+list.map(v=>`<option value="${v.id}">${escapeHtml(v.plate)} — ${escapeHtml(v.model)} • ${escapeHtml(v.clientName||clientName(v.clientId))}</option>`).join('')}
function renderRecordForm(){
  if(!canOperate())return go('dashboard');
  const type=$('#recordType').value;$('#weekField').classList.toggle('hidden',type!=='wash');$('#periodicityText').textContent=type==='wash'?'Lavagem: 1 registro por semana.':'Checklist/manutenção: 1 registro por mês.';
  $('#photoAreaTitle').textContent=type==='wash'?'Fotos da lavagem':'Fotos da manutenção / inspeção';$('#photoRule').textContent='2 obrigatórias';
  $('#photoOneTitle').textContent=type==='wash'?'Foto externa *':'Foto 1 *';$('#photoOneHelp').textContent=type==='wash'?'Frente/lateral do veículo após lavagem':'Evidência da condição, manutenção ou item inspecionado';
  $('#photoTwoTitle').textContent=type==='wash'?'Foto interna *':'Foto 2 *';$('#photoTwoHelp').textContent=type==='wash'?'Cabine/compartimento interno após limpeza':'Segunda evidência da manutenção ou inspeção';
  const comp=$('#recordCompetence').value||currentCompetence();$('#recordCompetence').value=comp;const [y,mm]=comp.split('-').map(Number),target=weeksInMonth(y,mm-1),oldWeek=$('#recordWeek').value;$('#recordWeek').innerHTML=Array.from({length:target},(_,i)=>`<option value="${i+1}">Semana ${i+1} de ${target}</option>`).join('');if(oldWeek&&Number(oldWeek)<=target)$('#recordWeek').value=oldWeek;
  const v=getVehicle($('#recordVehicle').value),groups=type==='wash'?washChecklist:(v?.type==='moto'?motoChecklist:carChecklist);$('#dynamicChecklist').innerHTML=groups.map(([title,items],gi)=>`<div class="check-section"><div class="check-section-title">${escapeHtml(title)}</div>${items.map((item,ii)=>checkRow(item,gi,ii)).join('')}</div>`).join('');updateVehicleSide();checkDuplicate();
}
function checkRow(item,gi,ii){const k=`g${gi}i${ii}`;return`<div class="check-row" data-item="${escapeHtml(item)}"><div class="check-label"><strong>${escapeHtml(item)}</strong><small>Marque a condição verificada</small></div><div class="status-options"><input type="radio" id="${k}y" name="${k}" value="yes"><label class="status-yes" for="${k}y">✓ Sim</label><input type="radio" id="${k}n" name="${k}" value="no"><label class="status-no" for="${k}n">✕ Não</label><input type="radio" id="${k}a" name="${k}" value="na"><label class="status-na" for="${k}a">— N/A</label></div><div class="nc-note"><input type="text" placeholder="Descreva a não conformidade / ação necessária"></div></div>`}
$('#dynamicChecklist').addEventListener('change',e=>{if(e.target.type==='radio'){const row=e.target.closest('.check-row');row.querySelector('.nc-note').classList.toggle('show',e.target.value==='no')}});
$('#dynamicChecklist').addEventListener('click',e=>{const label=e.target.closest('.status-options label');if(!label)return;const input=document.getElementById(label.htmlFor);if(input?.checked){e.preventDefault();input.checked=false;const row=input.closest('.check-row');row?.querySelector('.nc-note')?.classList.remove('show');const note=row?.querySelector('.nc-note input');if(note)note.value=''}});
function updateVehicleSide(){const v=getVehicle($('#recordVehicle').value),w=$('#mascotWrap');if(!v){w.className='mascot-wrap empty';w.innerHTML='<span>Selecione um veículo</span>';$('#vehicleSummary').innerHTML='<p>Os dados do veículo aparecerão aqui automaticamente.</p>';return}w.className='mascot-wrap';w.innerHTML=`<img src="assets/${v.type==='moto'?'tourzinho-moto.jpg':'tourzinho-carro.jpg'}" alt="Tourzinho ${v.type}">`;$('#vehicleSummary').innerHTML=`<h3>${escapeHtml(v.model)}</h3><p><strong>Placa:</strong> ${escapeHtml(v.plate)} • <strong>Marca:</strong> ${escapeHtml(v.brand)}</p><p><strong>Tipo:</strong> ${v.type==='moto'?'Motocicleta':'Carro / Utilitário'} • <strong>Ano:</strong> ${escapeHtml(v.year||'-')}</p><p><strong>Operação:</strong> ${escapeHtml(v.clientName||v.client||clientName(v.clientId))}</p><p><strong>Último KM:</strong> ${Number(v.km||0).toLocaleString('pt-BR')}</p>`;const km=$('#recordKm');km.value='';km.min=Number(v.km||0)+1;km.placeholder=`Maior que ${Number(v.km||0).toLocaleString('pt-BR')}`;}
function checkDuplicate(){const v=$('#recordVehicle').value,type=$('#recordType').value,comp=$('#recordCompetence').value,week=$('#recordWeek').value,dup=records().find(r=>r.vehicleId===v&&r.type===type&&r.competence===comp&&(type!=='wash'||String(r.week)===String(week))),box=$('#duplicateWarning');if(dup){box.textContent=type==='wash'?'Já existe uma lavagem deste veículo registrada nesta semana.':'Já existe um checklist deste veículo nesta competência.';box.classList.remove('hidden')}else box.classList.add('hidden');return!!dup}
['recordType','recordVehicle','recordCompetence','recordWeek'].forEach(id=>$('#'+id).addEventListener('change',renderRecordForm));

async function previewPhotos(){const arr=[];for(const id of ['photoOne','photoTwo']){const f=$('#'+id).files[0];if(f)arr.push({id,src:await storage.compressImage(f,650,.55)})}$('#photoPreview').innerHTML=arr.map(x=>`<div class="photo-preview-card"><img src="${x.src}"><button type="button" class="photo-remove" data-clear-photo="${x.id}" title="Excluir esta foto">×</button></div>`).join('')}
function clearPhotoInput(id){const input=$('#'+id);if(input){input.value='';previewPhotos()}}
$('#photoPreview').addEventListener('click',e=>{const b=e.target.closest('[data-clear-photo]');if(b)clearPhotoInput(b.dataset.clearPhoto)});
$('#photoOne').onchange=previewPhotos;$('#photoTwo').onchange=previewPhotos;
async function uploadRecordPhotos(type,v,id,competence){
  const f1=$('#photoOne').files[0],f2=$('#photoTwo').files[0];
  if(!f1||!f2)throw new Error('PHOTOS_REQUIRED');
  const meta={clientId:v.clientId,clientName:v.clientName||clientName(v.clientId),plate:v.plate,competence,recordType:type==='wash'?'lavagem':'manutencao',recordId:id};
  const out={};
  if(f1)out.one=await storage.upload(f1,{...meta,fileName:`${id}-foto-1.jpg`});
  if(f2)out.two=await storage.upload(f2,{...meta,fileName:`${id}-foto-2.jpg`});
  return out;
}

let signatureDirty=false;
function setupSignaturePad(){
  const canvas=$('#signaturePad');if(!canvas)return;
  const ctx=canvas.getContext('2d',{alpha:true});let drawing=false,last=null,initialized=false;
  const configure=()=>{ctx.lineWidth=2.8;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#0b294d';ctx.fillStyle='#0b294d'};
  const fit=(force=false)=>{const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;const ratio=Math.max(1,window.devicePixelRatio||1),w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);if(!force&&initialized&&canvas.width===w&&canvas.height===h)return;let old=null;if(initialized&&signatureDirty){try{old=canvas.toDataURL('image/png')}catch(_){}}canvas.width=w;canvas.height=h;ctx.setTransform(ratio,0,0,ratio,0,0);configure();initialized=true;if(old){const im=new Image();im.onload=()=>{ctx.drawImage(im,0,0,rect.width,rect.height);configure()};im.src=old}};
  const point=e=>{const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  const start=e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();fit();drawing=true;signatureDirty=true;last=point(e);try{canvas.setPointerCapture(e.pointerId)}catch(_){}ctx.beginPath();ctx.arc(last.x,last.y,1.4,0,Math.PI*2);ctx.fill()};
  const move=e=>{if(!drawing)return;e.preventDefault();const p=point(e);ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p};
  const end=e=>{if(!drawing)return;e.preventDefault();drawing=false;last=null;try{canvas.releasePointerCapture(e.pointerId)}catch(_){}};
  canvas.addEventListener('pointerdown',start,{passive:false});canvas.addEventListener('pointermove',move,{passive:false});canvas.addEventListener('pointerup',end,{passive:false});canvas.addEventListener('pointercancel',end,{passive:false});
  if(window.ResizeObserver)new ResizeObserver(()=>{if(!drawing)fit(false)}).observe(canvas);else window.addEventListener('resize',()=>{if(!drawing)fit(false)});
  requestAnimationFrame(()=>fit(true));
}
function clearSignaturePad(){const c=$('#signaturePad');if(!c)return;const x=c.getContext('2d');x.save();x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.restore();signatureDirty=false;}
function signatureBlob(){return new Promise((resolve,reject)=>{const c=$('#signaturePad');if(!c)return reject(new Error('SIGNATURE_CANVAS_NOT_FOUND'));c.toBlob(b=>b?resolve(b):reject(new Error('SIGNATURE_EXPORT_FAILED')),'image/png')});}
$('#clearSignature')?.addEventListener('click',clearSignaturePad);setupSignaturePad();
$('#recordForm').onsubmit=async e=>{
  e.preventDefault();if(!canOperate())return toast('Seu perfil é somente leitura.','error');const type=$('#recordType').value,v=getVehicle($('#recordVehicle').value);if(!v)return toast('Selecione um veículo.','error');if(!v.clientId)return toast('Este veículo precisa ser vinculado a um cliente antes do registro.','error');if(checkDuplicate())return toast('Registro duplicado bloqueado.','error');const kmNow=Number($('#recordKm').value),kmPrev=Number(v.km||0);if(!Number.isFinite(kmNow)||kmNow<=kmPrev)return toast(`O KM atual deve ser maior que o último registrado (${kmPrev.toLocaleString('pt-BR')}).`,'error');if(!$('#recordDriver').value.trim())return toast('Informe o motorista/condutor atual.','error');if(!signatureDirty)return toast('A assinatura digital é obrigatória para concluir o registro.','error');
  const rows=$$('.check-row'),items={};let missing=0;rows.forEach(row=>{const checked=row.querySelector('input[type=radio]:checked');if(!checked){missing++;return}const item=row.dataset.item;items[item]={status:checked.value,note:checked.value==='no'?row.querySelector('.nc-note input').value.trim():''}});if(missing)return toast(`Faltam ${missing} item(ns) do checklist.`,'error');
  const now=new Date(),competence=$('#recordCompetence').value,week=type==='wash'?Number($('#recordWeek').value):null,code=type==='wash'?`LAV-${v.plate}-${competence.replace('-','')}-W${String(week).padStart(2,'0')}`:`CHK-${v.plate}-${competence.replace('-','')}`,id=recordDocId(type,v.plate,competence,week);
  let photos={};try{photos=await uploadRecordPhotos(type,v,id,competence)}catch(err){console.error(err);if(err.message==='PHOTOS_REQUIRED')return toast('Anexe as duas fotos obrigatórias do registro.','error');return toast(isMaster()?`Drive: ${err.message||'falha ao armazenar evidências'}`:'Não foi possível armazenar as evidências fotográficas. Tente novamente ou acione o responsável.','error')}
  let signature=null;try{const blob=await signatureBlob();const sf=new File([blob],`${id}-assinatura.png`,{type:'image/png'});signature=await storage.upload(sf,{clientId:v.clientId,clientName:v.clientName||clientName(v.clientId),plate:v.plate,competence,recordType:type==='wash'?'lavagem':'manutencao',recordId:id,fileName:`${id}-assinatura.png`})}catch(err){console.error(err);return toast(isMaster()?`Assinatura/Drive: ${err.message||'falha no armazenamento'}`:'Não foi possível armazenar a assinatura digital. Tente novamente.','error')}
  const rec={id,code,type,clientId:v.clientId,clientName:v.clientName||clientName(v.clientId),vehicleId:v.id,vehiclePlate:v.plate,vehicleModel:v.model,km:kmNow,previousKm:kmPrev,responsible:$('#recordResponsible').value.trim()||userLabel(),driver:$('#recordDriver').value.trim(),signature,signatureAt:now.toISOString(),competence,week,items,photos,notes:$('#recordNotes').value.trim(),createdAt:now.toISOString(),createdAtClient:now.toISOString(),createdBy:auth.currentUser.uid,createdByEmail:auth.currentUser.email||''};
  const collectionName=type==='wash'?'lavagens':'checklists',ref=db.collection(collectionName).doc(id),vehicleRef=db.collection('veiculos').doc(v.id);
  try{await db.runTransaction(async tx=>{const existing=await tx.get(ref);if(existing.exists)throw new Error('DUPLICATE');tx.set(ref,{...rec,createdAt:FieldValue.serverTimestamp()});tx.set(vehicleRef,{km:rec.km,updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true})});toast(`Registro ${code} salvo com rastreabilidade.`,'success');playCompletionChime();resetRecordForm();go('historico')}catch(err){console.error(err);toast(err.message==='DUPLICATE'?'Este registro já existe no Firebase.':'Não foi possível salvar. Verifique a conexão e as regras do Firestore.','error')}
};
function resetRecordForm(){const responsible=$('#recordResponsible').value||userLabel();$('#recordForm').reset();$('#recordResponsible').value=responsible;$('#recordCompetence').value=currentCompetence();$('#photoPreview').innerHTML='';clearSignaturePad();$('#signatureDateTime').textContent='Data/hora serão registradas ao salvar.';renderRecordForm()}
$('#resetRecord').onclick=resetRecordForm;

function renderFleet(){
  const vs=[...vehicles()].sort((a,b)=>a.plate.localeCompare(b.plate));
  $('#fleetList').innerHTML=vs.length?`<table class="data-table"><thead><tr><th>Placa</th><th>Veículo</th><th>Tipo</th><th>Operação</th><th>KM</th><th>Status</th><th></th></tr></thead><tbody>${vs.map(v=>`<tr><td><strong>${escapeHtml(v.plate)}</strong></td><td>${escapeHtml(v.brand)} ${escapeHtml(v.model)}</td><td>${v.type==='moto'?'Moto':'Carro/Util.'}</td><td>${escapeHtml(v.clientName||v.client||clientName(v.clientId))}</td><td>${Number(v.km||0).toLocaleString('pt-BR')}</td><td><span class="badge ${v.status==='ativo'?'active':'inactive'}">${v.status}</span></td><td><div class="table-actions">${canManageFleet()?`<button class="btn btn-ghost btn-small" onclick="editVehicle('${v.id}')">Editar</button>`:''}<button class="btn btn-ghost btn-small" onclick="vehicleTimeline('${v.id}')">Histórico</button></div></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum veículo disponível neste escopo.</div>';
  populateClientControls();
}
function resetVehicleFields(){if(!canManageFleet())return;$('#vehicleForm').reset();$('#vehicleId').value='';$('#vehicleStatus').value='ativo';$('#vehicleType').value='carro';$('#vehicleFormTitle').textContent='Novo veículo';populateClientControls()}
function openVehicleForm(){if(!canManageFleet())return;vehicleFormOpen=true;resetVehicleFields();$('#vehicleFormCard').classList.remove('hidden');$('#vehicleFormCard').scrollIntoView({behavior:'smooth',block:'start'})}
function closeVehicleForm(){vehicleFormOpen=false;resetVehicleFields();$('#vehicleFormCard').classList.add('hidden')}
$('#newVehicleBtn').onclick=openVehicleForm;$('#cancelVehicle').onclick=closeVehicleForm;
$('#vehicleForm').onsubmit=async e=>{
  e.preventDefault();if(!canManageFleet())return toast('Seu perfil não permite alterar a frota.','error');const id=$('#vehicleId').value||uid('VEI'),plate=$('#vehiclePlate').value.toUpperCase().replace(/[^A-Z0-9]/g,''),clientId=$('#vehicleClient').value;if(!clientId)return toast('Selecione o cliente/operação.','error');if(vehicles().some(v=>v.plate===plate&&v.id!==id))return toast('Já existe um veículo com esta placa.','error');
  const c=clients().find(x=>x.id===clientId);const obj={id,plate,type:$('#vehicleType').value,brand:$('#vehicleBrand').value.trim(),model:$('#vehicleModel').value.trim(),year:$('#vehicleYear').value.trim(),fleetNumber:$('#vehicleFleetNumber').value.trim(),clientId,clientName:c?.name||clientId,status:$('#vehicleStatus').value,km:Number($('#vehicleKm').value||0),notes:$('#vehicleNotes').value.trim(),updatedAtClient:new Date().toISOString(),updatedBy:auth.currentUser.uid};
  try{await db.collection('veiculos').doc(id).set({...obj,updatedAt:FieldValue.serverTimestamp()},{merge:true});toast('Veículo salvo no Firebase.','success');closeVehicleForm()}catch(err){console.error(err);toast('Não foi possível salvar o veículo.','error')}
};
window.editVehicle=id=>{if(!canManageFleet())return;const v=getVehicle(id);if(!v)return;vehicleFormOpen=true;$('#vehicleFormCard').classList.remove('hidden');populateClientControls();Object.entries({vehicleId:v.id,vehiclePlate:v.plate,vehicleType:v.type,vehicleBrand:v.brand,vehicleModel:v.model,vehicleYear:v.year,vehicleFleetNumber:v.fleetNumber,vehicleClient:v.clientId||'',vehicleStatus:v.status,vehicleKm:v.km,vehicleNotes:v.notes}).forEach(([id,val])=>$('#'+id).value=val??'');$('#vehicleFormTitle').textContent=`Editar ${v.plate}`;$('#vehicleFormCard').scrollIntoView({behavior:'smooth'})};
window.vehicleTimeline=id=>{go('historico');const v=getVehicle(id);$('#historySearch').value=v?.plate||'';renderHistory()};

function renderHistory(){
  const term=$('#historySearch').value.toLowerCase(),type=$('#historyType').value,month=$('#historyMonth').value,ncf=$('#historyNc').value,clientId=selectedDashboardClient();
  const rs=records().filter(r=>{const v=getVehicle(r.vehicleId)||{},text=`${r.vehiclePlate} ${r.vehicleModel} ${v.brand||''} ${r.clientName||''}`.toLowerCase(),nc=recordNCCount(r)>0;return(!clientId||r.clientId===clientId)&&(!term||text.includes(term))&&(!type||r.type===type)&&(!month||r.competence===month)&&(!ncf||(ncf==='nc'?nc:!nc))}).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  $('#historyTable').innerHTML=rs.length?`<table class="data-table"><thead><tr><th>Código</th><th>Data/hora</th><th>Cliente</th><th>Tipo</th><th>Veículo</th><th>KM</th><th>Responsável</th><th>Motorista</th><th>NC</th><th></th></tr></thead><tbody>${rs.map(r=>`<tr><td><strong>${escapeHtml(r.code)}</strong></td><td>${formatDateTime(r.createdAt)}</td><td>${escapeHtml(r.clientName||clientName(r.clientId))}</td><td>${r.type==='wash'?'Lavagem':'Checklist'}</td><td>${escapeHtml(r.vehiclePlate)} — ${escapeHtml(r.vehicleModel)}</td><td>${Number(r.km).toLocaleString('pt-BR')}</td><td>${escapeHtml(r.responsible)}</td><td>${escapeHtml(r.driver||'-')}</td><td><span class="badge ${recordNCCount(r)?'nc':'ok'}">${recordNCCount(r)}</span></td><td><button class="btn btn-ghost btn-small" onclick="openReport('${r.id}')">Ver / PDF</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum registro encontrado com os filtros informados.</div>'
}
['historySearch','historyType','historyMonth','historyNc'].forEach(id=>$('#'+id).addEventListener(id==='historySearch'?'input':'change',renderHistory));
window.openReport=async id=>{
  const r=records().find(x=>x.id===id);if(!r)return;const v=getVehicle(r.vehicleId)||{},items=Object.entries(r.items||{});$('#modalContent').innerHTML='<div class="empty-state">Carregando relatório e evidências...</div>';$('#modal').classList.remove('hidden');
  const photoRefs=Object.values(r.photos||{}).filter(Boolean);const photoUrls=[];for(const ref of photoRefs){try{const u=await storage.resolve(ref);if(u)photoUrls.push(u)}catch(err){console.warn('Falha ao carregar evidência',err)}}let signatureUrl='';if(r.signature){try{signatureUrl=await storage.resolve(r.signature)}catch(err){console.warn('Falha ao carregar assinatura',err)}}
  $('#modalContent').innerHTML=`<div class="report"><div class="report-header"><img src="assets/logo-transtour.png" alt="TransTour Logística" class="report-logo"><div><p class="eyebrow">TransTour Logística • Registro eletrônico</p><h2>${r.type==='wash'?'Checklist de Lavagem':'Checklist / Manutenção'}</h2></div></div><div class="report-meta"><div><small>Código</small><strong>${escapeHtml(r.code)}</strong></div><div><small>Cliente</small><strong>${escapeHtml(r.clientName||clientName(r.clientId))}</strong></div><div><small>Veículo</small><strong>${escapeHtml(r.vehiclePlate)} — ${escapeHtml(r.vehicleModel)}</strong></div><div><small>Tipo</small><strong>${v.type==='moto'?'Motocicleta':'Carro / Utilitário'}</strong></div><div><small>KM</small><strong>${Number(r.km).toLocaleString('pt-BR')}</strong></div><div><small>Responsável</small><strong>${escapeHtml(r.responsible)}</strong></div><div><small>Motorista / condutor</small><strong>${escapeHtml(r.driver||'-')}</strong></div><div><small>Data/hora</small><strong>${formatDateTime(r.createdAt)}</strong></div></div><div class="report-items">${items.map(([k,x])=>`<div class="report-item"><span>${escapeHtml(k)}${x.note?`<br><small>${escapeHtml(x.note)}</small>`:''}</span><strong>${x.status==='yes'?'SIM':x.status==='no'?'NÃO':'N/A'}</strong></div>`).join('')}</div>${r.notes?`<p class="report-notes"><strong>Observações:</strong> ${escapeHtml(r.notes)}</p>`:''}${photoUrls.length?`<div class="report-photos">${photoUrls.map(u=>`<img src="${u}">`).join('')}</div>`:''}<div class="report-signature"><span>Assinatura digital do responsável</span>${signatureUrl?`<img src="${signatureUrl}" class="report-signature-image" alt="Assinatura digital">`:''}<strong>${escapeHtml(r.responsible)}</strong><small>${formatDateTime(r.signatureAt||r.createdAt)}</small></div><div class="report-actions"><button class="btn btn-primary" onclick="window.print()">Gerar / Imprimir PDF</button></div></div>`
};
$('#modalClose').onclick=()=>$('#modal').classList.add('hidden');$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))$('#modal').classList.add('hidden')});
$('#exportCsvBtn').onclick=()=>{if(role()==='cliente')return;const rs=records();if(!rs.length)return toast('Não há registros para exportar.');const rows=[['Código','Data','Cliente','Tipo','Placa','Modelo','KM','Responsável','Competência','Semana','Não conformidades','Observações'],...rs.map(r=>[r.code,r.createdAt,r.clientName||clientName(r.clientId),r.type,r.vehiclePlate,r.vehicleModel,r.km,r.responsible,r.competence,r.week||'',recordNCCount(r),r.notes||''])],csv='\ufeff'+rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(';')).join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='transtour_registros_frota.csv';a.click();URL.revokeObjectURL(a.href)};

function renderConfig(){
  if(!isMaster())return go('dashboard');
  $('#configStats').innerHTML=[['Carro',carChecklist.reduce((a,x)=>a+x[1].length,0)],['Moto',motoChecklist.reduce((a,x)=>a+x[1].length,0)],['Lavagem',washChecklist.reduce((a,x)=>a+x[1].length,0)]].map(([l,n])=>`<div class="config-stat"><strong>${n}</strong><span>${l}</span></div>`).join('');
  $('#firebaseInfo').innerHTML=`<div class="firebase-ok"><span class="status-dot"></span><div><strong>Firebase conectado</strong><small>Projeto: trans-tour-gestao-de-frota</small></div></div><div class="env-grid"><div><small>Usuário</small><strong>${escapeHtml(auth.currentUser?.email||'-')}</strong></div><div><small>Perfil</small><strong>${ROLE_LABELS[role()]}</strong></div><div><small>Clientes</small><strong>${clients().length}</strong></div><div><small>Veículos visíveis</small><strong>${vehicles().length}</strong></div><div><small>Registros visíveis</small><strong>${records().length}</strong></div><div><small>Evidências</small><strong>${escapeHtml(storage.modeLabel())}</strong></div></div>`;
  renderClientAdmin();renderProfileAdmin();populateClientControls();
}
function renderClientAdmin(){
  $('#clientList').innerHTML=clients().length?`<table class="data-table"><thead><tr><th>Cliente</th><th>Código</th><th>Status</th><th></th></tr></thead><tbody>${clients().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<tr><td><strong>${escapeHtml(c.name)}</strong></td><td>${escapeHtml(c.code||c.id)}</td><td><span class="badge ${c.status==='ativo'?'active':'inactive'}">${c.status||'ativo'}</span></td><td><button class="btn btn-ghost btn-small" onclick="editClient('${c.id}')">Editar</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum cliente cadastrado.</div>';
}
function clearClientForm(){ $('#clientForm').reset();$('#clientId').value='';$('#clientStatus').value='ativo' }
$('#cancelClient').onclick=clearClientForm;
$('#clientForm').onsubmit=async e=>{e.preventDefault();if(!isMaster())return;const name=$('#clientName').value.trim(),code=$('#clientCode').value.trim(),id=$('#clientId').value||slugify(code||name);if(!id||!name)return toast('Informe o nome do cliente.','error');try{await db.collection('clientes').doc(id).set({id,name,code:code||id,status:$('#clientStatus').value,updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});toast('Cliente salvo.','success');clearClientForm()}catch(err){console.error(err);toast('Não foi possível salvar o cliente.','error')}};
window.editClient=id=>{const c=clients().find(x=>x.id===id);if(!c)return;$('#clientId').value=c.id;$('#clientName').value=c.name||'';$('#clientCode').value=c.code||'';$('#clientStatus').value=c.status||'ativo'};

function renderProfileAdmin(){
  populateClientControls();const byEmail=new Map();DATA.preprofiles.forEach(p=>byEmail.set((p.email||p.id||'').toLowerCase(),{...p,source:'pré-cadastro'}));DATA.users.forEach(u=>{const key=(u.email||'').toLowerCase();if(key)byEmail.set(key,{...(byEmail.get(key)||{}),...u,source:'ativo'})});
  const list=[...byEmail.values()].sort((a,b)=>(a.email||'').localeCompare(b.email||''));
  $('#profileList').innerHTML=list.length?`<table class="data-table"><thead><tr><th>Usuário</th><th>Perfil</th><th>Clientes</th><th>Status</th><th></th></tr></thead><tbody>${list.map(p=>`<tr><td><strong>${escapeHtml(p.nome||p.name||'-')}</strong><br><small>${escapeHtml(p.email||'')}</small></td><td>${escapeHtml(ROLE_LABELS[p.role]||p.role||'Pendente')}</td><td>${escapeHtml((p.clientesPermitidos||[]).map(clientName).join(', ')||(p.role==='master'?'Todos':'-'))}</td><td><span class="badge ${p.source==='ativo'?'active':'inactive'}">${p.source}</span></td><td><button class="btn btn-ghost btn-small" onclick="editProfile('${encodeURIComponent(p.email||'')}')">Editar</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum perfil cadastrado.</div>';
}
function clearProfileForm(){ $('#profileForm').reset();$$('#profileClients input').forEach(x=>x.checked=false);$('#profileRole').value='coordenacao' }
$('#cancelProfile').onclick=clearProfileForm;
$('#profileForm').onsubmit=async e=>{
  e.preventDefault();if(!isMaster())return;const email=$('#profileEmail').value.trim().toLowerCase(),nome=$('#profileName').value.trim(),r=$('#profileRole').value,clientIds=$$('#profileClients input:checked').map(x=>x.value);if(!email)return toast('Informe o e-mail.','error');if(r!=='master'&&!clientIds.length)return toast('Selecione ao menos um cliente para este perfil.','error');
  const obj={email,nome,role:r,clientesPermitidos:r==='master'?[]:clientIds,updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid};
  try{await db.collection('perfisPorEmail').doc(email).set(obj,{merge:true});const active=DATA.users.find(u=>(u.email||'').toLowerCase()===email);if(active)await db.collection('usuarios').doc(active.id).set(obj,{merge:true});toast(active?'Perfil atualizado no usuário ativo.':'Pré-perfil salvo. Será aplicado quando o usuário entrar.','success');clearProfileForm()}catch(err){console.error(err);toast('Não foi possível salvar o perfil.','error')}
};
window.editProfile=encoded=>{const email=decodeURIComponent(encoded).toLowerCase(),p=DATA.users.find(u=>(u.email||'').toLowerCase()===email)||DATA.preprofiles.find(u=>(u.email||u.id||'').toLowerCase()===email);if(!p)return;$('#profileEmail').value=email;$('#profileName').value=p.nome||p.name||'';$('#profileRole').value=p.role||'coordenacao';$$('#profileClients input').forEach(x=>x.checked=(p.clientesPermitidos||[]).includes(x.value));$('#profileForm').scrollIntoView({behavior:'smooth'})};

$('#backfillRecordsBtn').onclick=async()=>{
  if(!isMaster())return;const pending=records().filter(r=>!r.clientId);if(!pending.length)return toast('Não há registros antigos sem vínculo de cliente.','success');let done=0,skipped=0;
  for(const r of pending){const v=getVehicle(r.vehicleId);if(!v?.clientId){skipped++;continue}const col=r.type==='wash'?'lavagens':'checklists';try{await db.collection(col).doc(r.id).set({clientId:v.clientId,clientName:v.clientName||clientName(v.clientId),updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});done++}catch(err){console.error(err);skipped++}}
  toast(`Migração concluída: ${done} registro(s) vinculados; ${skipped} pendente(s).`,skipped?'':'success');
};

function clearSubscriptions(){unsubscribers.forEach(fn=>{try{fn()}catch{}});unsubscribers=[];SNAP.vehicles={};SNAP.lavagens={};SNAP.checklists={}}
function mergeBuckets(name,type){const all=Object.values(SNAP[name]).flat();const map=new Map(all.map(x=>[x.id,x]));if(name==='vehicles')DATA.vehicles=[...map.values()];else{const normalized=[...map.values()].map(x=>({...x,type:x.type||type}));DATA.records=[...DATA.records.filter(r=>r.type!==type),...normalized]}}
function subscribeScopedCollection(collection,name,type){
  if(isMaster()){
    const unsub=db.collection(collection).onSnapshot(s=>{SNAP[name].all=s.docs.map(d=>normalizeDoc(d,type));mergeBuckets(name,type);afterDataChange()},firebaseError);unsubscribers.push(unsub);return;
  }
  const ids=SESSION.profile?.clientesPermitidos||[];if(!ids.length){SNAP[name]={};mergeBuckets(name,type);afterDataChange();return}
  ids.forEach(clientId=>{const unsub=db.collection(collection).where('clientId','==',clientId).onSnapshot(s=>{SNAP[name][clientId]=s.docs.map(d=>normalizeDoc(d,type));mergeBuckets(name,type);afterDataChange()},firebaseError);unsubscribers.push(unsub)});
}
function subscribeClients(){
  if(isMaster())unsubscribers.push(db.collection('clientes').onSnapshot(s=>{DATA.clients=s.docs.map(d=>({...d.data(),id:d.id}));ensureCoreClients();afterDataChange()},firebaseError));
  else (SESSION.profile?.clientesPermitidos||[]).forEach(id=>unsubscribers.push(db.collection('clientes').doc(id).onSnapshot(d=>{DATA.clients=DATA.clients.filter(c=>c.id!==id);if(d.exists)DATA.clients.push({...d.data(),id:d.id});afterDataChange()},firebaseError)));
}
let coreSeeded=false;
async function ensureCoreClients(){if(!isMaster()||coreSeeded||DATA.clients.length) return;coreSeeded=true;const core=[['ac-camargo','A.C. Camargo','AC-CAMARGO'],['albert-einstein','Hospital Israelita Albert Einstein','EINSTEIN'],['hapvida','Hapvida','HAPVIDA']];try{const batch=db.batch();core.forEach(([id,name,code])=>batch.set(db.collection('clientes').doc(id),{id,name,code,status:'ativo',createdAt:FieldValue.serverTimestamp(),createdBy:auth.currentUser.uid},{merge:true}));await batch.commit()}catch(err){console.warn('Não foi possível criar clientes iniciais:',err)}}
function subscribeAdmin(){if(!isMaster())return;unsubscribers.push(db.collection('usuarios').onSnapshot(s=>{DATA.users=s.docs.map(d=>({...d.data(),id:d.id}));if(currentView==='config')renderConfig()},firebaseError));unsubscribers.push(db.collection('perfisPorEmail').onSnapshot(s=>{DATA.preprofiles=s.docs.map(d=>({...d.data(),id:d.id}));if(currentView==='config')renderConfig()},firebaseError))}
function subscribeData(){clearSubscriptions();DATA.vehicles=[];DATA.records=[];DATA.clients=[];DATA.users=[];DATA.preprofiles=[];subscribeClients();subscribeScopedCollection('veiculos','vehicles');subscribeScopedCollection('lavagens','lavagens','wash');subscribeScopedCollection('checklists','checklists','check');subscribeAdmin()}
function firebaseError(err){console.error(err);toast('Erro ao sincronizar com o Firebase. Confira as regras e o perfil de acesso.','error')}
function afterDataChange(){if(!appReady){appReady=true;$('#loadingState')?.classList.add('hidden')}populateDashboardFilters(true);populateVehicleSelect();applyPermissionsUI();renderCurrent()}

async function ensureUserProfile(user){
  const email=(user.email||'').toLowerCase(),ref=db.collection('usuarios').doc(user.uid),snap=await ref.get();let current=snap.exists?snap.data():null;
  if(email===BOOTSTRAP_MASTER_EMAIL){const master={email,nome:current?.nome||userLabel(),role:'master',clientesPermitidos:[],updatedAt:FieldValue.serverTimestamp()};await ref.set(master,{merge:true});return{...current,...master,id:user.uid}}
  let pre=null;try{const p=await db.collection('perfisPorEmail').doc(email).get();if(p.exists)pre=p.data()}catch(err){console.warn('Pré-perfil indisponível:',err)}
  if(!current&&pre){const obj={email,nome:pre.nome||userLabel(),role:pre.role||'pendente',clientesPermitidos:pre.clientesPermitidos||[],createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()};await ref.set(obj);return{...obj,id:user.uid}}
  if(current&&(!current.role||current.role==='pendente')&&pre){await ref.set({role:pre.role||'pendente',clientesPermitidos:pre.clientesPermitidos||[],nome:pre.nome||current.nome||userLabel(),email,updatedAt:FieldValue.serverTimestamp()},{merge:true});return{...current,...pre,email,id:user.uid}}
  if(current){await ref.set({email,updatedAt:FieldValue.serverTimestamp()},{merge:true});return{...current,email,id:user.uid}}
  return{email,nome:userLabel(),role:'pendente',clientesPermitidos:[],id:user.uid}
}
function showLogin(show){$('#loginScreen').classList.toggle('hidden',!show);$('.app-shell').classList.toggle('auth-locked',show)}
$('#loginForm').onsubmit=async e=>{e.preventDefault();startAmbientMusic();const email=$('#loginEmail').value.trim(),password=$('#loginPassword').value;$('#loginError').textContent='';$('#loginBtn').disabled=true;try{await auth.signInWithEmailAndPassword(email,password)}catch(err){console.error(err);$('#loginError').textContent='E-mail ou senha inválidos, ou acesso não autorizado.'}finally{$('#loginBtn').disabled=false}};
$('#audioToggle').onclick=()=>setMusicEnabled(!musicEnabled);$('#themeToggle').onclick=toggleTheme;$('#compactToggle').onclick=toggleCompact;applyDisplayPrefs();$('#logoutBtn').onclick=()=>auth.signOut();

auth.onAuthStateChanged(async user=>{
  if(!user){DATA.vehicles=[];DATA.records=[];DATA.clients=[];SESSION.profile=null;appReady=false;clearSubscriptions();stopAmbientMusic();showLogin(true);return}
  try{SESSION.profile=await ensureUserProfile(user)}catch(err){console.error(err);SESSION.profile={email:user.email||'',nome:userLabel(),role:'pendente',clientesPermitidos:[]}}
  if(!SESSION.profile?.role||SESSION.profile.role==='pendente'){
    $('#loginError').textContent='Seu usuário está autenticado, mas o perfil operacional ainda não foi liberado pelo administrador.';showLogin(true);await auth.signOut();return;
  }
  showLogin(false);$('#userEmail').textContent=user.email||'Usuário';$('#recordResponsible').value=userLabel();$('#recordCompetence').value=currentCompetence();updateAudioButton();startAmbientMusic();applyPermissionsUI();subscribeData();
});

$('#recordCompetence').value=currentCompetence();
