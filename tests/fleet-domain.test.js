const test=require('node:test');
const assert=require('node:assert/strict');
const domain=require('../fleet-domain.js');

test('classifica vencimentos nas quatro faixas operacionais',()=>{
  const now=new Date(2026,11,22);
  assert.equal(domain.expiryStatus('2026-12-21',now).key,'vencido');
  assert.equal(domain.expiryStatus('2027-01-10',now).key,'critico');
  assert.equal(domain.expiryStatus('2027-02-10',now).key,'atencao');
  assert.equal(domain.expiryStatus('2027-03-10',now).key,'regular');
});

test('calcula a próxima reciclagem preservando o fim do mês',()=>{
  assert.equal(domain.addMonths('2024-02-29',12),'2025-02-28');
  assert.equal(domain.driverTrainingDue({lastTrainingDate:'2026-12-22'},12),'2027-12-22');
});

test('snapshot mantém somente os dados operacionais necessários',()=>{
  const snapshot=domain.buildDriverSnapshot({id:'M1',fullName:'Ana Lima',clientId:'ac',clientName:'A.C.',operation:'Coleta',vehicleId:'V1',vehiclePlate:'ABC1D23',cnhNumber:'123'});
  assert.deepEqual(snapshot,{id:'M1',name:'Ana Lima',clientId:'ac',clientName:'A.C.',operation:'Coleta',vehicleId:'V1',vehiclePlate:'ABC1D23',status:'ativo'});
  assert.equal('cnhNumber' in snapshot,false);
});

test('motorista só combina com veículo da mesma operação',()=>{
  const vehicle={id:'V1',clientId:'ac'};
  assert.equal(domain.driverMatchesVehicle({status:'ativo',clientId:'ac',vehicleId:'V1'},vehicle),true);
  assert.equal(domain.driverMatchesVehicle({status:'ativo',clientId:'hap',vehicleId:'V1'},vehicle),false);
  assert.equal(domain.driverMatchesVehicle({status:'inativo',clientId:'ac',vehicleId:'V1'},vehicle),false);
});
