(function(root, factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.ttFleetDomain=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  const DAY_MS=24*60*60*1000;

  function localDate(value){
    if(!value)return null;
    const match=String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(!match)return null;
    const date=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));
    return Number.isNaN(date.getTime())?null:date;
  }

  function startOfDay(value){
    const date=value instanceof Date?new Date(value):new Date(value||Date.now());
    if(Number.isNaN(date.getTime()))return null;
    date.setHours(0,0,0,0);
    return date;
  }

  function daysUntil(dateValue, nowValue=new Date()){
    const target=localDate(dateValue),now=startOfDay(nowValue);
    if(!target||!now)return null;
    return Math.ceil((target-now)/DAY_MS);
  }

  function expiryStatus(dateValue, nowValue=new Date()){
    const days=daysUntil(dateValue,nowValue);
    if(days===null)return{key:'sem-data',label:'Sem data',days:null,tone:'neutral'};
    if(days<0)return{key:'vencido',label:'Vencido',days,tone:'red'};
    if(days<=30)return{key:'critico',label:days===0?'Vence hoje':`Vence em ${days} dia(s)`,days,tone:'orange'};
    if(days<=60)return{key:'atencao',label:`Vence em ${days} dia(s)`,days,tone:'yellow'};
    return{key:'regular',label:'Regular',days,tone:'green'};
  }

  function addMonths(dateValue,months=12){
    const date=localDate(dateValue);
    if(!date)return'';
    const originalDay=date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth()+Number(months||0));
    const lastDay=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
    date.setDate(Math.min(originalDay,lastDay));
    const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');
    return`${y}-${m}-${d}`;
  }

  function driverTrainingDue(driver,months=12){
    return driver?.trainingDue||addMonths(driver?.lastTrainingDate,months);
  }

  function buildDriverSnapshot(driver){
    if(!driver)return null;
    return{
      id:driver.id||'',name:driver.fullName||driver.name||'',clientId:driver.clientId||'',
      clientName:driver.clientName||'',operation:driver.operation||'',vehicleId:driver.vehicleId||'',
      vehiclePlate:driver.vehiclePlate||'',status:driver.status||'ativo'
    };
  }

  function buildVehicleSnapshot(vehicle){
    if(!vehicle)return null;
    return{
      id:vehicle.id||'',plate:vehicle.plate||'',brand:vehicle.brand||'',model:vehicle.model||'',
      type:vehicle.type||'',clientId:vehicle.clientId||'',clientName:vehicle.clientName||''
    };
  }

  function driverMatchesVehicle(driver,vehicle){
    if(!driver||!vehicle||driver.status==='inativo')return false;
    if(driver.clientId!==vehicle.clientId)return false;
    return !driver.vehicleId||driver.vehicleId===vehicle.id;
  }

  return{daysUntil,expiryStatus,addMonths,driverTrainingDue,buildDriverSnapshot,buildVehicleSnapshot,driverMatchesVehicle};
});
