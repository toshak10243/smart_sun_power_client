const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const workflow = require('./services/webWorkflow');
const base = { id:1, lead_id:10, current_stage:1, sub_pipeline_step:'Step A', is_loan:0,
  is_in_modification:0, modification_type:'None', rate_approval_status:'Approved', file_status:'Active', version:1,
  assigned_to:3, created_by:3, installation_team:null, workflow_version:2 };
const roles = { 1:'Super Admin', 3:'Sales Executive', 4:'Back Office Online',5:'Back Office Field',6:'Loan Officer',7:'Accounts',8:'Installation Lead',9:'Portal Entry' };
let file, queries, commits, rollbacks;
const connection = {
  beginTransaction:async () => {}, commit:async () => { commits++; },rollback:async () => { rollbacks++; },release:() => {},
  query:async (sql,params=[]) => {
    queries.push({ sql,params });
    if (sql.includes('SELECT u.id,u.full_name,r.role_name')) return [[{id:4,full_name:'Jitu',role_name:'Back Office Online'},{id:7,full_name:'Ashok',role_name:'Accounts'}]];
    if (sql.includes('FROM users u')) return [[{ id:params[0],role_name:roles[params[0]],full_name:'Test user' }]];
    if (sql.includes('FROM project_files pf JOIN leads')) return [[file]];
    if (sql.includes('SELECT * FROM project_payments WHERE id=? FOR UPDATE')) return [[{id:55,file_id:file.id,amount:10000,is_verified:0,payment_stage:'Initial Advance',created_by:3}]];
    if (sql.includes('FROM project_documents WHERE')) return [[{ id:44,file_id:file.id,workflow_step:params[2] || workflow.currentStep(file).key,file_url:'/private-documents/proof.jpg' }]];
    if (sql.includes('FROM web_workflow_events')) return [[{id:1,step_key:'installation_details',action:'Proceed'}, {id:2,step_key:'loan_first',action:'Proceed'}]];
    if (sql.includes('SELECT id FROM roles')) return [[{ id:5 }]];
    return [{ insertId:5,affectedRows:1 }];
  }
};
require.cache[require.resolve('./config/db')] = { exports:{ db:{ ...connection,getConnection:async () => connection } } };
require.cache[require.resolve('./services/notificationService')] = { exports:{ notifyStageAdvanced:async () => {},notifyFileHold:async () => {},notifyFileCancelled:async () => {},notifyPaymentAdded:async () => {},notifyPaymentVerified:async () => {} } };
const controller = require('./controllers/webWorkflowController');
require.cache[require.resolve('./services/workflowNotifications')] = { exports: { deliver: async () => {} } };
beforeEach(() => { file={ ...base };queries=[];commits=0;rollbacks=0; });
async function action(userId,payload) {
  const response = { code:200,status(code) { this.code=code;return this; },json(body) { this.body=body;return this; } };
  await controller.action({ user:{ id:userId },params:{ fileId:1 },body:{ version:1,action:'Proceed',...payload } },response);
  return response;
}
test('cash and loan routes follow the approved order',() => {
  const cash=workflow.pathFor(base).map(step => step.key);
  assert.deepEqual(cash,['approval','payment_first','solar_online','meter_application','installation','payment_after','installation_details','work_completion','meter_installed','feedback','payment_final','subsidy']);
  const loan=workflow.pathFor({ ...base,is_loan:1 }).map(step => step.key);
  assert.equal(loan[loan.indexOf('payment_first')+1],'solar_online');
  assert.equal(loan[loan.indexOf('work_completion')+1],'loan_second');
});
test('load extension has three steps and transfers to solar',() => {
  const file={ ...base,modification_type:'Load Extension',is_in_modification:1,current_stage:0 };
  assert.deepEqual(workflow.pathFor(file).slice(1,5).map(step => step.key),['load_online','load_offline','load_demand','payment_first']);
  const last=workflow.currentStep({ ...file,sub_pipeline_step:'Step C' });
  assert.equal(workflow.nextStep(file,last).key,'payment_first');
  for (const is_loan of [0, 1]) {
    const load = { ...file, is_loan };
    const keys = workflow.pathFor(load).map(s => s.key);
    const beforeMeter = keys.slice(keys.indexOf(is_loan ? 'loan_first' : 'payment_first'), keys.indexOf('meter_application'));
    assert.deepEqual(beforeMeter, is_loan ? ['loan_first','load_demand','payment_first','solar_online'] : ['payment_first','solar_online']);
    for (const key of ['loan_first', 'payment_first']) {
      assert.equal(workflow.trackFor(load, workflow.STEPS.find(s => s.key === key)), 'load');
    }
    assert.equal(workflow.nextStep(load, workflow.STEPS.find(s => s.key === 'payment_first')).key, 'solar_online');
    assert.equal(workflow.nextStep(load, workflow.STEPS.find(s => s.key === 'solar_online')).key, 'meter_application');
    assert.equal(workflow.trackFor(load, workflow.STEPS.find(s => s.key === 'solar_online')), 'solar');
  }
});
test('legacy stage mapping preserves files and history',() => {
  for (const [stage,key] of [[3,'payment_first'],[4,'payment_first'],[13,'feedback'],[14,'feedback'],[16,'payment_final']]) assert.equal(workflow.currentStep({ ...base,workflow_version:1,current_stage:stage }).key,key);
});
test('feedback requires answers and individual No remarks',() => {
  const step=workflow.STEPS.find(step => step.feedback);
  assert.ok(workflow.validateCompletion(step,{}));
  assert.ok(workflow.validateCompletion(step,{ plant_started:'Yes',wifi_connected:'No',customer_explained:'Yes' }));
  assert.equal(workflow.validateCompletion(step,{ plant_started:'Yes',wifi_connected:'No',wifi_connected_remark:'Customer has no router',customer_explained:'Yes' }),null);
});
test('manual accounts checkpoints do not enforce a payment percentage',async () => {
  file.current_stage=7;const response=await action(7,{});
  assert.equal(response.code,200);assert.equal(commits,1);
});
test('wrong desk cannot advance',async () => {
  const response=await action(5,{});assert.equal(response.code,403);assert.equal(commits,0);assert.equal(rollbacks,1);
});
test('stale and missing versions fail without any writes',async () => {
  for (const version of [0,undefined]) { const response=await action(4,{ version });assert.equal(response.code,409); }
  assert.equal(queries.filter(q => q.sql.startsWith('UPDATE') || q.sql.includes('INSERT INTO')).length,0);
});
test('unknown actions and repeat admin Pass are blocked',async () => {
  assert.equal((await action(1,{ action:'Something' })).code,400);
  assert.equal((await action(1,{ action:'Pass' })).code,400);
});
test('cancel requires reason and retains audit history',async () => {
  assert.equal((await action(1,{ action:'Cancel' })).code,400);
  queries=[];
  assert.equal((await action(1,{ action:'Cancel',remarks:'Customer withdrew request' })).code,200);
  assert.ok(queries.some(q => q.sql.includes('INSERT INTO web_workflow_events')));
  assert.ok(queries.some(q => q.sql.startsWith('UPDATE project_files') && q.params.includes('Cancelled')));
  assert.ok(!queries.some(q => /DELETE FROM/i.test(q.sql)));
});
test('cancelled and completed files cannot move',async () => {
  for (const status of ['Cancelled','Completed']) { file.file_status=status;assert.equal((await action(1,{})).code,409); }
});
test('proof is mandatory and tied to the current file and stage',async () => {
  file.current_stage=4;
  const original=connection.query;
  connection.query=async (sql,params) => sql.includes('FROM project_documents WHERE') ? [[]] : original(sql,params);
  try { assert.equal((await action(5,{})).code,400);assert.equal(commits,0); }
  finally { connection.query=original; }
});
test('installation requires team and starts the next SLA correctly',async () => {
  file.current_stage=6;
  assert.equal((await action(8,{ document_id:44 })).code,400);
  assert.equal((await action(8,{ document_id:44,installation_team:'Team A' })).code,200);
  const log=queries.find(q => q.sql.includes('INSERT INTO file_stage_logs'));
  assert.equal(log.params[10],24);
});
test('meter application starts installation with 72 hours',async () => {
  file.current_stage=4;assert.equal((await action(5,{ document_id:44 })).code,200);
  const log=queries.find(q => q.sql.includes('INSERT INTO file_stage_logs'));
  assert.equal(log.params[10],72);
});
test('non-admin cannot approve initial file',async () => {
  file.rate_approval_status='Pending';assert.equal((await action(4,{ action:'Pass' })).code,403);
});
test('admin approval routes directly to solar or load extension',async () => {
  file.rate_approval_status='Pending';
  assert.equal((await action(1,{ action:'Pass' })).code,200);
  let update=queries.find(q => q.sql.startsWith('UPDATE project_files'));assert.equal(update.params[0],5);
  queries=[];file.modification_type='Load Extension';file.is_in_modification=1;
  assert.equal((await action(1,{ action:'Pass' })).code,200);
  update=queries.find(q => q.sql.startsWith('UPDATE project_files'));assert.equal(update.params[0],0);assert.equal(update.params[1],'Step A');
});
test('sales can only view their own files',() => {
  assert.equal(controller.canRead({ id:3,role_name:'Sales Executive' },base),true);
  assert.equal(controller.canRead({ id:99,role_name:'Sales Executive' },base),false);
  assert.equal(controller.canRead({ id:5,role_name:'Back Office Field' },{ ...base,file_status:'Cancelled' }),false);
});
test('only subsidy redemption completes the project',async () => {
  file.current_stage=17;assert.equal((await action(9,{})).code,200);
  assert.ok(queries.find(q => q.sql.startsWith('UPDATE project_files')).params.includes('Completed'));
});

test('HTTP contract protects authentication, stage actions, payment verification and uploads',async () => {
  const express=require('express'),jwt=require('jsonwebtoken');
  process.env.JWT_SECRET='local-test-only-secret';
  const app=express();app.use(express.json());app.use('/api/files/web',require('./routes/webWorkflowRoutes'));
  const server=await new Promise(resolve => { const listener=app.listen(0,'127.0.0.1',() => resolve(listener)); });
  const url='http://127.0.0.1:' + server.address().port + '/api/files/web';
  const token=id => jwt.sign({ id },process.env.JWT_SECRET);
  try {
    assert.equal((await fetch(url+'/metadata')).status,401);
    const metadata=await fetch(url+'/metadata',{ headers:{ Authorization:'Bearer '+token(4) } });
    assert.equal(metadata.status,200);assert.ok((await metadata.json()).steps.some(step=>step.key==='feedback'));
    assert.equal((await fetch(url+'/1/action',{ method:'POST',headers:{ Authorization:'Bearer '+token(4),'Content-Type':'application/json' },body:JSON.stringify({ action:'Proceed',version:0 }) })).status,409);
    assert.equal((await fetch(url+'/payments/1/verify',{ method:'PATCH',headers:{ Authorization:'Bearer '+token(3) } })).status,403);
    const spoof=new FormData();spoof.append('file',new Blob(['not-an-image'],{ type:'image/png' }),'proof.png');
    assert.equal((await fetch(url+'/1/documents',{ method:'POST',headers:{ Authorization:'Bearer '+token(4) },body:spoof })).status,400);
    const oversized=new FormData();oversized.append('file',new Blob([new Uint8Array(10*1024*1024+1)],{ type:'image/png' }),'large.png');
    const response=await fetch(url+'/1/documents',{ method:'POST',headers:{ Authorization:'Bearer '+token(4) },body:oversized });
    assert.equal(response.status,400);assert.match((await response.json()).message,/10 MB/);
  } finally { await new Promise(resolve=>server.close(resolve)); }
});

test('legacy stage 18 completion is viewable as redeemed subsidy',() => {
  assert.equal(workflow.currentStep({ ...base,workflow_version:1,current_stage:18,file_status:'Completed' }).key,'subsidy');
});

test('Accounts hands load cases to Jitu, then Jitu hands them to field', async () => {
  file.modification_type='Load Extension';file.is_loan=1;file.current_stage=5;
  assert.equal((await action(7,{})).code,200);
  assert.equal(queries.find(q => q.sql.startsWith('UPDATE project_files')).params[0],1);
  queries=[];file.current_stage=1;
  assert.equal((await action(4,{})).code,200);
  assert.equal(queries.find(q => q.sql.startsWith('UPDATE project_files')).params[0],4);
});

test('Parallel installation submits independently and primary desk skips completed installation', async () => {
  file.current_stage=4;
  assert.equal((await action(8,{document_id:44,installation_team:'Team A'})).code,200);
  assert.equal(queries.some(q=>q.sql.includes('INSERT INTO web_workflow_events') && q.params[1]==='installation'),true);
  assert.equal(queries.some(q=>q.sql.startsWith('UPDATE project_files SET current_stage')),false);
  queries=[];file.installation_work_done=1;
  assert.equal((await action(5,{document_id:44})).code,200);
  assert.equal(queries.find(q=>q.sql.startsWith('UPDATE project_files SET current_stage')).params[0],7);
});

test('Solar application stays with Jitu until Proceed and then exposes both solar desks', () => {
  const solar={...base,current_stage:1};
  assert.equal(workflow.deskStep(solar,{role_name:roles[8]}).key,'solar_online');
  assert.equal(workflow.nextStep(solar,workflow.currentStep(solar)).key,'meter_application');
  assert.equal(workflow.deskStep({...solar,current_stage:4},{role_name:roles[8]}).key,'installation');
});

test('Loan parallel task requires loan case and submitted Jitu first-loan branch', () => {
  const pending={...base,current_stage:0,sub_pipeline_step:'Step B',is_loan:1};
  assert.equal(workflow.deskStep(pending,{role_name:roles[6]}).key,'load_offline');
  assert.equal(workflow.deskStep({...pending,loan_online_done:1},{role_name:roles[6]}).key,'loan_first');
  assert.equal(workflow.deskStep({...base,is_loan:1,current_stage:9},{role_name:roles[6]}).key,'loan_second');
});

test('Installation Lead sees installation files and later follow-up, excluding load and other early desks', () => {
  const user={id:8,role_name:'Installation Lead'};
  for (const stage of [0,1,2,5]) assert.equal(controller.canRead(user,{...base,current_stage:stage}),false);
  assert.equal(controller.canRead(user,{...base,current_stage:4}),true);
  for (const stage of [6,7,8,9,10,11,12,15,17,18]) assert.equal(controller.canRead(user,{...base,current_stage:stage}),true);
  assert.equal(controller.canRead(user,{...base,current_stage:6,rate_approval_status:'Pending'}),false);
  assert.equal(controller.canRead(user,{...base,current_stage:6,file_status:'Cancelled'}),false);
});

test('Accounts and other desks cannot cancel, including after installation', async () => {
  for (const [userId,stage] of [[7,7],[7,5],[8,6],[4,1]]) {
    file.current_stage=stage;
    assert.equal((await action(userId,{action:'Cancel',remarks:'Do not cancel this file'})).code,403);
  }
  assert.equal(queries.filter(q=>q.sql.startsWith('UPDATE project_files')).length,0);
});

test('Portal Entry excludes load and early desks, and keeps both portal tasks accessible', () => {
  const user={id:9,role_name:'Portal Entry'};
  for (const current_stage of [0,1,2,4,5,6,7]) assert.equal(controller.canRead(user,{...base,current_stage}),false);
  for (const current_stage of [8,9,10,11,12,15,17,18]) assert.equal(controller.canRead(user,{...base,current_stage}),true);
});
test('Portal task detail shows own pending/completed status and excludes unrelated records', async () => {
  const model=require('./models/projectFileModel');
  const originals={};
  const fixtures={getFileTimeline:[{stage_number:8},{stage_number:5}],getPaymentsByFileId:[{amount:310000,is_verified:1}],getDocumentsByFileId:[{workflow_step:'installation_details'},{workflow_step:'loan_first'}],getExpensesByFileId:[]};
  for (const [key,value] of Object.entries(fixtures)) { originals[key]=model[key];model[key]=async()=>value; }
  try {
    for (const [stage,status,key] of [[8,'Active','installation_details'],[9,'Completed','installation_details'],[17,'Active','subsidy'],[18,'Completed','subsidy']]) {
      file={...base,current_stage:stage,file_status:stage===18?'Completed':'Active',loan_amount:200000,total_project_cost:390000};
      const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
      await controller.detail({user:{id:9},params:{fileId:1}},response);
      const d=response.body;
      assert.equal(d.portal_only,true);assert.equal(d.file.file_status,status);assert.equal(d.current.key,key);
      assert.equal(d.file.can_act,status==='Active');assert.equal(d.file.can_cancel,false);
      assert(!('loan_amount' in d.file));assert(!('total_project_cost' in d.file));assert.equal(d.payments.length,0);
      assert.deepEqual(d.documents.map(d=>d.workflow_step),['installation_details']);
      assert.deepEqual(d.events.map(e=>e.step_key),['installation_details']);
      assert.deepEqual(d.timeline.map(t=>t.stage_number),[8]);
    }
  } finally { Object.assign(model,originals); }
});

test('Portal online installation proceeds without PDF or portal number and supports Hold', async () => {
  file.current_stage=8;
  assert.equal((await action(9,{})).code,200);
  assert.equal(queries.find(q=>q.sql.startsWith('UPDATE project_files')).params[0],9);
  assert(!queries.some(q=>q.sql.includes('FROM project_documents WHERE')));
  queries=[];
  assert.equal((await action(9,{action:'Hold',remarks:'Portal website is unavailable'})).code,200);
  assert.equal(queries.find(q=>q.sql.startsWith('UPDATE project_files')).params[0],8);
  assert.equal((await action(9,{action:'In Process'})).code,403);
});

test('Portal Entry uploads are rejected before writing a document', async () => {
  file.current_stage=8;
  const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
  await controller.upload({user:{id:9},params:{fileId:1},body:{}},response);
  assert.equal(response.code,403);
  assert(!queries.some(q=>q.sql.includes('INSERT INTO project_documents')));
});

test('Accounts pending/completed view follows its own checkpoints and preserves payment tools', async () => {
  const model=require('./models/projectFileModel'), originals={};
  const fixtures={getFileTimeline:[{stage_number:5},{stage_number:8}],getPaymentsByFileId:[{amount:310000,is_verified:1}],getDocumentsByFileId:[],getExpensesByFileId:[]};
  for (const [key,value] of Object.entries(fixtures)) { originals[key]=model[key];model[key]=async()=>value; }
  try {
    assert.equal(controller.canRead({id:7,role_name:'Accounts'},{...base,current_stage:0}),false);
    for (const stage of [5,6,7,8,15,17]) {
      file={...base,current_stage:stage,accounts_approved:1,accounts_final_done:stage===17?1:0,total_project_cost:390000};
      const pending=[5,7,15].includes(stage);
      const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
      await controller.detail({user:{id:7},params:{fileId:1}},response);
      const d=response.body;
      assert.equal(d.accounts_only,true);assert.equal(d.file.accounts_pending,pending);
      assert.equal(d.file.accounts_section,({5:'accounts_new_pending',7:'accounts_after_pending',15:'accounts_final_pending',17:'accounts_final_done'})[stage] || null);
      assert.equal(d.file.accounts_completed,!pending);assert.equal(d.file.file_status,pending?'Active':'Completed');
      assert.equal(d.file.can_verify,true);assert.equal(d.file.can_add_payment,true);assert.equal(d.file.can_cancel,false);
      assert.equal(d.total_paid,310000);assert.equal(d.balance_due,80000);
      assert(d.steps.every(s=>s.role==='Accounts'));assert(d.timeline.every(t=>t.stage_number===5));
    }
    file={...base,modification_type:'Load Extension',is_loan:1,current_stage:1,accounts_approved:1};
    assert.equal(controller.canRead({id:7,role_name:'Accounts'},file),true);
  } finally { Object.assign(model,originals); }
});

test('Field role sees exactly its assigned work or previously submitted work', async () => {
  const user={id:5,role_name:'Back Office Field'};
  assert.equal(controller.canRead(user,{...base,current_stage:0,sub_pipeline_step:'Step A'}),false);
  assert.equal(controller.canRead(user,{...base,current_stage:0,sub_pipeline_step:'Step B'}),true);
  assert.equal(controller.canRead(user,{...base,current_stage:0,sub_pipeline_step:'Step C',field_load_done:1}),true);
  assert.equal(controller.canRead(user,{...base,current_stage:8}),true);
  assert.equal(controller.canRead(user,{...base,current_stage:8,field_solar_done:1}),true);
  const model=require('./models/projectFileModel'),originals={};
  const fixtures={getFileTimeline:[{stage_number:0,stage_name:'Load extension - AEN submission'},{stage_number:0,stage_name:'Load extension - Online application'},{stage_number:4},{stage_number:8}],getPaymentsByFileId:[],getDocumentsByFileId:[{workflow_step:'load_offline'},{workflow_step:'meter_application'},{workflow_step:'installation_details'}],getExpensesByFileId:[]};
  for (const [key,value] of Object.entries(fixtures)) { originals[key]=model[key];model[key]=async()=>value; }
  try {
    for (const [stage,substep,flag,expected] of [[0,'Step C','field_load_done','Completed'],[4,'Completed','field_load_done','Active'],[8,'Completed','field_solar_done','Active'],[9,'Completed','field_solar_done','Active'],[11,'Completed','field_work_done','Active'],[12,'Completed','field_meter_done','Completed']]) {
      file={...base,current_stage:stage,sub_pipeline_step:substep,[flag]:1,total_project_cost:390000};
      const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
      await controller.detail({user:{id:5},params:{fileId:1}},response);
      const d=response.body;
      assert.equal(d.field_only,true);assert.equal(d.file.file_status,expected);assert.equal(d.file[flag],1);
      assert.equal(d.file.can_act,expected==='Active' && ![8,12].includes(stage));assert(!('total_project_cost' in d.file));
      assert(d.steps.every(s=>s.role==='Back Office Field'));assert(d.documents.every(doc=>doc.workflow_step!=='installation_details'));
      assert(d.timeline.every(t=>t.stage_name!=='Load extension - Online application'&&t.stage_number!==8));
    }
  } finally { Object.assign(model,originals); }
});

test('Loan Officer has only first/second installment work and submitted history', async () => {
  const user={id:6,role_name:'Loan Officer'};
  assert.equal(controller.canRead(user,{...base,is_loan:1,current_stage:0,sub_pipeline_step:'Step B'}),true);
  assert.equal(controller.canRead(user,{...base,is_loan:0,current_stage:2}),false);
  const model=require('./models/projectFileModel'), originals={};
  const fixtures={getFileTimeline:[{stage_number:2},{stage_number:10},{stage_number:0}],getPaymentsByFileId:[],getDocumentsByFileId:[{workflow_step:'loan_first'},{workflow_step:'loan_second'},{workflow_step:'load_offline'}],getExpensesByFileId:[]};
  for (const [key,value] of Object.entries(fixtures)) { originals[key]=model[key];model[key]=async()=>value; }
  try {
    for (const [stage,first,second,status] of [[2,0,0,'Active'],[5,1,0,'Completed'],[10,1,0,'Active'],[11,1,1,'Completed']]) {
      file={...base,is_loan:1,current_stage:stage,loan_first_done:first,loan_second_done:second,loan_amount:200000,loan_bank_name:'SBI'};
      const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
      await controller.detail({user:{id:6},params:{fileId:1}},response);
      const d=response.body;
      assert.equal(d.loan_only,true);assert.equal(d.file.file_status,status);
      assert.equal(d.file.loan_first_done,first);assert.equal(d.file.loan_second_done,second);
      assert.equal(d.file.loan_amount,200000);assert.equal(d.file.can_act,status==='Active');assert.equal(d.file.can_cancel,false);
      assert(d.steps.every(s=>s.role==='Loan Officer'));assert(d.documents.every(doc=>doc.workflow_step.startsWith('loan_')));
      assert(d.timeline.every(t=>[2,10].includes(t.stage_number)));
    }
    for (const [stage,next] of [[2,5],[10,11]]) {
      file={...base,is_loan:1,current_stage:stage};queries=[];
      assert.equal((await action(6,{document_id:44})).code,200);
      assert.equal(queries.find(q=>q.sql.startsWith('UPDATE project_files')).params[0],next);
    }
  } finally { Object.assign(model,originals); }
});

test('Admin gets named desk owners and pending counts including holds, staff do not get the user list', async () => {
  for (const [status,count] of [['Active',1],['On Hold',1],['Completed',0],['Cancelled',0]]) {
    file={...base,file_status:status};
    const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
    await controller.queue({user:{id:1}},response);
    assert.equal(response.body.desk_users.find(p=>p.full_name==='Jitu').pending_count,count);
    assert.equal(response.body.desk_users.find(p=>p.full_name==='Ashok').pending_count,0);
    assert.equal(response.body.files[0].assigned_person_names,'Jitu');
  }
  file={...base};
  const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
  await controller.queue({user:{id:4}},response);
  assert.deepEqual(response.body.desk_users,[]);
  assert(!('assigned_person_names' in response.body.files[0]));
});

test('Sales logs its own client payment as pending; only Accounts verifies without moving the file', async () => {
  file={...base,rate_approval_status:'Pending',pending_payments:10000};
  const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
  await controller.addPayment({user:{id:3},params:{fileId:1},body:{amount:10000,payment_mode:'Online',payment_stage:'Initial Advance'}},response);
  assert.equal(response.code,201);
  const entry=queries.find(q=>q.sql.includes('INSERT INTO project_payments'));
  assert.equal(entry.params[2],10000);assert.equal(entry.params[9],'Pending');assert.equal(entry.params[10],0);assert.equal(entry.params[11],3);
  queries=[];
  const denied={status(code){this.code=code;return this},json(body){this.body=body;return this}};
  await controller.verifyPayment({user:{id:3},params:{paymentId:55}},denied);assert.equal(denied.code,403);
  assert(!queries.some(q=>q.sql.includes('UPDATE project_payments')));
  queries=[];
  const verified={code:200,status(code){this.code=code;return this},json(body){this.body=body;return this}};
  await controller.verifyPayment({user:{id:7},params:{paymentId:55}},verified);
  assert.equal(verified.code,200);assert(queries.some(q=>q.sql.includes('UPDATE project_payments')));
  assert(!queries.some(q=>q.sql.includes('UPDATE project_files')));
  assert.equal(controller.canRead({id:7,role_name:'Accounts'},{...file,pending_payments:0,accounts_verified_payment:1}),true);
  assert.equal(controller.canRead({id:7,role_name:'Accounts'},{...file,file_status:'Cancelled'}),false);
});
test('Accounts sees client payment verification before its workflow checkpoint', async () => {
  const model=require('./models/projectFileModel'),originals={};
  const fixtures={getFileTimeline:[],getPaymentsByFileId:[{amount:10000,status:'Pending',is_verified:0}],getDocumentsByFileId:[],getExpensesByFileId:[]};
  for (const [key,value] of Object.entries(fixtures)) { originals[key]=model[key];model[key]=async()=>value; }
  try {
    file={...base,current_stage:1,rate_approval_status:'Pending',pending_payments:10000};
    const response={status(code){this.code=code;return this},json(body){this.body=body;return this}};
    await controller.detail({user:{id:7},params:{fileId:1}},response);
    const d=response.body;assert.equal(d.file.accounts_pending,true);assert.equal(d.file.can_verify,true);assert.equal(d.file.can_act,false);
    assert.equal(d.file.stage_name,'Payment verification pending');assert.equal(d.pending_verification,10000);assert.equal(d.total_paid,0);
  } finally {Object.assign(model,originals);}
});
