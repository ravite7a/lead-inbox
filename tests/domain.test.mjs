import assert from 'node:assert';
// Mirror checks via tsx import of TS source
const d = await import('../src/domain.ts');
assert.equal(d.isExcluded('healthcare'), true);
assert.equal(d.isExcluded('plumbing'), false);
assert.ok(d.spamCheck({name:'x',email:'x@x.com',message:'hi',honeypot:'bot'}));
assert.equal(d.spamCheck({name:'Maria',email:'m@x.com',message:'Water heater leaking'}), null);
assert.equal(d.csvCell('=2+2'), '"\'=2+2"');
const lead={id:'1',clientId:'c',token:'t',name:'Maria',email:'',phone:'',message:'',status:'won',createdAt:new Date().toISOString(),firstActionAt:new Date(Date.now()+600000).toISOString(),events:[]};
const t=d.reportTotals([lead],'c',new Date().toISOString().slice(0,7));
assert.equal(t.genuine,1); assert.equal(t.won,1); assert.equal(Math.round(t.medianFirstActionMins),10);
console.log('domain tests passed');
