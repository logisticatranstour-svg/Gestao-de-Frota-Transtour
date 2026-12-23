/* Política compartilhada pelo portal e pelo gateway. Sem segredos. */
var TT_ACCESS = (function(){
  const MASTER_EMAIL='roberto.cardoso@transtour.com.br';
  const basic=['verFrota','verRegistros','verMotoristas','verDocumentos'];
  const operate=[...basic,'lancarRegistros'];
  const max={master:[...operate,'gerenciarFrota','gerenciarMotoristas','gerenciarUsuarios','baixarDocumentos'],coordenacao:[...operate,'gerenciarFrota','gerenciarMotoristas','gerenciarUsuarios'],supervisor:[...operate,'gerenciarUsuarios'],colaborador:operate,motorista:operate,cliente:basic,consulta:['verFrota','verRegistros'],pendente:[]};
  const deps={verDocumentos:['verMotoristas'],lancarRegistros:['verFrota','verRegistros','verMotoristas'],gerenciarFrota:['verFrota'],gerenciarMotoristas:['verMotoristas','verFrota','verDocumentos','gerenciarFrota']};
  function role(r){return r==='operador'?'colaborador':Object.prototype.hasOwnProperty.call(max,r)?r:'pendente'}
  function effective(p,email){const r=String(email||'').toLowerCase()===MASTER_EMAIL?'master':p&&p.ativo!==false&&role(p.role)!=='master'?role(p.role):'pendente';return{...(p||{}),role:r,clientesPermitidos:r==='master'?[]:Array.isArray(p?.clientesPermitidos)?p.clientesPermitidos:[]};}
  function permissions(p){const allowed=max[role(p?.role)]||[],requested=p?.role==='master'||p?.permissoes===undefined?allowed:Array.isArray(p.permissoes)?p.permissoes:[];const taken=allowed.filter(k=>requested.includes(k));return taken.filter(k=>(deps[k]||[]).every(d=>taken.includes(d)));}
  function can(p,key,clientId){return !!p&&p.ativo!==false&&permissions(p).includes(key)&&(clientId===undefined||p.role==='master'||(p.clientesPermitidos||[]).includes(clientId));}
  function canDelegate(actor,target){if(!can(actor,'gerenciarUsuarios')||!target||!Array.isArray(target.clientesPermitidos)||!target.clientesPermitidos.length)return false;const r=role(target.role);if(!['coordenacao','supervisor','colaborador','motorista','cliente','consulta'].includes(r))return false;if(actor.role!=='master'&&(!['colaborador','motorista'].includes(r)||!target.clientesPermitidos.every(c=>(actor.clientesPermitidos||[]).includes(c))))return false;return permissions(target).every(k=>can(actor,k));}
  function validSelection(r,keys){return Array.isArray(keys)&&new Set(keys).size===keys.length&&keys.every(k=>(max[role(r)]||[]).includes(k)&&(deps[k]||[]).every(d=>keys.includes(d)));}
  return{MASTER_EMAIL,max,role,effective,permissions,can,canDelegate,validSelection};
})();
if(typeof module==='object'&&module.exports)module.exports=TT_ACCESS;
if(typeof window!=='undefined')window.ttAccess=TT_ACCESS;
