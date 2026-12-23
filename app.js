const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const { auth, db, FieldValue } = window.ttFirebase;
const storage = window.ttEvidenceStorage;
const domain = window.ttFleetDomain;
const access = window.ttAccess;

const BOOTSTRAP_MASTER_EMAIL = 'roberto.cardoso@transtour.com.br';
const DATA = { vehicles: [], records: [], drivers: [], driverDocs: [], clients: [], users: [], preprofiles: [] };
const SNAP = { vehicles:{}, lavagens:{}, checklists:{}, drivers:{}, driverDocs:{} };
const SESSION = { profile:null };
let currentView = 'dashboard';
let dashboardQuickFilter = ''; // fleet | wash | check | nc | total
let dashboardPendingFilter = ''; // wash | check
let dashboardDriverFilter = '';
let unsubscribers = [];
let appReady = false;
let vehicleFormOpen=false;
let driverFormOpen=false;

const ROLE_LABELS = {
  master:'Master', coordenacao:'Coordenação', supervisor:'Supervisor / Gestor',
  operador:'Operador / Inspetor', colaborador:'Colaborador', motorista:'Motorista', cliente:'Cliente', consulta:'Consulta', pendente:'Pendente'
};
const OPERATE_ROLES = ['master','coordenacao','supervisor','operador'];
const FLEET_ROLES = ['master','coordenacao'];

const MUSIC_PREF_KEY = 'transtour_frota_music_enabled';
const THEME_PREF_KEY = 'transtour_frota_theme';
const COMPACT_PREF_KEY = 'transtour_frota_compact';
const ambientAudio = $('#ambientAudio');
const MUSIC_PLAYLIST = ['assets/audio/gentle-talk.mp3','assets/audio/under-the-super-moon.mp3'];
let musicTrack = 0;
let musicEnabled = localStorage.getItem(MUSIC_PREF_KEY) !== 'off';
let musicFailed=new Set(),musicStarting=false;
function loadMusicTrack(){ if(!ambientAudio)return; const src=MUSIC_PLAYLIST[musicTrack]; if(!ambientAudio.src.endsWith(src)||ambientAudio.error){ambientAudio.src=src;ambientAudio.load()} }
function updateAudioButton(){ const btn=$('#audioToggle'); if(!btn)return; btn.textContent=!musicEnabled?'🔇 Silenciado':ambientAudio&&!ambientAudio.paused?'🔊 Música':'▶ Música'; btn.setAttribute('aria-pressed',String(musicEnabled&&ambientAudio&&!ambientAudio.paused)); btn.title=musicEnabled?'Clique para reproduzir ou silenciar':'Ativar trilha ambiente'; }
async function startAmbientMusic(){ if(!ambientAudio||!musicEnabled||musicStarting||musicFailed.size===MUSIC_PLAYLIST.length)return;musicStarting=true;const track=musicTrack;loadMusicTrack();ambientAudio.volume=.14;try{await ambientAudio.play()}catch(err){if(err.name!=='NotAllowedError'&&err.name!=='AbortError')musicFailed.add(track)}finally{musicStarting=false;updateAudioButton();if(musicFailed.has(track)&&musicEnabled&&musicFailed.size<MUSIC_PLAYLIST.length){musicTrack=MUSIC_PLAYLIST.findIndex((_,i)=>!musicFailed.has(i));startAmbientMusic()}} }
function stopAmbientMusic(){ if(ambientAudio)ambientAudio.pause(); }
function setMusicEnabled(v){ musicEnabled=!!v; localStorage.setItem(MUSIC_PREF_KEY,musicEnabled?'on':'off'); if(musicEnabled){musicFailed.clear();musicTrack=0;startAmbientMusic()}else stopAmbientMusic();updateAudioButton(); }
ambientAudio?.addEventListener('ended',()=>{const next=MUSIC_PLAYLIST.map((_,i)=>(musicTrack+i+1)%MUSIC_PLAYLIST.length).find(i=>!musicFailed.has(i));if(next!==undefined){musicTrack=next;ambientAudio.currentTime=0;startAmbientMusic()}});
ambientAudio?.addEventListener('error',()=>{musicFailed.add(musicTrack);if(!musicStarting&&musicEnabled&&musicFailed.size<MUSIC_PLAYLIST.length){musicTrack=MUSIC_PLAYLIST.findIndex((_,i)=>!musicFailed.has(i));startAmbientMusic()}updateAudioButton()});
ambientAudio?.addEventListener('play',updateAudioButton);ambientAudio?.addEventListener('pause',updateAudioButton);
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
function can(key){return access.can(SESSION.profile,key)}
function canOperate(){return can('lancarRegistros')}
function canManageFleet(){return can('gerenciarFrota')}
function canReadDrivers(){return can('verMotoristas')}
function canManageDrivers(){return can('gerenciarMotoristas')}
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
function drivers(){return DATA.drivers}
function getDriver(id){return drivers().find(d=>d.id===id)}
function getDriverDocs(id){return DATA.driverDocs.find(d=>d.id===id)}
function userLabel(){const u=auth.currentUser;if(!u)return'';return SESSION.profile?.nome||u.displayName||(u.email||'').split('@')[0].replace(/[._-]+/g,' ')}
function normalizeDoc(doc,type){const d=doc.data()||{};let createdAt=d.createdAt;if(createdAt?.toDate)createdAt=createdAt.toDate().toISOString();if(!createdAt)createdAt=d.createdAtClient||d.updatedAtClient||new Date().toISOString();return{...d,id:doc.id,type:d.type||type,createdAt}}
function recordDocId(type,plate,competence,week){const base=String(plate).replace(/[^A-Z0-9]/gi,'').toUpperCase(),comp=String(competence).replace('-','');return type==='wash'?`LAV_${base}_${comp}_W${String(week).padStart(2,'0')}`:`CHK_${base}_${comp}`}
function selectedDashboardClient(){return $('#dashClient')?.value||''}

function updateClock(){const d=new Date();$('#clockDate').textContent=d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short',year:'numeric'});$('#clockTime').textContent=d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
setInterval(updateClock,1000);updateClock();

const viewMeta={dashboard:['Dashboard da Frota','Acompanhe veículos, motoristas, documentos e controles em uma única visão.'],novo:['Novo registro','Registre lavagem, checklist, fotos, motorista e responsável.'],frota:['Cadastro da Frota','Mantenha a base de veículos centralizada por placa e cliente.'],motoristas:['Gestão de Motoristas','Vínculos operacionais, documentos e alertas de vencimento.'],historico:['Histórico e rastreabilidade','Consulte registros, evidências e relatórios da operação.'],config:['Administração','Clientes, perfis, segurança e ambiente.']};
function viewAllowed(view){if(view==='novo')return canOperate();if(view==='motoristas')return canReadDrivers();if(view==='config')return can('gerenciarUsuarios');if(view==='frota')return can('verFrota');if(view==='historico')return can('verRegistros');return true}
function go(view){if(!viewAllowed(view))view='dashboard';currentView=view;$$('.view').forEach(v=>v.classList.remove('active'));$(`#view-${view}`)?.classList.add('active');$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$('#pageTitle').textContent=viewMeta[view][0];$('#pageSubtitle').textContent=viewMeta[view][1];renderCurrent();window.scrollTo({top:0,behavior:'smooth'})}
function renderCurrent(){if(!appReady)return;if(currentView==='dashboard')renderDashboard();if(currentView==='frota')renderFleet();if(currentView==='motoristas')renderDrivers();if(currentView==='historico')renderHistory();if(currentView==='novo'){populateVehicleSelect();populateDriverSelect();if(!$('#dynamicChecklist').children.length)renderRecordForm()}if(currentView==='config')renderConfig()}
$$('.nav-item').forEach(b=>b.onclick=()=>go(b.dataset.view));$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));

function applyPermissionsUI(){
  const r=role();
  $$('.nav-item[data-view="novo"], [data-go="novo"]').forEach(el=>el.classList.toggle('hidden',!canOperate()));
  $$('.nav-item[data-view="motoristas"], [data-go="motoristas"]').forEach(el=>el.classList.toggle('hidden',!canReadDrivers()));
  $$('.nav-item[data-view="config"]').forEach(el=>el.classList.toggle('hidden',!can('gerenciarUsuarios')));
  $$('.nav-item[data-view="frota"]').forEach(el=>el.classList.toggle('hidden',!can('verFrota')));
  $$('.nav-item[data-view="historico"]').forEach(el=>el.classList.toggle('hidden',!can('verRegistros')));
  $('#adminEnvironment')?.classList.toggle('hidden',!isMaster());$('#clientAdminCard')?.classList.toggle('hidden',!isMaster());$('#migrationArea')?.classList.toggle('hidden',!isMaster());$('#adminMasterArea')?.classList.toggle('delegated-admin',!isMaster());
  $('#newVehicleBtn')?.classList.toggle('hidden',!canManageFleet());
  $('#newDriverBtn')?.classList.toggle('hidden',!canManageDrivers());
  $('#driverGovernance')?.classList.toggle('hidden',!canReadDrivers());
  $('#vehicleFormCard')?.classList.toggle('hidden',!canManageFleet()||!vehicleFormOpen);
  $('#driverFormCard')?.classList.toggle('hidden',!canManageDrivers()||!driverFormOpen);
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
    $('#dashClient').innerHTML=`<option value="">${allLabel}</option>`+permitted.map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if(permitted.some(c=>c.id===prev))$('#dashClient').value=prev;
    if(role()==='cliente'&&permitted.length===1)$('#dashClient').value=permitted[0].id;
  }
  if($('#vehicleClient')){
    const old=$('#vehicleClient').value;
    $('#vehicleClient').innerHTML='<option value="">Selecione...</option>'+permitted.filter(c=>c.status!=='inativo').map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if(permitted.some(c=>c.id===old))$('#vehicleClient').value=old;
  }
  ['driverClient','driverClientFilter'].forEach(id=>{
    const el=$('#'+id);if(!el)return;const old=el.value,first=id==='driverClient'?'<option value="">Selecione...</option>':'<option value="">Todos permitidos</option>';
    el.innerHTML=first+permitted.filter(c=>c.status!=='inativo').map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if(permitted.some(c=>c.id===old))el.value=old;
  });
  if($('#profileClients')){
    const selected=$$('#profileClients input:checked').map(x=>x.value);
    $('#profileClients').innerHTML=permitted.filter(c=>c.status!=='inativo').map(c=>`<label class="client-check"><input type="checkbox" value="${escapeHtml(c.id)}" ${selected.includes(c.id)?'checked':''}><span>${escapeHtml(c.name)}</span></label>`).join('')||'<span class="muted">Cadastre clientes antes de criar perfis.</span>';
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
  $('#kpiGrid').innerHTML=cards.filter(x=>can('verFrota')&&(x.key==='fleet'||can('verRegistros'))).map(x=>`<div class="card kpi kpi-clickable ${dashboardQuickFilter===x.key&&!dashboardPendingFilter?'active-filter':''}" data-kpi="${x.key}" role="button" tabindex="0" aria-pressed="${dashboardQuickFilter===x.key&&!dashboardPendingFilter}"><span class="kpi-label">${x.label}</span><div class="kpi-value">${x.value}</div><span class="kpi-foot ${x.pending?'kpi-pending':''}" ${x.pending?`data-pending="${x.pending}" role="button" tabindex="0"`:''}>${x.foot}</span></div>`).join('');
  $('#dashboardProgress').classList.toggle('hidden',!can('verFrota')||!can('verRegistros'));$('#dashboardCharts').classList.toggle('hidden',!can('verFrota')||!can('verRegistros'));renderDashboardDetail(vs,rs,wash,check,y,m);
  renderProgressList('#washProgressList',vs,'wash',y,m);renderProgressList('#checkProgressList',vs,'check',y,m);renderTypeChart(wash,check);renderNC(rs);
  renderDriverGovernance();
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
    html=list.length?`<div class="quick-detail-grid">${list.slice().sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)).map(r=>{const v=getVehicle(r.vehicleId);return`<div class="quick-detail-item quick-record" data-record-id="${escapeHtml(r.id)}"><div><strong>${escapeHtml(v?.plate||'-')}</strong><span>${r.type==='wash'?'Lavagem':'Checklist / manutenção'} • ${escapeHtml(v?.model||'-')} • ${formatDateTime(r.createdAt)}</span></div><button class="btn btn-ghost btn-small" type="button" data-open-record="${escapeHtml(r.id)}" data-portal-action="openReport" data-portal-id="${escapeHtml(r.id)}">Ver</button></div>`}).join('')}</div>`:'<div class="empty-state">Nenhum registro encontrado.</div>';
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

function renderProgressList(sel,vs,type,y,m){const el=$(sel);if(!vs.length){el.innerHTML='<div class="empty-state">Nenhum veículo disponível neste escopo.</div>';return}el.innerHTML=vs.map(v=>{const p=progressFor(v,type,y,m),color=statusColor(p.pct);return`<div class="progress-row progress-clickable" data-progress-vehicle="${escapeHtml(v.id)}" data-progress-type="${type}" data-progress-year="${y}" data-progress-month="${m}" title="Clique para ver os detalhes"><div class="progress-main"><div class="vehicle-icon">${v.type==='moto'?'🏍️':'🚐'}</div><div class="progress-name"><strong>${escapeHtml(v.model)}</strong><small>${escapeHtml(v.plate)} • ${escapeHtml(v.clientName||v.client||clientName(v.clientId))}</small></div></div><div class="meter-wrap"><div class="mk-meter"><div class="mk-fill ${color}" style="height:${p.pct}%"></div></div><div class="meter-text"><strong>${p.done}/${p.target}</strong><small>${p.pct>=100?'Concluído':p.pct>0?'Em andamento':'Pendente'}</small></div></div></div>`}).join('')}
function renderTypeChart(wash,check){const data=[['Lavagem',wash.length,'wash'],['Checklist',check.length,'check']],max=Math.max(1,...data.map(x=>x[1]));$('#typeChart').innerHTML=data.map(([l,n,key])=>`<div class="bar-row bar-clickable" data-chart-filter="${key}" title="Filtrar ${l.toLowerCase()}"><strong>${l}</strong><div class="bar-track"><div class="bar-fill" style="width:${n/max*100}%"></div></div><span>${n}</span></div>`).join('')}
function renderNC(rs){const rows=[];rs.forEach(r=>Object.entries(r.items||{}).forEach(([item,v])=>{if(v.status==='no')rows.push({r,item,note:v.note})}));$('#ncList').innerHTML=rows.length?rows.slice(0,8).map(x=>{const v=getVehicle(x.r.vehicleId);return`<div class="nc-item"><span><strong>${escapeHtml(v?.plate||'-')}</strong> — ${escapeHtml(x.item)}<br><small>${escapeHtml(x.note||'Sem observação')}</small></span><span>${formatDateTime(x.r.createdAt)}</span></div>`}).join(''):'<div class="empty-state">Nenhuma não conformidade encontrada nesta competência.</div>'}
function renderDriverGovernance(){
  if(!canReadDrivers()||!$('#driverKpis'))return;
  const selectedClient=selectedDashboardClient(),list=drivers().filter(d=>(!selectedClient||d.clientId===selectedClient)&&d.status!=='inativo');
  const attention=status=>status.key==='vencido'||status.key==='critico'||status.key==='atencao';
  const cnh=list.filter(d=>attention(domain.expiryStatus(d.cnhExpiry))),mopp=list.filter(d=>attention(domain.expiryStatus(d.moppExpiry))),training=list.filter(d=>attention(domain.expiryStatus(domain.driverTrainingDue(d,d.trainingValidityMonths||12))));
  const sets={active:list,cnh,mopp,training},labels={active:'Motoristas ativos',cnh:'CNH em atenção',mopp:'MOPP em atenção',training:'Reciclagem pendente'};
  $('#driverKpis').innerHTML=[['active','active'],['cnh',cnh.some(d=>domain.expiryStatus(d.cnhExpiry).key==='vencido')?'red':'yellow'],['mopp',mopp.some(d=>domain.expiryStatus(d.moppExpiry).key==='vencido')?'red':'yellow'],['training',training.some(d=>domain.expiryStatus(domain.driverTrainingDue(d,d.trainingValidityMonths||12)).key==='vencido')?'red':'yellow']].map(([key,tone])=>`<button type="button" data-driver-kpi="${key}" aria-pressed="${dashboardDriverFilter===key}" class="driver-kpi ${tone} ${dashboardDriverFilter===key?'active-filter':''}"><span>${labels[key]}</span><strong>${sets[key].length}</strong></button>`).join('');
  const filtered=sets[dashboardDriverFilter]||list,alerts=[];filtered.forEach(d=>[['cnh','CNH',d.cnhExpiry],['mopp','MOPP',d.moppExpiry],['training','Reciclagem',domain.driverTrainingDue(d,d.trainingValidityMonths||12)]].forEach(([key,kind,date])=>{const status=domain.expiryStatus(date);if(attention(status)&&(!dashboardDriverFilter||dashboardDriverFilter==='active'||dashboardDriverFilter===key))alerts.push({d,kind,date,status})}));alerts.sort((a,b)=>(a.status.days??9999)-(b.status.days??9999));
  $('#driverFilterSummary').classList.toggle('hidden',!dashboardDriverFilter);$('#driverFilterText').textContent=dashboardDriverFilter?`${labels[dashboardDriverFilter]} • ${filtered.length} motorista(s)`:'';
  $('#driverAlerts').innerHTML=alerts.length?(dashboardDriverFilter?alerts:alerts.slice(0,8)).map(x=>`<button class="driver-alert-item" type="button" data-driver-detail="${escapeHtml(x.d.id)}"><span><strong>${escapeHtml(x.d.fullName)}</strong><small>${x.kind} • ${escapeHtml(x.date||'sem data')} • Contactar motorista</small></span><em class="expiry-badge ${x.status.tone}">${escapeHtml(x.status.label)}</em></button>`).join(''):'<div class="empty-state">Nenhum vencimento prioritário no filtro.</div>';
  const sorted=filtered.slice().sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||''));$('#driverLinks').innerHTML=sorted.length?(dashboardDriverFilter?sorted:sorted.slice(0,8)).map(d=>`<button class="driver-alert-item" type="button" data-driver-detail="${escapeHtml(d.id)}"><span><strong>${escapeHtml(d.fullName)}</strong><small>${escapeHtml(d.operation||'Operação não informada')}</small></span><em>${escapeHtml(d.vehiclePlate||'Sem veículo')}</em></button>`).join(''):'<div class="empty-state">Nenhum motorista no filtro.</div>';
}
$('#driverKpis').addEventListener('click',e=>{const b=e.target.closest('[data-driver-kpi]');if(!b)return;dashboardDriverFilter=dashboardDriverFilter===b.dataset.driverKpi?'':b.dataset.driverKpi;renderDriverGovernance()});
$('#clearDriverFilter').onclick=()=>{dashboardDriverFilter='';renderDriverGovernance()};
$('#driverGovernance').addEventListener('click',e=>{const b=e.target.closest('[data-driver-detail]');if(b)window.openDriver(b.dataset.driverDetail)});
$('#washProgressList')?.addEventListener('click',e=>openProgressDetail(e));
$('#checkProgressList')?.addEventListener('click',e=>openProgressDetail(e));
function openProgressDetail(e){const row=e.target.closest('[data-progress-vehicle]');if(!row)return;const v=getVehicle(row.dataset.progressVehicle),type=row.dataset.progressType,y=Number(row.dataset.progressYear),m=Number(row.dataset.progressMonth),p=progressFor(v,type,y,m),box=$('#dashboardDetail');const missing=type==='wash'?Array.from({length:p.target},(_,i)=>i+1).filter(w=>!p.rs.some(r=>Number(r.week)===w)):p.done?[]:['Checklist mensal'];box.classList.remove('hidden');box.innerHTML=`<div class="section-head quick-detail-head"><div><p class="eyebrow">Detalhes do veículo</p><h2>${escapeHtml(v.plate)} — ${escapeHtml(v.model)}</h2><p class="muted">${escapeHtml(v.clientName||clientName(v.clientId))} • ${type==='wash'?'Lavagem semanal':'Checklist mensal'} • ${MONTHS[m]} / ${y}</p></div><button class="btn btn-ghost btn-small" id="clearQuickFilter" type="button">Fechar</button></div><div class="vehicle-detail-summary"><div><small>Realizado</small><strong>${p.done}/${p.target}</strong></div><div><small>Status</small><strong>${p.pct>=100?'Concluído':p.pct>0?'Em andamento':'Pendente'}</strong></div><div><small>Último KM</small><strong>${Number(v.km||0).toLocaleString('pt-BR')}</strong></div></div>${missing.length?`<div class="pending-box"><strong>Falta cumprir:</strong> ${missing.map(x=>typeof x==='number'?`Semana ${x}`:x).join(' • ')}</div>`:'<div class="access-readonly">Meta concluída para o período.</div>'}<div class="quick-detail-grid">${p.rs.length?p.rs.map(r=>`<div class="quick-detail-item"><div><strong>${escapeHtml(r.code)}</strong><span>${formatDateTime(r.createdAt)} • ${escapeHtml(r.driver||r.responsible||'-')}</span></div><button class="btn btn-ghost btn-small" data-open-record="${escapeHtml(r.id)}" data-portal-action="openReport" data-portal-id="${escapeHtml(r.id)}">Ver</button></div>`).join(''):'<div class="empty-state">Nenhum registro realizado neste período.</div>'}</div>`;box.scrollIntoView({behavior:'smooth',block:'start'});}
$('#typeChart')?.addEventListener('click',e=>{const row=e.target.closest('[data-chart-filter]');if(row)setDashboardQuickFilter(row.dataset.chartFilter)});
['dashClient','dashYear','dashMonth','dashType','dashModel','dashStatus'].forEach(id=>$('#'+id)?.addEventListener('change',renderDashboard));
$('#clearFilters').onclick=()=>{dashboardQuickFilter='';dashboardPendingFilter='';dashboardDriverFilter='';populateDashboardFilters(false);$('#dashClient').value=role()==='cliente'&&allowedClientIds().length===1?allowedClientIds()[0]:'';$('#dashType').value='';$('#dashModel').value='';$('#dashStatus').value='';renderDashboard()};

function populateVehicleSelect(){const previous=$('#recordVehicle').value;const list=vehicles().filter(v=>v.status==='ativo').sort((a,b)=>a.plate.localeCompare(b.plate));$('#recordVehicle').innerHTML='<option value="">Selecione...</option>'+list.map(v=>`<option value="${escapeHtml(v.id)}">${escapeHtml(v.plate)} — ${escapeHtml(v.model)} • ${escapeHtml(v.clientName||clientName(v.clientId))}</option>`).join('');if(list.some(v=>v.id===previous))$('#recordVehicle').value=previous}
function populateDriverSelect(){
  const select=$('#recordDriver');if(!select)return;const previous=select.value,v=getVehicle($('#recordVehicle')?.value),list=drivers().filter(d=>d.status!=='inativo'&&(!v||d.clientId===v.clientId)).sort((a,b)=>{const linkedA=v&&a.vehicleId===v.id?0:1,linkedB=v&&b.vehicleId===v.id?0:1;return linkedA-linkedB+(a.fullName||'').localeCompare(b.fullName||'')});
  select.innerHTML='<option value="">Selecione...</option>'+list.map(d=>`<option value="${escapeHtml(d.id)}">${escapeHtml(d.fullName)} — ${escapeHtml(d.operation||'operação não informada')}${d.vehiclePlate?` • ${escapeHtml(d.vehiclePlate)}`:''}</option>`).join('');
  if(list.some(d=>d.id===previous))select.value=previous;else if(v){const linked=list.find(d=>d.vehicleId===v.id);if(linked)select.value=linked.id}
  updateDriverSide();
}
function renderRecordForm(){
  if(!canOperate())return go('dashboard');
  const type=$('#recordType').value;$('#weekField').classList.toggle('hidden',type!=='wash');$('#periodicityText').textContent=type==='wash'?'Lavagem: 1 registro por semana.':'Checklist/manutenção: 1 registro por mês.';
  $('#photoAreaTitle').textContent=type==='wash'?'Fotos da lavagem':'Fotos da manutenção / inspeção';$('#photoRule').textContent='2 obrigatórias';
  $('#photoOneTitle').textContent=type==='wash'?'Foto externa *':'Foto 1 *';$('#photoOneHelp').textContent=type==='wash'?'Frente/lateral do veículo após lavagem':'Evidência da condição, manutenção ou item inspecionado';
  $('#photoTwoTitle').textContent=type==='wash'?'Foto interna *':'Foto 2 *';$('#photoTwoHelp').textContent=type==='wash'?'Cabine/compartimento interno após limpeza':'Segunda evidência da manutenção ou inspeção';
  const comp=$('#recordCompetence').value||currentCompetence();$('#recordCompetence').value=comp;const [y,mm]=comp.split('-').map(Number),target=weeksInMonth(y,mm-1),oldWeek=$('#recordWeek').value;$('#recordWeek').innerHTML=Array.from({length:target},(_,i)=>`<option value="${i+1}">Semana ${i+1} de ${target}</option>`).join('');if(oldWeek&&Number(oldWeek)<=target)$('#recordWeek').value=oldWeek;
  const v=getVehicle($('#recordVehicle').value),groups=type==='wash'?washChecklist:(v?.type==='moto'?motoChecklist:carChecklist);$('#dynamicChecklist').innerHTML=groups.map(([title,items],gi)=>`<div class="check-section"><div class="check-section-title">${escapeHtml(title)}</div>${items.map((item,ii)=>checkRow(item,gi,ii)).join('')}</div>`).join('');populateDriverSelect();updateVehicleSide();checkDuplicate();
}
function checkRow(item,gi,ii){const k=`g${gi}i${ii}`;return`<div class="check-row" data-item="${escapeHtml(item)}"><div class="check-label"><strong>${escapeHtml(item)}</strong><small>Marque a condição verificada</small></div><div class="status-options"><input type="radio" id="${k}y" name="${k}" value="yes"><label class="status-yes" for="${k}y">✓ Sim</label><input type="radio" id="${k}n" name="${k}" value="no"><label class="status-no" for="${k}n">✕ Não</label><input type="radio" id="${k}a" name="${k}" value="na"><label class="status-na" for="${k}a">— N/A</label></div><div class="nc-note"><input type="text" placeholder="Descreva a não conformidade / ação necessária"></div></div>`}
$('#dynamicChecklist').addEventListener('change',e=>{if(e.target.type==='radio'){const row=e.target.closest('.check-row');row.querySelector('.nc-note').classList.toggle('show',e.target.value==='no')}});
$('#dynamicChecklist').addEventListener('click',e=>{const label=e.target.closest('.status-options label');if(!label)return;const input=document.getElementById(label.htmlFor);if(input?.checked){e.preventDefault();input.checked=false;const row=input.closest('.check-row');row?.querySelector('.nc-note')?.classList.remove('show');const note=row?.querySelector('.nc-note input');if(note)note.value=''}});
function updateVehicleSide(){const v=getVehicle($('#recordVehicle').value),w=$('#mascotWrap');if(!v){w.className='mascot-wrap empty';w.innerHTML='<span>Selecione um veículo</span>';$('#vehicleSummary').innerHTML='<p>Os dados do veículo aparecerão aqui automaticamente.</p>';return}w.className='mascot-wrap';w.innerHTML=`<img src="assets/${v.type==='moto'?'tourzinho-moto.jpg':'tourzinho-carro.jpg'}" alt="Tourzinho ${escapeHtml(v.type)}">`;$('#vehicleSummary').innerHTML=`<h3>${escapeHtml(v.model)}</h3><p><strong>Placa:</strong> ${escapeHtml(v.plate)} • <strong>Marca:</strong> ${escapeHtml(v.brand)}</p><p><strong>Tipo:</strong> ${v.type==='moto'?'Motocicleta':'Carro / Utilitário'} • <strong>Ano:</strong> ${escapeHtml(v.year||'-')}</p><p><strong>Operação:</strong> ${escapeHtml(v.clientName||v.client||clientName(v.clientId))}</p><p><strong>Último KM:</strong> ${Number(v.km||0).toLocaleString('pt-BR')}</p>`;const km=$('#recordKm');km.value='';km.min=Number(v.km||0)+1;km.placeholder=`Maior que ${Number(v.km||0).toLocaleString('pt-BR')}`;}
function updateDriverSide(){
  const d=getDriver($('#recordDriver')?.value),box=$('#driverSummary');if(!box)return;if(!d){box.innerHTML='<p>Selecione o motorista para visualizar operação e vencimentos.</p>';return}
  const cnh=domain.expiryStatus(d.cnhExpiry),mopp=domain.expiryStatus(d.moppExpiry),training=domain.expiryStatus(domain.driverTrainingDue(d,d.trainingValidityMonths||12));
  box.innerHTML=`<h3>${escapeHtml(d.fullName)}</h3><p><strong>Operação:</strong> ${escapeHtml(d.operation||'-')}</p><p><strong>Veículo vinculado:</strong> ${escapeHtml(d.vehiclePlate||'Sem vínculo fixo')}</p><div class="driver-status-row"><span class="expiry-badge ${cnh.tone}">CNH: ${escapeHtml(cnh.label)}</span><span class="expiry-badge ${mopp.tone}">MOPP: ${escapeHtml(mopp.label)}</span><span class="expiry-badge ${training.tone}">Reciclagem: ${escapeHtml(training.label)}</span></div>`;
}
function checkDuplicate(){const v=$('#recordVehicle').value,type=$('#recordType').value,comp=$('#recordCompetence').value,week=$('#recordWeek').value,dup=records().find(r=>r.vehicleId===v&&r.type===type&&r.competence===comp&&(type!=='wash'||String(r.week)===String(week))),box=$('#duplicateWarning');if(dup){box.textContent=type==='wash'?'Já existe uma lavagem deste veículo registrada nesta semana.':'Já existe um checklist deste veículo nesta competência.';box.classList.remove('hidden')}else box.classList.add('hidden');return!!dup}
['recordType','recordVehicle','recordCompetence','recordWeek'].forEach(id=>$('#'+id).addEventListener('change',renderRecordForm));
$('#recordDriver')?.addEventListener('change',()=>{const d=getDriver($('#recordDriver').value);if(d&&!$('#recordVehicle').value&&d.vehicleId){$('#recordVehicle').value=d.vehicleId;renderRecordForm();return}updateDriverSide()});

async function previewPhotos(){const arr=[];for(const id of ['photoOne','photoTwo']){const f=$('#'+id).files[0];if(f)arr.push({id,src:await storage.compressImage(f,650,.55)})}$('#photoPreview').innerHTML=arr.map(x=>`<div class="photo-preview-card"><img src="${x.src}"><button type="button" class="photo-remove" data-clear-photo="${escapeHtml(x.id)}" title="Excluir esta foto">×</button></div>`).join('')}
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
  e.preventDefault();if(!canOperate())return toast('Seu perfil é somente leitura.','error');const type=$('#recordType').value,v=getVehicle($('#recordVehicle').value),driver=getDriver($('#recordDriver').value);if(!v)return toast('Selecione um veículo.','error');if(!v.clientId)return toast('Este veículo precisa ser vinculado a um cliente antes do registro.','error');if(!driver)return toast('Selecione um motorista cadastrado.','error');if(driver.clientId!==v.clientId)return toast('Motorista e veículo precisam pertencer ao mesmo cliente/operação.','error');if(checkDuplicate())return toast('Registro duplicado bloqueado.','error');const kmNow=Number($('#recordKm').value),kmPrev=Number(v.km||0);if(!Number.isFinite(kmNow)||kmNow<=kmPrev)return toast(`O KM atual deve ser maior que o último registrado (${kmPrev.toLocaleString('pt-BR')}).`,'error');if(!signatureDirty)return toast('A assinatura digital é obrigatória para concluir o registro.','error');
  const rows=$$('.check-row'),items={};let missing=0;rows.forEach(row=>{const checked=row.querySelector('input[type=radio]:checked');if(!checked){missing++;return}const item=row.dataset.item;items[item]={status:checked.value,note:checked.value==='no'?row.querySelector('.nc-note input').value.trim():''}});if(missing)return toast(`Faltam ${missing} item(ns) do checklist.`,'error');
  const now=new Date(),competence=$('#recordCompetence').value,week=type==='wash'?Number($('#recordWeek').value):null,code=type==='wash'?`LAV-${v.plate}-${competence.replace('-','')}-W${String(week).padStart(2,'0')}`:`CHK-${v.plate}-${competence.replace('-','')}`,id=recordDocId(type,v.plate,competence,week);
  let photos={};try{photos=await uploadRecordPhotos(type,v,id,competence)}catch(err){console.error(err);if(err.message==='PHOTOS_REQUIRED')return toast('Anexe as duas fotos obrigatórias do registro.','error');return toast(isMaster()?`Drive: ${err.message||'falha ao armazenar evidências'}`:'Não foi possível armazenar as evidências fotográficas. Tente novamente ou acione o responsável.','error')}
  let signature=null;try{const blob=await signatureBlob();const sf=new File([blob],`${id}-assinatura.png`,{type:'image/png'});signature=await storage.upload(sf,{clientId:v.clientId,clientName:v.clientName||clientName(v.clientId),plate:v.plate,competence,recordType:type==='wash'?'lavagem':'manutencao',recordId:id,fileName:`${id}-assinatura.png`})}catch(err){console.error(err);return toast(isMaster()?`Assinatura/Drive: ${err.message||'falha no armazenamento'}`:'Não foi possível armazenar a assinatura digital. Tente novamente.','error')}
  const rec={id,code,type,clientId:v.clientId,clientName:v.clientName||clientName(v.clientId),vehicleId:v.id,vehiclePlate:v.plate,vehicleModel:v.model,vehicleSnapshot:domain.buildVehicleSnapshot(v),km:kmNow,previousKm:kmPrev,responsible:$('#recordResponsible').value.trim()||userLabel(),driverId:driver.id,driver:driver.fullName,driverOperation:driver.operation||'',driverSnapshot:domain.buildDriverSnapshot(driver),signature,signatureAt:now.toISOString(),competence,week,items,photos,notes:$('#recordNotes').value.trim(),createdAt:now.toISOString(),createdAtClient:now.toISOString(),createdBy:auth.currentUser.uid,createdByEmail:auth.currentUser.email||''};
  const collectionName=type==='wash'?'lavagens':'checklists',ref=db.collection(collectionName).doc(id),vehicleRef=db.collection('veiculos').doc(v.id);
  try{await db.runTransaction(async tx=>{const existing=isMaster()?await tx.get(ref):null,latest=await tx.get(vehicleRef);if(existing?.exists)throw new Error('DUPLICATE');if(Number(latest.data()?.km||0)!==rec.previousKm)throw new Error('KM_CHANGED');tx.set(ref,{...rec,createdAt:FieldValue.serverTimestamp()});tx.set(vehicleRef,{km:rec.km,lastRecordId:id,lastRecordType:type,updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true})});toast(`Registro ${code} salvo com rastreabilidade.`,'success');playCompletionChime();resetRecordForm();go('historico')}catch(err){console.error(err);toast(err.message==='DUPLICATE'?'Este registro já existe no Firebase.':err.message==='KM_CHANGED'?'O KM foi atualizado por outro usuário. Confira o veículo e tente novamente.':'Não foi possível salvar. Verifique a conexão e as regras do Firestore.','error')}
};
function resetRecordForm(){const responsible=$('#recordResponsible').value||userLabel();$('#recordForm').reset();$('#recordResponsible').value=responsible;$('#recordCompetence').value=currentCompetence();$('#photoPreview').innerHTML='';clearSignaturePad();$('#signatureDateTime').textContent='Data/hora serão registradas ao salvar.';renderRecordForm()}
$('#resetRecord').onclick=resetRecordForm;

function renderFleet(){
  const vs=[...vehicles()].sort((a,b)=>a.plate.localeCompare(b.plate));
  $('#fleetList').innerHTML=vs.length?`<table class="data-table"><thead><tr><th>Placa</th><th>Veículo</th><th>Tipo</th><th>Operação</th><th>KM</th><th>Status</th><th></th></tr></thead><tbody>${vs.map(v=>`<tr><td><strong>${escapeHtml(v.plate)}</strong></td><td>${escapeHtml(v.brand)} ${escapeHtml(v.model)}</td><td>${v.type==='moto'?'Moto':'Carro/Util.'}</td><td>${escapeHtml(v.clientName||v.client||clientName(v.clientId))}</td><td>${Number(v.km||0).toLocaleString('pt-BR')}</td><td><span class="badge ${v.status==='ativo'?'active':'inactive'}">${escapeHtml(v.status)}</span></td><td><div class="table-actions">${canManageFleet()?`<button class="btn btn-ghost btn-small" data-portal-action="editVehicle" data-portal-id="${escapeHtml(v.id)}">Editar</button>`:''}<button class="btn btn-ghost btn-small" data-portal-action="vehicleTimeline" data-portal-id="${escapeHtml(v.id)}">Histórico</button></div></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum veículo disponível neste escopo.</div>';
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

function populateDriverVehicleOptions(clientId,selected=''){
  const el=$('#driverVehicle');if(!el)return;const list=vehicles().filter(v=>v.status==='ativo'&&(!clientId||v.clientId===clientId)).sort((a,b)=>a.plate.localeCompare(b.plate));
  el.innerHTML='<option value="">Sem vínculo atual</option>'+list.map(v=>`<option value="${escapeHtml(v.id)}">${escapeHtml(v.plate)} — ${escapeHtml(v.brand)} ${escapeHtml(v.model)}</option>`).join('');
  if(list.some(v=>v.id===selected))el.value=selected;
}
function driverDocumentState(d){
  const states=[domain.expiryStatus(d.cnhExpiry),domain.expiryStatus(d.moppExpiry),domain.expiryStatus(domain.driverTrainingDue(d,d.trainingValidityMonths||12))];
  if(states.some(s=>s.key==='vencido'))return{label:'Vencido',tone:'red'};
  if(states.some(s=>s.key==='critico'))return{label:'Crítico',tone:'orange'};
  if(states.some(s=>s.key==='atencao'))return{label:'Atenção',tone:'yellow'};
  if(states.some(s=>s.key==='sem-data'))return{label:'Incompleto',tone:'neutral'};
  return{label:'Regular',tone:'green'};
}
function renderDrivers(){
  if(!canReadDrivers())return go('dashboard');populateClientControls();const term=($('#driverSearch')?.value||'').toLowerCase(),clientId=$('#driverClientFilter')?.value||'',statusFilter=$('#driverStatusFilter')?.value||'',documentFilter=$('#driverDocumentFilter')?.value||'';
  const list=drivers().filter(d=>{const text=`${d.fullName||''} ${d.operation||''} ${d.vehiclePlate||''} ${d.registration||''}`.toLowerCase(),states=[domain.expiryStatus(d.cnhExpiry),domain.expiryStatus(d.moppExpiry),domain.expiryStatus(domain.driverTrainingDue(d,d.trainingValidityMonths||12))];let documentOk=true;if(documentFilter==='vencido')documentOk=states.some(s=>s.key==='vencido');if(documentFilter==='critico')documentOk=states.some(s=>s.key==='critico'||s.key==='atencao');if(documentFilter==='sem-data')documentOk=states.some(s=>s.key==='sem-data');return(!term||text.includes(term))&&(!clientId||d.clientId===clientId)&&(!statusFilter||d.status===statusFilter)&&documentOk}).sort((a,b)=>(a.fullName||'').localeCompare(b.fullName||''));
  $('#driverList').innerHTML=list.length?`<table class="data-table"><thead><tr><th>Motorista</th><th>Cliente / operação</th><th>Veículo atual</th><th>CNH</th><th>MOPP</th><th>Reciclagem</th><th>Status geral</th><th></th></tr></thead><tbody>${list.map(d=>{const cnh=domain.expiryStatus(d.cnhExpiry),mopp=domain.expiryStatus(d.moppExpiry),training=domain.expiryStatus(domain.driverTrainingDue(d,d.trainingValidityMonths||12)),overall=driverDocumentState(d),docs=getDriverDocs(d.id);return`<tr><td><strong>${escapeHtml(d.fullName)}</strong><br><small>${escapeHtml(d.registration||'Sem matrícula')}</small></td><td>${escapeHtml(d.clientName||clientName(d.clientId))}<br><small>${escapeHtml(d.operation||'-')}</small></td><td>${escapeHtml(d.vehiclePlate||'Sem vínculo')}</td><td><span class="expiry-badge ${cnh.tone}">${escapeHtml(cnh.label)}</span></td><td><span class="expiry-badge ${mopp.tone}">${escapeHtml(mopp.label)}</span></td><td><span class="expiry-badge ${training.tone}">${escapeHtml(training.label)}</span></td><td><span class="expiry-badge ${overall.tone}">${overall.label}</span></td><td><div class="table-actions"><button class="btn btn-ghost btn-small" type="button" data-portal-action="openDriver" data-portal-id="${escapeHtml(d.id)}">Detalhes</button>${canManageDrivers()?`<button class="btn btn-ghost btn-small" type="button" data-portal-action="editDriver" data-portal-id="${escapeHtml(d.id)}">Editar</button>`:''}${can('verDocumentos')?`<button class="btn btn-ghost btn-small" type="button" data-portal-action="openDriverMopp" data-portal-id="${escapeHtml(d.id)}">Documentos</button>`:''}</div></td></tr>`}).join('')}</tbody></table>`:'<div class="empty-state">Nenhum motorista encontrado com os filtros informados.</div>';
  applyPermissionsUI();
}
function resetDriverForm(){
  if(!canManageDrivers())return;$('#driverForm').reset();$('#driverId').value='';$('#driverStatus').value='ativo';$('#driverTrainingMonths').value='12';$('#driverRegisteredAt').value=new Date().toISOString().slice(0,10);$('#driverClient').disabled=false;$('#driverFormTitle').textContent='Novo motorista';populateClientControls();populateDriverVehicleOptions('');
}
function openDriverForm(){if(!canManageDrivers())return;driverFormOpen=true;resetDriverForm();$('#driverFormCard').classList.remove('hidden');$('#driverFormCard').scrollIntoView({behavior:'smooth',block:'start'})}
function closeDriverForm(){driverFormOpen=false;resetDriverForm();$('#driverFormCard').classList.add('hidden')}
$('#newDriverBtn')?.addEventListener('click',openDriverForm);$('#cancelDriver')?.addEventListener('click',closeDriverForm);
$('#driverClient')?.addEventListener('change',()=>populateDriverVehicleOptions($('#driverClient').value));
['driverSearch','driverClientFilter','driverDocumentFilter','driverStatusFilter'].forEach(id=>$('#'+id)?.addEventListener(id==='driverSearch'?'input':'change',renderDrivers));
window.editDriver=id=>{
  if(!canManageDrivers())return;const d=getDriver(id),secure=getDriverDocs(id)||{};if(!d)return;driverFormOpen=true;$('#driverFormCard').classList.remove('hidden');populateClientControls();
  Object.entries({driverId:d.id,driverFullName:d.fullName,driverStatus:d.status,driverClient:d.clientId,driverOperation:d.operation,driverRegistration:d.registration,driverPhone:secure.phone,driverRegisteredAt:d.registeredAt,driverCnhExpiry:d.cnhExpiry,driverMoppExpiry:d.moppExpiry,driverLastTraining:d.lastTrainingDate,driverTrainingMonths:d.trainingValidityMonths||12,driverCnhNumber:secure.cnhNumber,driverCnhCategory:secure.cnhCategory,driverNotes:d.notes}).forEach(([key,value])=>{const el=$('#'+key);if(el)el.value=value??''});
  populateDriverVehicleOptions(d.clientId,d.vehicleId||'');$('#driverClient').disabled=true;$('#driverFormTitle').textContent=`Editar ${d.fullName}`;$('#driverFormCard').scrollIntoView({behavior:'smooth',block:'start'});
};
window.openDriver=id=>{
  const d=getDriver(id);if(!d||!canReadDrivers())return;closePortalModal();const cnh=domain.expiryStatus(d.cnhExpiry),mopp=domain.expiryStatus(d.moppExpiry),trainingDue=domain.driverTrainingDue(d,d.trainingValidityMonths||12),training=domain.expiryStatus(trainingDue),history=(d.linkHistory||[]).slice().reverse();
  $('#modalContent').innerHTML=`<div class="report"><div class="report-header"><img src="assets/logo-transtour.png" alt="TransTour" class="report-logo"><div><p class="eyebrow">Gestão de motoristas</p><h2>${escapeHtml(d.fullName)}</h2></div></div><div class="report-meta"><div><small>Cliente</small><strong>${escapeHtml(d.clientName||clientName(d.clientId))}</strong></div><div><small>Operação / percurso</small><strong>${escapeHtml(d.operation||'-')}</strong></div><div><small>Veículo atual</small><strong>${escapeHtml(d.vehiclePlate||'Sem vínculo')}</strong></div><div><small>Cadastro</small><strong>${escapeHtml(d.registeredAt||'-')}</strong></div><div><small>CNH</small><strong class="expiry-text ${cnh.tone}">${escapeHtml(d.cnhExpiry||'-')} • ${escapeHtml(cnh.label)}</strong></div><div><small>MOPP</small><strong class="expiry-text ${mopp.tone}">${escapeHtml(d.moppExpiry||'-')} • ${escapeHtml(mopp.label)}</strong></div><div><small>Última reciclagem</small><strong>${escapeHtml(d.lastTrainingDate||'-')}</strong></div><div><small>Próxima reciclagem</small><strong class="expiry-text ${training.tone}">${escapeHtml(trainingDue||'-')} • ${escapeHtml(training.label)}</strong></div><div><small>Status</small><strong>${escapeHtml(d.status||'ativo')}</strong></div></div><div class="report-items"><h3>Histórico de vínculos</h3>${history.length?history.map(h=>`<div class="report-item"><span>${escapeHtml(h.vehiclePlate||'Sem veículo')} • ${escapeHtml(h.operation||'-')}</span><strong>${escapeHtml((h.startedAt||'').slice(0,10))}</strong></div>`).join(''):'<div class="empty-state">Ainda não há alterações de vínculo.</div>'}</div>${d.notes&&canManageDrivers()?`<p class="report-notes"><strong>Observações:</strong> ${escapeHtml(d.notes)}</p>`:''}<div id="driverCertificatePanel"></div></div>`;$('#modal').classList.remove('hidden');renderDriverCertificates(id);
};
window.openDriverMopp=id=>window.openDriver(id);
$('#driverForm')?.addEventListener('submit',async e=>{
  e.preventDefault();if(!canManageDrivers())return toast('Seu perfil não permite alterar motoristas.','error');const id=$('#driverId').value||uid('MOT'),existing=getDriver(id),clientId=$('#driverClient').value||existing?.clientId;if(!clientId)return toast('Selecione o cliente/operação.','error');const vehicle=getVehicle($('#driverVehicle').value),secureBefore=getDriverDocs(id)||{},now=new Date().toISOString(),registeredAt=$('#driverRegisteredAt').value||now.slice(0,10),operation=$('#driverOperation').value.trim();
  if(vehicle&&vehicle.clientId!==clientId)return toast('O veículo precisa pertencer ao mesmo cliente do motorista.','error');

  let linkHistory=Array.isArray(existing?.linkHistory)?existing.linkHistory.slice(-49):[];if(!existing||existing.vehicleId!==(vehicle?.id||'')||existing.operation!==operation)linkHistory.push({vehicleId:vehicle?.id||'',vehiclePlate:vehicle?.plate||'',operation,startedAt:now,changedBy:auth.currentUser.uid});
  const publicData={id,fullName:$('#driverFullName').value.trim(),clientId,clientName:clientName(clientId),operation,vehicleId:vehicle?.id||'',vehiclePlate:vehicle?.plate||'',registration:$('#driverRegistration').value.trim(),registeredAt,status:$('#driverStatus').value,cnhExpiry:$('#driverCnhExpiry').value,moppExpiry:$('#driverMoppExpiry').value,lastTrainingDate:$('#driverLastTraining').value,trainingValidityMonths:Number($('#driverTrainingMonths').value||12),notes:$('#driverNotes').value.trim(),linkHistory,updatedAtClient:now,updatedBy:auth.currentUser.uid};
  const secureData={id,clientId,cnhNumber:$('#driverCnhNumber').value.trim(),cnhCategory:$('#driverCnhCategory').value.trim().toUpperCase(),phone:$('#driverPhone').value.trim(),updatedAtClient:now,updatedBy:auth.currentUser.uid};
  try{const batch=db.batch();batch.set(db.collection('motoristas').doc(id),{...publicData,updatedAt:FieldValue.serverTimestamp(),...(existing?{}:{createdAt:FieldValue.serverTimestamp(),createdBy:auth.currentUser.uid})},{merge:true});batch.set(db.collection('motoristasDocumentos').doc(id),{...secureData,updatedAt:FieldValue.serverTimestamp()},{merge:true});if(existing?.vehicleId&&existing.vehicleId!==vehicle?.id)batch.set(db.collection('veiculos').doc(existing.vehicleId),{currentDriverId:'',currentDriverName:'',updatedAt:FieldValue.serverTimestamp()},{merge:true});if(vehicle)batch.set(db.collection('veiculos').doc(vehicle.id),{currentDriverId:id,currentDriverName:publicData.fullName,updatedAt:FieldValue.serverTimestamp()},{merge:true});await batch.commit();toast('Motorista salvo com vínculo e governança documental.','success');closeDriverForm()}catch(err){console.error(err);toast('Não foi possível salvar o motorista. Confira as regras do Firestore.','error')}
});

function renderHistory(){
  const term=$('#historySearch').value.toLowerCase(),type=$('#historyType').value,month=$('#historyMonth').value,ncf=$('#historyNc').value,clientId=selectedDashboardClient();
  const rs=records().filter(r=>{const v=getVehicle(r.vehicleId)||{},text=`${r.vehiclePlate} ${r.vehicleModel} ${v.brand||''} ${r.clientName||''} ${r.driver||''} ${r.driverOperation||''}`.toLowerCase(),nc=recordNCCount(r)>0;return(!clientId||r.clientId===clientId)&&(!term||text.includes(term))&&(!type||r.type===type)&&(!month||r.competence===month)&&(!ncf||(ncf==='nc'?nc:!nc))}).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  $('#historyTable').innerHTML=rs.length?`<table class="data-table"><thead><tr><th>Código</th><th>Data/hora</th><th>Cliente</th><th>Tipo</th><th>Veículo</th><th>KM</th><th>Responsável</th><th>Motorista</th><th>NC</th><th></th></tr></thead><tbody>${rs.map(r=>`<tr><td><strong>${escapeHtml(r.code)}</strong></td><td>${formatDateTime(r.createdAt)}</td><td>${escapeHtml(r.clientName||clientName(r.clientId))}</td><td>${r.type==='wash'?'Lavagem':'Checklist'}</td><td>${escapeHtml(r.vehiclePlate)} — ${escapeHtml(r.vehicleModel)}</td><td>${Number(r.km).toLocaleString('pt-BR')}</td><td>${escapeHtml(r.responsible)}</td><td>${escapeHtml(r.driver||'-')}</td><td><span class="badge ${recordNCCount(r)?'nc':'ok'}">${recordNCCount(r)}</span></td><td><button class="btn btn-ghost btn-small" data-portal-action="openReport" data-portal-id="${escapeHtml(r.id)}">Ver / PDF</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum registro encontrado com os filtros informados.</div>'
}
['historySearch','historyType','historyMonth','historyNc'].forEach(id=>$('#'+id).addEventListener(id==='historySearch'?'input':'change',renderHistory));
window.openReport=async id=>{
  const r=records().find(x=>x.id===id);if(!r||!can('verRegistros'))return;closePortalModal();const reportEpoch=sessionEpoch;const v=getVehicle(r.vehicleId)||{},items=Object.entries(r.items||{});$('#modalContent').innerHTML='<div class="empty-state">Carregando relatório e evidências...</div>';$('#modal').classList.remove('hidden');
  const photoRefs=Object.values(r.photos||{}).filter(Boolean);const photoUrls=[];for(const ref of photoRefs){try{const u=await storage.resolve(ref);if(u)photoUrls.push(u)}catch(err){console.warn('Falha ao carregar evidência',err)}}let signatureUrl='';if(r.signature){try{signatureUrl=await storage.resolve(r.signature)}catch(err){console.warn('Falha ao carregar assinatura',err)}}
  if(reportEpoch!==sessionEpoch||$('#modal').classList.contains('hidden'))return;$('#modalContent').innerHTML=`<div class="report"><div class="report-header"><img src="assets/logo-transtour.png" alt="TransTour Logística" class="report-logo"><div><p class="eyebrow">TransTour Logística • Registro eletrônico</p><h2>${r.type==='wash'?'Checklist de Lavagem':'Checklist / Manutenção'}</h2></div></div><div class="report-meta"><div><small>Código</small><strong>${escapeHtml(r.code)}</strong></div><div><small>Cliente</small><strong>${escapeHtml(r.clientName||clientName(r.clientId))}</strong></div><div><small>Veículo</small><strong>${escapeHtml(r.vehiclePlate)} — ${escapeHtml(r.vehicleModel)}</strong></div><div><small>Tipo</small><strong>${v.type==='moto'?'Motocicleta':'Carro / Utilitário'}</strong></div><div><small>KM</small><strong>${Number(r.km).toLocaleString('pt-BR')}</strong></div><div><small>Responsável</small><strong>${escapeHtml(r.responsible)}</strong></div><div><small>Motorista / condutor</small><strong>${escapeHtml(r.driver||'-')}</strong></div><div><small>Operação / percurso</small><strong>${escapeHtml(r.driverOperation||r.driverSnapshot?.operation||'-')}</strong></div><div><small>Data/hora</small><strong>${formatDateTime(r.createdAt)}</strong></div></div><div class="report-items">${items.map(([k,x])=>`<div class="report-item"><span>${escapeHtml(k)}${x.note?`<br><small>${escapeHtml(x.note)}</small>`:''}</span><strong>${x.status==='yes'?'SIM':x.status==='no'?'NÃO':'N/A'}</strong></div>`).join('')}</div>${r.notes?`<p class="report-notes"><strong>Observações:</strong> ${escapeHtml(r.notes)}</p>`:''}${photoUrls.length?`<div class="report-photos">${photoUrls.map(u=>`<img src="${escapeHtml(u)}">`).join('')}</div>`:''}<div class="report-signature"><span>Assinatura digital do responsável</span>${signatureUrl?`<img src="${escapeHtml(signatureUrl)}" class="report-signature-image" alt="Assinatura digital">`:''}<strong>${escapeHtml(r.responsible)}</strong><small>${formatDateTime(r.signatureAt||r.createdAt)}</small></div><div class="report-actions"><button class="btn btn-primary" onclick="window.print()">Gerar / Imprimir PDF</button></div></div>`
};
$('#modalClose').onclick=closePortalModal;$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))closePortalModal()});
$('#exportCsvBtn').onclick=()=>{if(role()==='cliente')return;const rs=records();if(!rs.length)return toast('Não há registros para exportar.');const rows=[['Código','Data','Cliente','Tipo','Placa','Modelo','KM','Responsável','Competência','Semana','Não conformidades','Observações'],...rs.map(r=>[r.code,r.createdAt,r.clientName||clientName(r.clientId),r.type,r.vehiclePlate,r.vehicleModel,r.km,r.responsible,r.competence,r.week||'',recordNCCount(r),r.notes||''])],csv='\ufeff'+rows.map(row=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(';')).join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='transtour_registros_frota.csv';a.click();URL.revokeObjectURL(a.href)};

function renderConfig(){
  if(!can('gerenciarUsuarios'))return go('dashboard');
  if(isMaster())$('#configStats').innerHTML=[['Carro',carChecklist.reduce((a,x)=>a+x[1].length,0)],['Moto',motoChecklist.reduce((a,x)=>a+x[1].length,0)],['Lavagem',washChecklist.reduce((a,x)=>a+x[1].length,0)]].map(([l,n])=>`<div class="config-stat"><strong>${n}</strong><span>${l}</span></div>`).join('');
  if(isMaster())$('#firebaseInfo').innerHTML=`<div class="firebase-ok"><span class="status-dot"></span><div><strong>Firebase conectado</strong><small>Projeto: trans-tour-gestao-de-frota</small></div></div><div class="env-grid"><div><small>Usuário</small><strong>${escapeHtml(auth.currentUser?.email||'-')}</strong></div><div><small>Perfil</small><strong>${ROLE_LABELS[role()]}</strong></div><div><small>Clientes</small><strong>${clients().length}</strong></div><div><small>Veículos visíveis</small><strong>${vehicles().length}</strong></div><div><small>Registros visíveis</small><strong>${records().length}</strong></div><div><small>Evidências</small><strong>${escapeHtml(storage.modeLabel())}</strong></div></div>`;
  if(isMaster())renderClientAdmin();populateClientControls();renderProfileAdmin();
}
function renderClientAdmin(){
  $('#clientList').innerHTML=clients().length?`<table class="data-table"><thead><tr><th>Cliente</th><th>Código</th><th>Status</th><th></th></tr></thead><tbody>${clients().sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<tr><td><strong>${escapeHtml(c.name)}</strong></td><td>${escapeHtml(c.code||c.id)}</td><td><span class="badge ${c.status==='ativo'?'active':'inactive'}">${escapeHtml(c.status||'ativo')}</span></td><td><button class="btn btn-ghost btn-small" data-portal-action="editClient" data-portal-id="${escapeHtml(c.id)}">Editar</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty-state">Nenhum cliente cadastrado.</div>';
}
function clearClientForm(){ $('#clientForm').reset();$('#clientId').value='';$('#clientStatus').value='ativo' }
$('#cancelClient').onclick=clearClientForm;
$('#clientForm').onsubmit=async e=>{e.preventDefault();if(!isMaster())return;const name=$('#clientName').value.trim(),code=$('#clientCode').value.trim(),id=$('#clientId').value||slugify(code||name);if(!id||!name)return toast('Informe o nome do cliente.','error');try{await db.collection('clientes').doc(id).set({id,name,code:code||id,status:$('#clientStatus').value,updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});toast('Cliente salvo.','success');clearClientForm()}catch(err){console.error(err);toast('Não foi possível salvar o cliente.','error')}};
window.editClient=id=>{const c=clients().find(x=>x.id===id);if(!c)return;$('#clientId').value=c.id;$('#clientName').value=c.name||'';$('#clientCode').value=c.code||'';$('#clientStatus').value=c.status||'ativo'};

$('#backfillRecordsBtn').onclick=async()=>{
  if(!isMaster())return;const pending=records().filter(r=>!r.clientId);if(!pending.length)return toast('Não há registros antigos sem vínculo de cliente.','success');let done=0,skipped=0;
  for(const r of pending){const v=getVehicle(r.vehicleId);if(!v?.clientId){skipped++;continue}const col=r.type==='wash'?'lavagens':'checklists';try{await db.collection(col).doc(r.id).set({clientId:v.clientId,clientName:v.clientName||clientName(v.clientId),updatedAt:FieldValue.serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});done++}catch(err){console.error(err);skipped++}}
  toast(`Migração concluída: ${done} registro(s) vinculados; ${skipped} pendente(s).`,skipped?'':'success');
};

function clearSubscriptions(){unsubscribers.forEach(fn=>{try{fn()}catch{}});unsubscribers=[];SNAP.vehicles={};SNAP.lavagens={};SNAP.checklists={};SNAP.drivers={};SNAP.driverDocs={}}
function mergeBuckets(name,type){const all=Object.values(SNAP[name]).flat();const map=new Map(all.map(x=>[x.id,x]));if(name==='vehicles')DATA.vehicles=[...map.values()];else if(name==='drivers')DATA.drivers=[...map.values()];else if(name==='driverDocs')DATA.driverDocs=[...map.values()];else{const normalized=[...map.values()].map(x=>({...x,type:x.type||type}));DATA.records=[...DATA.records.filter(r=>r.type!==type),...normalized]}}
function subscribeScopedCollection(collection,name,type){
  const epoch=sessionEpoch;
  if(isMaster()){
    const unsub=db.collection(collection).onSnapshot(s=>{if(epoch!==sessionEpoch)return;SNAP[name].all=s.docs.map(d=>normalizeDoc(d,type));mergeBuckets(name,type);afterDataChange()},firebaseError);unsubscribers.push(unsub);return;
  }
  const ids=SESSION.profile?.clientesPermitidos||[];if(!ids.length){SNAP[name]={};mergeBuckets(name,type);afterDataChange();return}
  ids.forEach(clientId=>{const unsub=db.collection(collection).where('clientId','==',clientId).onSnapshot(s=>{if(epoch!==sessionEpoch)return;SNAP[name][clientId]=s.docs.map(d=>normalizeDoc(d,type));mergeBuckets(name,type);afterDataChange()},firebaseError);unsubscribers.push(unsub)});
}
function subscribeClients(){
  const epoch=sessionEpoch;
  if(isMaster())unsubscribers.push(db.collection('clientes').onSnapshot(s=>{if(epoch!==sessionEpoch)return;DATA.clients=s.docs.map(d=>({...d.data(),id:d.id}));ensureCoreClients();afterDataChange()},firebaseError));
  else (SESSION.profile?.clientesPermitidos||[]).forEach(id=>unsubscribers.push(db.collection('clientes').doc(id).onSnapshot(d=>{if(epoch!==sessionEpoch)return;DATA.clients=DATA.clients.filter(c=>c.id!==id);if(d.exists)DATA.clients.push({...d.data(),id:d.id});afterDataChange()},firebaseError)));
}
let coreSeeded=false;
async function ensureCoreClients(){if(!isMaster()||coreSeeded||DATA.clients.length) return;coreSeeded=true;const core=[['ac-camargo','A.C. Camargo','AC-CAMARGO'],['albert-einstein','Hospital Israelita Albert Einstein','EINSTEIN'],['hapvida','Hapvida','HAPVIDA']];try{const batch=db.batch();core.forEach(([id,name,code])=>batch.set(db.collection('clientes').doc(id),{id,name,code,status:'ativo',createdAt:FieldValue.serverTimestamp(),createdBy:auth.currentUser.uid},{merge:true}));await batch.commit()}catch(err){console.warn('Não foi possível criar clientes iniciais:',err)}}
function subscribeData(){clearSubscriptions();DATA.vehicles=[];DATA.records=[];DATA.drivers=[];DATA.driverDocs=[];DATA.clients=[];DATA.users=[];DATA.preprofiles=[];subscribeClients();if(can('verFrota'))subscribeScopedCollection('veiculos','vehicles');if(can('verRegistros')){subscribeScopedCollection('lavagens','lavagens','wash');subscribeScopedCollection('checklists','checklists','check')}if(canReadDrivers()){if(role()==='cliente'){refreshClientDrivers();const timer=setInterval(refreshClientDrivers,300000);unsubscribers.push(()=>clearInterval(timer))}else subscribeScopedCollection('motoristas','drivers')}if(canManageDrivers())subscribeScopedCollection('motoristasDocumentos','driverDocs');afterDataChange()}
function firebaseError(err){console.error(err);toast('Erro ao sincronizar com o Firebase. Confira as regras e o perfil de acesso.','error')}
function afterDataChange(){if(!appReady){appReady=true;$('#loadingState')?.classList.add('hidden')}populateDashboardFilters(true);populateVehicleSelect();populateDriverSelect();applyPermissionsUI();renderCurrent()}

async function ensureUserProfile(user){
  const email=(user.email||'').toLowerCase(),ref=db.collection('usuarios').doc(user.uid),snap=await ref.get(),current=snap.exists?snap.data():null;
  if(email===BOOTSTRAP_MASTER_EMAIL){
    const pin=db.collection('configuracoes').doc('seguranca'),ps=await pin.get();
    if(ps.exists&&ps.data().masterUid!==user.uid)throw new Error('MASTER_UID_MISMATCH');
    if(!ps.exists)await pin.set({masterUid:user.uid});
    const master={email,nome:current?.nome||user.displayName||email.split('@')[0],role:'master',clientesPermitidos:[],ativo:true};
    if(!current||current.role!=='master'||current.ativo===false)await ref.set(master,{merge:true});
    return {...current,...master,id:user.uid};
  }
  if(!current||String(current.email||'').toLowerCase()!==email)return{email,role:'pendente',clientesPermitidos:[],id:user.uid};
  return {...access.effective(current,email),id:user.uid};
}
function showLogin(show){$('#loginScreen').classList.toggle('hidden',!show);$('.app-shell').classList.toggle('auth-locked',show)}
$('#loginForm').onsubmit=async e=>{e.preventDefault();startAmbientMusic();const email=$('#loginEmail').value.trim(),password=$('#loginPassword').value;$('#loginError').textContent='';$('#loginBtn').disabled=true;try{await auth.signInWithEmailAndPassword(email,password)}catch(err){console.error(err);$('#loginError').textContent='E-mail ou senha inválidos, ou acesso não autorizado.'}finally{$('#loginBtn').disabled=false}};
$('#audioToggle').onclick=()=>setMusicEnabled(!musicEnabled||ambientAudio.paused);$('#themeToggle').onclick=toggleTheme;$('#compactToggle').onclick=toggleCompact;applyDisplayPrefs();$('#logoutBtn').onclick=()=>auth.signOut();

auth.onAuthStateChanged(async user=>{
  if(!user){showLogin(true);resetV7Session();DATA.vehicles=[];DATA.records=[];DATA.drivers=[];DATA.driverDocs=[];DATA.clients=[];SESSION.profile=null;appReady=false;clearSubscriptions();stopAmbientMusic();showLogin(true);return}
  try{SESSION.profile=await ensureUserProfile(user)}catch(err){console.error(err);SESSION.profile={email:user.email||'',nome:userLabel(),role:'pendente',clientesPermitidos:[]}}
  if(!SESSION.profile?.role||SESSION.profile.role==='pendente'){
    $('#loginError').textContent='Seu usuário está autenticado, mas o perfil operacional ainda não foi liberado pelo administrador.';showLogin(true);await auth.signOut();return;
  }
  showLogin(false);$('#userEmail').textContent=user.email||'Usuário';$('#recordResponsible').value=userLabel();$('#recordCompetence').value=currentCompetence();updateAudioButton();startAmbientMusic();applyPermissionsUI();subscribeData();go('dashboard');watchOwnProfile(user);
});

$('#recordCompetence').value=currentCompetence();

 document.addEventListener('click',e=>{const b=e.target.closest('[data-portal-action]');if(!b)return;const action=b.dataset.portalAction;if(['editClient','editDriver','editVehicle','openDriver','openDriverMopp','openReport','vehicleTimeline'].includes(action))window[action]?.(b.dataset.portalId);});
