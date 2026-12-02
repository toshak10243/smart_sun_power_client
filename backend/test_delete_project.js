const {test}=require('node:test');
const assert=require('node:assert/strict');
const {deleteProject,localAttachment}=require('./services/deleteProject');
function fixture({failure=false}={}) {
 const calls=[],moves=[];
 return {calls,moves,disk:{realpath:async p=>p,rename:async(a,b)=>moves.push([a,b]),unlink:async p=>calls.push(['unlink',p])},connection:{beginTransaction:async()=>calls.push(['begin']),commit:async()=>calls.push(['commit']),rollback:async()=>calls.push(['rollback']),query:async(sql,values)=>{
 calls.push([sql,values]);
 if(sql.startsWith('SELECT *'))return [[{id:1,file_number:'SSP-TEST',version:2}]];
 if(sql.startsWith('SELECT file_url'))return [[{url:'/private-documents/test.pdf'}]];
 if(sql.startsWith('SELECT ('))return [[{count:0}]];
 if(failure && sql==='DELETE FROM project_files WHERE id=?')throw Error('database failure');
 return [{affectedRows:1}];
 }}};
}
test('permanent deletion blocks staff, wrong confirmation and stale version',async()=>{
 for(const [user,payload,status] of [[{role_name:'Accounts'},{},403],[{role_name:'Super Admin'},{confirm_file_number:'WRONG',version:2},400],[{role_name:'Super Admin'},{confirm_file_number:'SSP-TEST',version:1},409]]){
 const f=fixture();await assert.rejects(()=>deleteProject(f.connection,user,1,payload,{disk:f.disk}),e=>e.status===status);assert(!f.calls.some(([s])=>s.startsWith('DELETE')));assert.equal(f.moves.length,0);
 }
});
test('hard deletion removes all project children, files and project but preserves lead',async()=>{
 const f=fixture();await deleteProject(f.connection,{role_name:'Super Admin'},1,{confirm_file_number:'SSP-TEST',version:2},{disk:f.disk});
 for(const table of ['project_documents','project_payments','project_expenses','file_stage_logs','web_workflow_events','project_files'])assert(f.calls.some(([s])=>s.startsWith('DELETE FROM '+table+' ')));
 assert(!f.calls.some(([s])=>s.startsWith('DELETE FROM leads')));assert(f.calls.findIndex(([s])=>s==='commit')<f.calls.findIndex(([s])=>s==='unlink'));assert.equal(f.moves.length,1);
});
test('database failure rolls back project records and restores staged document',async()=>{
 const f=fixture({failure:true});await assert.rejects(()=>deleteProject(f.connection,{role_name:'Super Admin'},1,{confirm_file_number:'SSP-TEST',version:2},{disk:f.disk}));assert(f.calls.some(([s])=>s==='rollback'));assert(!f.calls.some(([s])=>s==='unlink'));assert.deepEqual(f.moves[1],[f.moves[0][1],f.moves[0][0]]);
});
test('attachment resolution rejects external and traversal paths',()=>{
 for(const url of ['/private-documents/../secret','/uploads/documents/a/secret','https://other/a','/etc/passwd'])assert.throws(()=>localAttachment(url,'/srv/crm'));
});
