const test=require('node:test');
const assert=require('node:assert/strict');
const policy=require('../access-policy.js');
const p=(role,ids=['ac'],permissoes)=>({role,clientesPermitidos:ids,...(permissoes===undefined?{}:{permissoes})});
test('master é reservado ao e-mail definido',()=>{
  assert.equal(policy.effective({role:'master'},'outro@example.com').role,'pendente');
  assert.equal(policy.effective({},policy.MASTER_EMAIL).role,'master');
});
test('cliente lê seus certificados mas não registra nem baixa',()=>{
  assert.equal(policy.can(p('cliente'),'verDocumentos','ac'),true);
  assert.equal(policy.can(p('cliente'),'verDocumentos','einstein'),false);
  assert.equal(policy.can(p('cliente'),'lancarRegistros','ac'),false);
  assert.equal(policy.can(p('cliente'),'baixarDocumentos','ac'),false);
});
test('permissões explícitas restringem e nunca ultrapassam o papel',()=>{
  assert.equal(policy.can(p('cliente',['ac'],['lancarRegistros']),'lancarRegistros','ac'),false);
  assert.equal(policy.can(p('supervisor',['ac'],[]),'gerenciarUsuarios','ac'),false);
  assert.equal(policy.can(p('operador'),'lancarRegistros','ac'),true);
});
test('delegação só cria ou altera níveis inferiores dentro do escopo e dos próprios poderes',()=>{
  const supervisor=p('supervisor',['ac']);
  assert.equal(policy.canDelegate(supervisor,p('motorista',['ac'])),true);
  assert.equal(policy.canDelegate(supervisor,p('coordenacao',['ac'])),false);
  assert.equal(policy.canDelegate(supervisor,p('motorista',['ac','hapvida'])),false);
  assert.equal(policy.canDelegate(supervisor,p('motorista',[])),false);
  assert.equal(policy.canDelegate(p('supervisor',['ac'],['gerenciarUsuarios','verFrota']),p('motorista',['ac'])),false);
  assert.equal(policy.canDelegate(supervisor,p('master',['ac'])),false);
});
test('dependências das permissões operacionais são exigidas',()=>{
  assert.equal(policy.can(p('motorista',['ac'],['lancarRegistros']),'lancarRegistros','ac'),false);
  assert.equal(policy.can(p('cliente',['ac'],['verDocumentos']),'verDocumentos','ac'),false);
});
