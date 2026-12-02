// Local UI fixture server. No database, live credentials or external services are used.
const express = require('express');
const cors = require('cors');
const workflow = require('../services/webWorkflow');
const app = express();app.use(cors());app.use(express.json());
const base = { id:1,lead_id:10,file_number:'SSP-2026-TEST',customer_name:'Demo Solar Customer',phone_number:'0000000000',aen_office:'Demo AEN',k_number:'DEMO-001',total_project_cost:200000,kw_with_subsidy:3,kw_without_subsidy:0,current_sanctioned_load:2,panel_company:'Waaree',panel_wattage:'550',inverter_company:'Luminous',inverter_phase:'1 Phase',created_at:new Date().toISOString(),rate_approval_status:'Approved',file_status:'Active',version:1,is_loan:0,is_in_modification:0,modification_type:'None',current_stage:6,installation_team:null,total_paid:10000,pending_payments:20000,can_act:true,can_cancel:true,can_verify:true,can_add_payment:true };
const files=[base,{ ...base,id:2,lead_id:11,file_number:'SSP-2026-LOAD',customer_name:'Demo Load Extension',current_stage:0,is_in_modification:1,modification_type:'Load Extension',sub_pipeline_step:'Step B' },{ ...base,id:3,lead_id:12,file_number:'SSP-2026-PASS',customer_name:'Demo Pending Approval',rate_approval_status:'Pending',current_stage:1 }];
const decorate = file => ({ ...file,stage_name:workflow.currentStep(file).name,assigned_role:workflow.currentStep(file).role,track:file.current_stage===0?'load':'solar',awaiting_approval:file.rate_approval_status!=='Approved' });
app.post('/api/auth/login',(req,res) => res.json({ success:true,token:'local-ui-fixture',user:{ id:1,full_name:'Demo Admin',role_name:'Super Admin',role:'Super Admin',username:'demo' } }));
app.get('/api/files/web/queue',(req,res) => res.json({ files:files.map(decorate),is_admin:true,role:'Super Admin' }));
app.get('/api/files/web/:fileId/detail',(req,res) => {
 const file=files.find(file => file.id===Number(req.params.fileId));if (!file) return res.sendStatus(404);
 res.json({ file:decorate(file),current:workflow.currentStep(file),steps:workflow.pathFor(file),timeline:[{ id:1,stage_name:'Initial file & advance approval',action_taken:'Pass',performed_by_name:'Demo Admin',performed_by_role:'Super Admin',created_at:base.created_at,remarks:'Initial file passed' }],events:[],payments:[{ id:1,amount:10000,payment_stage:'Initial Advance',payment_mode:'Cash',is_verified:1,status:'Verified',created_by_name:'Demo Sales',verified_by_name:'Demo Accounts',created_at:base.created_at,verified_at:base.created_at }],documents:[],expenses:[],total_paid:10000,balance_due:190000 });
});
app.post('/api/files/web/:fileId/action',(req,res) => {
 const file=files.find(file=>file.id===Number(req.params.fileId));const step=workflow.currentStep(file);
 const error=workflow.validateCompletion(step,req.body);if(error)return res.status(400).json({ message:error });
 if(step.proof || step.pdf)return res.status(400).json({ message:'Upload the required proof before proceeding.' });
 if(req.body.action==='Cancel')file.file_status='Cancelled';else if(req.body.action==='Hold')file.file_status='On Hold';else { const next=workflow.nextStep(file,step);file.rate_approval_status='Approved';file.current_stage=next?.stage||17;file.sub_pipeline_step=next?.substep; }
 file.version++;res.json({ success:true });
});
app.get('/api/files/web/documents',(req,res)=>res.json({ documents:[] }));
app.use((req,res)=>res.json({ success:true,notifications:[],data:[],unread_count:0,count:0,settings:{} }));
app.listen(5055,'127.0.0.1',()=>console.log('UI fixture API: http://127.0.0.1:5055 (no database)'));
