const {
  db
} = require('../config/db');
const model = require('../models/projectFileModel');
const workflow = require('../services/webWorkflow');
const fs = require('fs/promises');
const path = require('path');
const {
  randomUUID
} = require('crypto');
const {
  ROLES
} = workflow;
const operations = Object.values(ROLES);
function notifyWorkflow(file, actor, action, remarks) {
  Promise.resolve().then(async () => {
    const updated = await fileFor(file.id);
    await require('../services/workflowNotifications').deliver(updated, file, actor, action, remarks);
  }).catch(error => console.error('Workflow notification delivery:', error.message));
}
const fail = (status, message) => Object.assign(new Error(message), {
  status
});
const isAdmin = user => ['Super Admin', 'Admin'].includes(user.role_name);
const taskScope = user => user.role_name === ROLES.installation ? { flag:'installation_only', role:ROLES.installation, firstStage:6, firstKey:'installation', keys:['installation','feedback'], stages:[6,12], completed:'Installation completed' } : user.role_name === ROLES.portal ? { flag:'portal_only', role:ROLES.portal, firstStage:8, firstKey:'installation_details', keys:['installation_details','subsidy'], stages:[8,17], completed:'Portal task completed' } : user.role_name === ROLES.field ? { flag:'field_only', role:ROLES.field, firstStage:0, firstKey:'load_offline', keys:['load_offline','meter_application','work_completion','meter_installed'], stages:[0,4,9,11], completed:'Field task submitted' } : user.role_name === ROLES.loan ? { flag:'loan_only', role:ROLES.loan, firstStage:2, firstKey:'loan_first', keys:['loan_first','loan_second'], stages:[2,10], completed:'Loan file submitted' } : null;
const fieldTasks = [
  ['load_offline', 'field_load_done', 0], ['meter_application', 'field_solar_done', 4],
  ['work_completion', 'field_work_done', 9], ['meter_installed', 'field_meter_done', 11]
];
const loanTasks = [['loan_first','loan_first_done',2],['loan_second','loan_second_done',10]];
const submissionTasks = user => user.role_name === ROLES.field ? fieldTasks : user.role_name === ROLES.loan ? loanTasks : null;
const onlineCompletionTasks = [['solar_online','online_solar_done',1],['load_approval','online_load_done',0]];
const roleCompletionTasks = [['payment_final','accounts_final_done',15],['installation_details','portal_installation_done',8],['subsidy','portal_subsidy_done',17],['installation','installation_work_done',6],['feedback','installation_feedback_done',12]];
const fieldHistorySQL = [...fieldTasks,...loanTasks,...roleCompletionTasks,...onlineCompletionTasks, ['loan_online','loan_online_done',2]].map(([key, flag, stage]) => `EXISTS(
  SELECT 1 FROM web_workflow_events fe WHERE fe.file_id=pf.id AND fe.step_key='${key}' AND fe.action='Proceed'
  UNION ALL SELECT 1 FROM file_stage_logs fl WHERE fl.file_id=pf.id AND fl.stage_number=${stage}
    AND fl.action_taken='Proceed' ${stage === 0 ? (key === 'load_approval' ? "AND fl.stage_name LIKE '%Approval check%'" : "AND fl.stage_name LIKE '%AEN submission%'") : ''}
) AS ${flag}`).join(',');
const isAccounts = user => isAdmin(user) || user.role_name === ROLES.accounts;
async function userFor(req, connection = db) {
  const [rows] = await connection.query(`SELECT u.id, u.full_name, u.manager_id, r.role_name FROM users u
    JOIN roles r ON r.id = u.role_id WHERE u.id = ? AND u.is_deleted = 0 AND u.status = 'Active'`, [req.user.id]);
  if (!rows[0]) throw fail(403, 'Your account is not active.');
  return rows[0];
}
async function fileFor(id, connection = db, lock = false) {
  const [rows] = await connection.query(`SELECT pf.*, ${fieldHistorySQL},
    (SELECT COALESCE(SUM(pp.amount),0) FROM project_payments pp WHERE pp.file_id=pf.id AND pp.is_verified=0 AND pp.status='Pending') AS pending_payments,
    l.assigned_to, l.created_by AS lead_created_by,
    owner.manager_id AS owner_manager_id,
    EXISTS(SELECT 1 FROM file_stage_logs al WHERE al.file_id=pf.id AND al.stage_number IN (5,7,15) AND al.action_taken IN ('Proceed','Approve','Approved','Pass')) AS accounts_approved,
    EXISTS(SELECT 1 FROM project_payments vp WHERE vp.file_id=pf.id AND vp.is_verified=1) AS accounts_verified_payment FROM project_files pf JOIN leads l ON l.id = pf.lead_id
    LEFT JOIN users owner ON owner.id = l.assigned_to WHERE pf.id = ? ${lock ? 'FOR UPDATE' : ''}`, [id]);
  if (!rows[0]) throw fail(404, 'Project file not found.');
  return rows[0];
}
function canRead(user, file) {
  if (isAdmin(user)) return true;
  if (file.rate_approval_status === 'Approved' && !['Cancelled','Completed'].includes(file.file_status) &&
      workflow.deskStep(file,user)?.role === user.role_name &&
      (user.role_name !== ROLES.loan || Number(file.is_loan) === 1)) return true;
  const history = submissionTasks(user);
  const current = workflow.currentStep(file);
  const loanBranchReady = !('loan_online_done' in file) || Number(file.loan_online_done);
  const parallelDesk = (current?.key === 'load_offline' && user.role_name === ROLES.loan && Number(file.workflow_version || 1) >= 2 && loanBranchReady && !Number(file.loan_first_done)) || (current?.key === 'load_approval' && ((user.role_name === ROLES.field && !Number(file.field_load_done)) || (user.role_name === ROLES.loan && loanBranchReady && !Number(file.loan_first_done)))) || (current?.key === 'installation_details' && ((user.role_name === ROLES.field && !Number(file.field_work_done)) || (user.role_name === ROLES.loan && !Number(file.loan_second_done))));
  if (parallelDesk) return file.rate_approval_status === 'Approved' && file.file_status !== 'Cancelled';
  if (history) return file.rate_approval_status === 'Approved' && file.file_status !== 'Cancelled' && (user.role_name !== ROLES.loan || Number(file.is_loan)===1) && (workflow.currentStep(file)?.role === user.role_name || history.some(([,flag])=>Number(file[flag])===1));
  const scope = taskScope(user);
  if (scope) return file.rate_approval_status === 'Approved' && file.file_status !== 'Cancelled' &&
    (Number(file.current_stage) >= scope.firstStage || user.role_name === ROLES.installation && Number(file.installation_work_done) === 1);
  if (user.role_name === ROLES.accounts) return file.file_status !== 'Cancelled' && (Number(file.pending_payments)>0 || Number(file.accounts_verified_payment)===1 || file.rate_approval_status === 'Approved' && (workflow.currentStep(file)?.role === ROLES.accounts || Boolean(Number(file.accounts_approved))));
  if (operations.includes(user.role_name)) return file.rate_approval_status === 'Approved' && file.file_status !== 'Cancelled';
  if (/manager/i.test(user.role_name)) return Number(file.owner_manager_id) === Number(user.id) || Number(file.assigned_to) === Number(user.id) || Number(file.lead_created_by) === Number(user.id);
  return /sales/i.test(user.role_name) && (Number(file.assigned_to) === Number(user.id) || Number(file.created_by) === Number(user.id));
}
function decorate(file, user) {
  const current = workflow.deskStep(file, user);
  const decorated = {
    ...file,
    stage_name: current?.name,
    current_stage_name: current?.name,
    assigned_role: current?.role,
    workflow_step: current?.key,
    track: workflow.trackFor(file, current),
    awaiting_approval: file.rate_approval_status !== 'Approved',
    can_act: file.file_status !== 'Cancelled' && file.file_status !== 'Completed' && (isAdmin(user) || current?.role === user.role_name),
    can_delete: isAdmin(user),
    can_cancel_payment: isAccounts(user),
    can_cancel: file.file_status !== 'Cancelled' && file.file_status !== 'Completed' && isAdmin(user),
    can_verify: isAccounts(user),
    can_add_payment: file.file_status !== 'Cancelled' && (isAccounts(user) || /sales/i.test(user.role_name))
  };
  if (user.role_name === ROLES.accounts) {
    const checkpointPending = current?.role === ROLES.accounts && file.file_status !== 'Completed';
    const paymentPending = Number(file.pending_payments)>0;
    const pending = checkpointPending || paymentPending;
    const paymentPhase = ['payment_first','payment_after','payment_final'].includes(current?.key) ? current.key : Number(file.current_stage) >= 15 ? 'payment_final' : Number(file.current_stage) >= 6 ? 'payment_after' : 'payment_first';
    const accounts_section = pending ? ({payment_first:'accounts_new_pending',payment_after:'accounts_after_pending',payment_final:'accounts_final_pending'})[paymentPhase] : Number(file.accounts_final_done)===1 ? 'accounts_final_done' : null;
    return { ...decorated, accounts_only:true, accounts_section, accounts_pending:pending, accounts_completed:!pending,
      track:'solar', awaiting_approval:false,
      ...(paymentPending && !checkpointPending ? {file_status:'Active',stage_status:'Pending',stage_name:'Payment verification pending',current_stage_name:'Payment verification pending',assigned_role:ROLES.accounts,workflow_step:'payment_verification',can_act:false} : {}),
      ...(pending ? {} : {file_status:'Completed',stage_status:'Completed',
        stage_name:'Accounts approval completed',current_stage_name:'Accounts approval completed',assigned_role:ROLES.accounts,can_act:false}) };
  }
  const scope = taskScope(user);
  if (!scope) return decorated;
  const fields = ['id','file_number','customer_name','phone_number','reference_name','reference_phone','aen_office','current_stage','version',
    'connection_category','property_type','modification_type','modification_remarks','inverter_capacity_kw',
    'kw_with_subsidy','kw_without_subsidy','panel_company','panel_wattage','inverter_company','inverter_phase',
    'k_number','current_sanctioned_load','extended_load_kw','structure_height_front','structure_height_back','other_site_notes','installation_team','created_at',
    'portal_installation_done','portal_subsidy_done','installation_work_done','installation_feedback_done','loan_online_done','loan_first_done','loan_second_done','field_load_done','field_solar_done','field_work_done','field_meter_done','can_act','can_cancel','stage_status','file_status','stage_name','current_stage_name','assigned_role','workflow_step'];
  const scoped = Object.fromEntries(fields.map(key => [key, decorated[key]]));
  if (user.role_name === ROLES.loan) Object.assign(scoped,{is_loan:file.is_loan,loan_amount:file.loan_amount,loan_bank_name:file.loan_bank_name});
  const loanBranchReady = !('loan_online_done' in file) || Number(file.loan_online_done);
  const parallelDesk = (current?.key === 'load_offline' && user.role_name === ROLES.loan && Number(file.workflow_version || 1) >= 2 && loanBranchReady && !Number(file.loan_first_done)) || (current?.key === 'load_approval' && ((user.role_name === ROLES.field && !Number(file.field_load_done)) || (user.role_name === ROLES.loan && !Number(file.loan_first_done)))) || (current?.key === 'installation_details' && ((user.role_name === ROLES.field && !Number(file.field_work_done)) || (user.role_name === ROLES.loan && !Number(file.loan_second_done))));
  const done = (!parallelDesk && (submissionTasks(user) ? current?.role !== user.role_name :
    (Number(file.current_stage) > scope.firstStage || user.role_name === ROLES.installation && Number(file.installation_work_done)) && !scope.keys.includes(current?.key))) || file.file_status === 'Completed';
  return { ...scoped, [scope.flag]:true, track:user.role_name === ROLES.field && current?.key === 'load_offline' ? 'load' : 'solar', awaiting_approval:false,
    can_add_payment:false, can_verify:false, can_cancel:false,
    ...(done ? { file_status:'Completed',stage_status:'Completed',stage_name:scope.completed,
      current_stage_name:scope.completed,assigned_role:scope.role,workflow_step:scope.firstKey,can_act:false } : {}) };
}
function endpoint(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (!error.status) console.error('Web workflow:', error);
      res.status(error.status || 500).json({
        success: false,
        message: error.status ? error.message : 'Unable to complete the request. Please try again.'
      });
    }
  };
}
exports.metadata = endpoint(async (req, res) => {
  await userFor(req);
  res.json({
    steps: workflow.STEPS
  });
});
exports.queue = endpoint(async (req, res) => {
  const user = await userFor(req);
  const [rows] = await db.query(`SELECT pf.*, ${fieldHistorySQL}, l.assigned_to, l.created_by AS lead_created_by, owner.manager_id AS owner_manager_id,
    EXISTS(SELECT 1 FROM file_stage_logs al WHERE al.file_id=pf.id AND al.stage_number IN (5,7,15) AND al.action_taken IN ('Proceed','Approve','Approved','Pass')) AS accounts_approved,
    EXISTS(SELECT 1 FROM project_payments vp WHERE vp.file_id=pf.id AND vp.is_verified=1) AS accounts_verified_payment,
    (SELECT COALESCE(SUM(amount),0) FROM project_payments WHERE file_id=pf.id AND is_verified=1) AS total_paid,
    (SELECT COALESCE(SUM(amount),0) FROM project_payments WHERE file_id=pf.id AND is_verified=0 AND status='Pending') AS pending_payments,
    (SELECT remarks FROM file_stage_logs WHERE file_id=pf.id ORDER BY id DESC LIMIT 1) AS latest_remarks,
    (SELECT sla_deadline FROM file_stage_logs WHERE file_id=pf.id AND sla_deadline IS NOT NULL ORDER BY id DESC LIMIT 1) AS sla_deadline
    FROM project_files pf JOIN leads l ON l.id=pf.lead_id LEFT JOIN users owner ON owner.id=l.assigned_to ORDER BY pf.id DESC`);
  const files = rows.filter(f => canRead(user, f)).map(f => decorate(f, user));
  let desk_users = [];
  if (isAdmin(user)) {
    const deskRoles = operations.filter(role => role !== ROLES.admin);
    const [people] = await db.query(`SELECT u.id,u.full_name,r.role_name FROM users u
      JOIN roles r ON r.id=u.role_id WHERE u.status='Active' AND u.is_deleted=0
      AND r.role_name IN (${deskRoles.map(()=>'?').join(',')}) ORDER BY u.full_name`,deskRoles);
    desk_users = people.map(person => ({...person,
      pending_count:files.filter(file => file.file_status!=='Cancelled' && (person.role_name===ROLES.accounts && Number(file.pending_payments)>0 || file.file_status!=='Completed' && file.assigned_role===person.role_name)).length,
      shared_desk:people.filter(other=>other.role_name===person.role_name).length>1
    }));
    for (const file of files) file.assigned_person_names = people.filter(person=>person.role_name===file.assigned_role).map(person=>person.full_name).join(', ');
  }
  res.json({
    files,
    desk_users,
    role: user.role_name,
    is_admin: isAdmin(user)
  });
});
exports.detail = endpoint(async (req, res) => {
  const user = await userFor(req);
  const file = await fileFor(req.params.fileId);
  if (!canRead(user, file)) throw fail(403, 'You do not have access to this file.');
  if (!workflow.currentStep(file)) throw fail(409,'This file has an unsupported stage. Contact your administrator.');
  const loanBranch = (req.query || {}).branch === 'loan' && user.role_name === ROLES.online &&
    Number(file.is_loan) === 1 && !Number(file.loan_online_done);
  const [timeline, payments, documents, expenses, [events]] = await Promise.all([model.getFileTimeline(db, file.id), model.getPaymentsByFileId(db, file.id), model.getDocumentsByFileId(db, file.id), model.getExpensesByFileId(db, file.id), db.query(`SELECT e.*, u.full_name AS performed_by_name FROM web_workflow_events e LEFT JOIN users u ON u.id=e.performed_by WHERE e.file_id=? ORDER BY e.id`, [file.id])]);
  const recorded_received = payments.filter(p => Number(p.is_verified) === 1 || p.status === 'Pending').reduce((sum, p) => sum + Number(p.amount), 0);
  const total_paid = payments.filter(p => Number(p.is_verified) === 1).reduce((sum, p) => sum + Number(p.amount), 0);
  res.json({
    ...(taskScope(user) ? ownTaskDetail(file, user, timeline, documents, events) : {
    file: loanBranch ? {...decorate(file, user), assigned_role:ROLES.online, workflow_step:'loan_online', stage_name:workflow.LOAN_ONLINE_STEP.name, current_stage_name:workflow.LOAN_ONLINE_STEP.name, can_act:file.file_status !== 'Cancelled' && file.file_status !== 'Completed'} : decorate(file, user),
    accounts_only:user.role_name === ROLES.accounts,
    steps: workflow.pathFor(file).filter(s => user.role_name !== ROLES.accounts || s.role === ROLES.accounts),
    current: loanBranch ? workflow.LOAN_ONLINE_STEP : user.role_name === ROLES.accounts && workflow.currentStep(file)?.role !== ROLES.accounts ? {...workflow.STEPS.find(s=>s.key==='payment_first'),key:Number(file.pending_payments)>0?'payment_verification':'payment_first',name:Number(file.pending_payments)>0?'Payment verification pending':'Accounts approval completed'} : workflow.currentStep(file),
    timeline: user.role_name === ROLES.accounts ? timeline.filter(t=>[5,7,15].includes(Number(t.stage_number))) : timeline,
    payments,
    documents,
    expenses,
    events: user.role_name === ROLES.accounts ? events.filter(e=>['payment_first','payment_after','payment_final'].includes(e.step_key) || ['Payment Added','Payment Verified'].includes(e.action)) : events,
    total_paid,
    recorded_received,
    pending_verification: recorded_received - total_paid,
    balance_due: Math.max(0, Number(file.total_project_cost) - total_paid)
    })
  });
});
function ownTaskDetail(file, user, timeline, documents, events) {
  const scope = taskScope(user);
  const current = workflow.deskStep(file, user);
  const visibleKeys = submissionTasks(user) ? submissionTasks(user).filter(([key,flag])=>key===current.key || Number(file[flag])===1).map(([key])=>key) : scope.keys.filter(key => key === scope.firstKey || key === current.key || file.file_status === 'Completed');
  const fallbackKey = submissionTasks(user) ? visibleKeys.at(-1) : scope.firstKey;
  return { [scope.flag]:true, file:decorate(file,user),
    current:scope.keys.includes(current.key) ? current : workflow.STEPS.find(s => s.key === fallbackKey),
    steps:workflow.STEPS.filter(s => visibleKeys.includes(s.key)),
    timeline:timeline.filter(row => scope.stages.includes(Number(row.stage_number)) && (user.role_name !== ROLES.field || Number(row.stage_number)!==0 || /AEN submission/i.test(row.stage_name || ''))),
    documents:documents.filter(row => scope.keys.includes(row.workflow_step)),
    events:events.filter(row => scope.keys.includes(row.step_key)),payments:[],expenses:[] };
}
exports.byLead = endpoint(async (req, res) => {
  const [rows] = await db.query('SELECT id FROM project_files WHERE lead_id=? ORDER BY id DESC LIMIT 1', [req.params.leadId]);
  if (!rows[0]) throw fail(404, 'No project file yet. Mark the lead Won and complete the project form first.');
  req.params.fileId = rows[0].id;
  return exports.detail(req, res);
});
async function logEvent(connection, file, current, user, action, payload, next) {
  await connection.query(`INSERT INTO web_workflow_events (file_id,step_key,action,payload,performed_by) VALUES (?,?,?,?,?)`, [file.id, current.key, action, JSON.stringify(payload), user.id]);
  const [roles] = await connection.query('SELECT id FROM roles WHERE role_name=? LIMIT 1', [current.role]);
  await model.createStageLog(connection, {
    file_id: file.id,
    stage_number: current.stage,
    stage_name: current.name,
    assigned_role_id: roles[0]?.id,
    action_taken: action,
    remarks: payload.remarks,
    proof_attachment_url: payload.proof_url,
    performed_by: user.id,
    sla_hours_allowed: next?.hours || current.hours,
    sla_deadline: next ? new Date(Date.now() + next.hours * 3600000) : null
  });
}
exports.action = endpoint(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const user = await userFor(req, connection);
    const file = await fileFor(req.params.fileId, connection, true);
    const primary = workflow.currentStep(file);
    const current = workflow.deskStep(file, user);
    const payload = req.body;
    const loanBranch = payload.branch === 'loan' && user.role_name === ROLES.online &&
      Number(file.is_loan) === 1 && !Number(file.loan_online_done);
    if (user.role_name === ROLES.portal && !['Proceed','Hold'].includes(payload.action)) throw fail(403, 'Portal Entry can only Proceed or Hold.');
    if (!canRead(user, file)) throw fail(403, 'You do not have access to this file.');
    if (!current) throw fail(409, 'This file has an unsupported stage. Contact your administrator.');
    if (!Number.isInteger(payload.version) || payload.version !== Number(file.version)) throw fail(409, 'This file changed. Refresh and try again.');
    if (['Cancelled', 'Completed'].includes(file.file_status)) throw fail(409, 'This file is already closed or cancelled.');
    if (!['Proceed', 'Pass', 'Hold', 'Cancel', 'In Process'].includes(payload.action)) throw fail(400, 'Invalid action.');
    if (loanBranch) {
      if (!['Proceed', 'Hold'].includes(payload.action)) throw fail(400, 'Loan branch supports Proceed or Hold.');
      if (payload.action === 'Hold' && !String(payload.remarks || '').trim()) throw fail(400, 'Please enter a reason.');
      await logEvent(connection, file, workflow.LOAN_ONLINE_STEP, user, payload.action, {
        ...payload,
        remarks: String(payload.remarks || '').trim(),
        branch: 'loan'
      }, null);
      await connection.commit();
      res.json({success:true, message:payload.action === 'Hold' ? 'Loan file put on hold.' : 'Loan file submitted to Rahul.'});
      notifyWorkflow(file, user, payload.action, payload.remarks);
      return;
    }
    const cancel = payload.action === 'Cancel';
    if (cancel && !isAdmin(user)) throw fail(403, 'Only Admin can cancel a project file.');
    if (!isAdmin(user) && current.role !== user.role_name) throw fail(403, 'This action belongs to the assigned desk.');
    if (['Hold', 'Cancel'].includes(payload.action) && !String(payload.remarks || '').trim()) throw fail(400, 'Please enter a reason.');
    if (payload.action === 'In Process' && current.key !== 'installation') throw fail(400, 'In Process is only available for installation.');
    const proceeding = ['Pass', 'Proceed'].includes(payload.action);
    if (payload.action === 'Pass' && current.key !== 'approval') throw fail(400, 'This file has already passed initial approval.');
    if (proceeding) {
      const error = workflow.validateCompletion(current, payload);
      if (error) throw fail(400, error);
      if (current.proof || current.pdf) {
        const [docs] = await connection.query('SELECT * FROM project_documents WHERE id=? AND file_id=? AND workflow_step=?', [payload.document_id || 0, file.id, current.key]);
        if (!docs[0]) throw fail(400, current.pdf ? 'Upload the Work Completion PDF before proceeding.' : 'Upload the required photo before proceeding.');
        if (current.pdf ? !/\.pdf$/i.test(docs[0].file_url) : !/\.(jpe?g|png|webp)$/i.test(docs[0].file_url)) throw fail(400, 'The proof file has the wrong type.');
        payload.proof_url = docs[0].file_url;
      }
      if (Array.isArray(current.requiredDocuments) && current.requiredDocuments.length) {
        const [requiredDocs] = await connection.query(
          'SELECT doc_type FROM project_documents WHERE file_id=? AND workflow_step=? AND doc_type IN (?)',
          [file.id, current.key, current.requiredDocuments]
        );
        const uploaded = new Set(requiredDocs.map(doc => doc.doc_type));
        const missing = current.requiredDocuments.filter(name => !uploaded.has(name));
        if (missing.length) throw fail(400, `Upload ${missing.join(' and ')} before proceeding.`);
      }
    }
    // Independent desk submissions record their proof/event without moving
    // the primary desk. Its later Proceed skips already submitted work.
    if (current.key !== primary.key) {
      if (!['Proceed','Hold','In Process'].includes(payload.action)) throw fail(400,'Unsupported parallel desk action.');
      await logEvent(connection,file,current,user,payload.action,payload,null);
      await connection.query('UPDATE project_files SET installation_team=?, version=version+1 WHERE id=?',
        [current.team && payload.installation_team ? String(payload.installation_team).trim() : file.installation_team,file.id]);
      await connection.commit();
      res.json({success:true,message:proceeding ? 'Desk task completed.' : 'Desk task updated.'});
      notifyWorkflow(file, user, payload.action, payload.remarks);
      /* Legacy notification dispatcher replaced by task-aware delivery.
      Promise.resolve().then(async () => {
        const notifications = require('../services/notificationService');
        if (typeof notifications.notifyParallelDeskCompleted === 'function') {
          await notifications.notifyParallelDeskCompleted({
            fileId: file.id,
            fileNumber: file.file_number,
            customerName: file.customer_name,
            stageNumber: current.stage,
            stageName: current.name,
            deskRoleName: current.role,
            action: payload.action,
            performedByName: user.full_name,
            salesRepId: file.assigned_to
          });
        }
      }).catch(error => console.error('Parallel desk notification:', error.message)); */
      return;
    }
    const next = proceeding ? workflow.nextStep(file, current) : current;
    const status = cancel ? 'Cancelled' : payload.action === 'Hold' ? 'On Hold' : !next ? 'Completed' : 'Active';
    const stageStatus = cancel ? 'Cancelled' : payload.action === 'Hold' ? 'Hold' : payload.action === 'In Process' ? 'In Process' : 'Pending';
    await connection.query(`UPDATE project_files SET current_stage=?, sub_pipeline_step=?, is_in_modification=?,
      is_sub_pipeline_active=?, sub_pipeline_status=?, rate_approval_status=?, rate_approved_by=?,
      rate_approved_at=?, installation_team=?, file_status=?, stage_status=?, workflow_version=2, version=version+1 WHERE id=?`, [next?.stage ?? current.stage, next?.substep || 'Completed', next?.track === 'load' ? 1 : 0, next?.track === 'load' ? 1 : 0, current.key === 'load_approval' && proceeding ? 'Completed' : file.sub_pipeline_status, current.key === 'approval' && proceeding ? 'Approved' : file.rate_approval_status, current.key === 'approval' && proceeding ? user.id : file.rate_approved_by, current.key === 'approval' && proceeding ? new Date() : file.rate_approved_at, current.team && payload.installation_team ? String(payload.installation_team).trim() : file.installation_team, status, stageStatus, file.id]);
    await logEvent(connection, file, current, user, payload.action, payload, next);
    await connection.commit();
    res.json({
      success: true,
      message: cancel ? 'File cancelled. It is retained in Admin Cancel Logs.' : !next ? 'Project completed.' : 'File updated successfully.'
    });
    // Delivery failures must never undo a committed workflow action.
    notifyWorkflow(file, user, payload.action, payload.remarks);
    /* Task-aware dispatcher above includes parallel arrivals and completion.
    Promise.resolve().then(async () => {
      const notifications = require('../services/notificationService');
      const info = { fileId:file.id,fileNumber:file.file_number,customerName:file.customer_name,stageNumber:current.stage,stageName:current.name,remarks:payload.remarks,salesRepId:file.assigned_to,performedByName:user.full_name };
      if (cancel) await notifications.notifyFileCancelled(info);
      else if (payload.action === 'Hold') await notifications.notifyFileHold(info);
      else if (next && proceeding && typeof notifications.notifyStageAdvanced === 'function') await notifications.notifyStageAdvanced({
        fileId: file.id,
        fileNumber: file.file_number,
        customerName: file.customer_name,
        stageName: current.name,
        nextStageNumber: next.stage,
        nextStageName: next.name,
        nextRoleName: next.role,
        salesRepId: file.assigned_to,
        performedByName: user.full_name
      });
    }).catch(error => console.error('Workflow notification:', error.message)); */
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});
exports.addPayment = endpoint(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const user = await userFor(req, connection),
      file = await fileFor(req.params.fileId, connection, true);
    if (!canRead(user, file) || !decorate(file, user).can_add_payment) throw fail(403, 'You cannot add payments to this file.');
    const {
      amount,
      payment_mode,
      payment_stage,
      reference_number,
      bank_name
    } = req.body;
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0 || Number(amount) > 9999999999.99) throw fail(400, 'Enter a valid payment amount.');
    if (!['Cash', 'QR', 'Online', 'NEFT', 'Cheque'].includes(payment_mode)) throw fail(400, 'Select a payment mode.');
    if (!['Initial Advance', 'Pre-Install', 'Post-Install', 'Final Settlement'].includes(payment_stage)) throw fail(400, 'Select a payment stage.');
    const id = await model.createPayment(connection, {
      file_id: file.id,
      amount: Number(amount),
      payment_mode,
      payment_stage,
      reference_number,
      bank_name,
      created_by: user.id
    });
    await logEvent(connection, file, workflow.currentStep(file), user, 'Payment Added', {
      remarks: `Payment entry: ${Number(amount).toFixed(2)} (${payment_mode}); pending verification.`,
      payment_id: id
    }, null);
    await connection.commit();
    res.status(201).json({
      success: true,
      payment_id: id
    });
    Promise.resolve().then(() => require('../services/notificationService').notifyPaymentAdded({
      fileId: file.id, fileNumber: file.file_number, customerName: file.customer_name,
      amount, paymentMode: payment_mode, paymentStage: payment_stage, addedByName: user.full_name
    })).catch(error => console.error('Payment notification:', error.message));
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});
exports.verifyPayment = endpoint(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const user = await userFor(req, connection);
    if (!isAccounts(user)) throw fail(403, 'Only Accounts or Super Admin can verify payments.');
    const [rows] = await connection.query('SELECT * FROM project_payments WHERE id=? FOR UPDATE', [req.params.paymentId]);
    if (!rows[0]) throw fail(404, 'Payment not found.');
    const payment = rows[0],
      file = await fileFor(payment.file_id, connection, true);
    const newlyVerified = !Number(payment.is_verified);
    if (!canRead(user, file) || file.file_status === 'Cancelled') throw fail(403, 'You cannot verify payments for this file.');
    if (!Number(payment.is_verified)) {
      await model.verifyPayment(connection, payment.id, user.id);
      await logEvent(connection, file, workflow.currentStep(file), user, 'Payment Verified', {
        remarks: `Verified payment: ${Number(payment.amount).toFixed(2)}`,
        payment_id: payment.id
      }, null);
    }
    await connection.commit();
    res.json({
      success: true
    });
    if (newlyVerified) Promise.resolve().then(() => require('../services/notificationService').notifyPaymentVerified({
      fileId: file.id, fileNumber: file.file_number, customerName: file.customer_name,
      amount: payment.amount, paymentStage: payment.payment_stage, verifiedByName: user.full_name,
      salesRepId: file.assigned_to
    })).catch(error => console.error('Payment notification:', error.message));
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});
exports.cancelPayment = endpoint(async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const user = await userFor(req, connection);
    if (!isAccounts(user)) throw fail(403, 'Only Accounts or Super Admin can cancel a payment entry.');
    const [rows] = await connection.query('SELECT * FROM project_payments WHERE id=? FOR UPDATE', [req.params.paymentId]);
    const payment = rows[0];
    if (!payment) throw fail(404, 'Payment not found.');
    const file = await fileFor(payment.file_id, connection, true);
    if (!canRead(user, file) || file.file_status === 'Cancelled') throw fail(403, 'You cannot cancel this payment entry.');
    if (Number(payment.is_verified) || payment.status !== 'Pending') throw fail(409, 'Only pending payment entries can be cancelled.');
    const reason = String(req.body?.reason || '').trim();
    if (!reason) throw fail(400, 'Enter a cancellation reason.');
    await connection.query('UPDATE project_payments SET status=? WHERE id=? AND is_verified=0', ['Cancelled', payment.id]);
    await logEvent(connection, file, workflow.currentStep(file), user, 'Payment Cancelled', {
      payment_id: payment.id,
      remarks: `Cancelled payment: ${Number(payment.amount).toFixed(2)}. ${reason}`
    }, null);
    await connection.commit();
    res.json({ success:true, message:'Payment entry cancelled.' });
    Promise.resolve().then(async () => {
      const service = require('../services/notificationService');
      const payload = { title: `Payment cancelled: ${file.file_number}`,
        body: `${file.customer_name}: INR ${Number(payment.amount).toLocaleString('en-IN')} payment entry cancelled by ${user.full_name}. Reason: ${reason}`,
        type: 'payment_cancelled', referenceId: file.id };
      await service.sendToRole(1, payload);
      if (payment.created_by) await service.sendToUser(payment.created_by, payload);
    }).catch(error => console.error('Payment cancellation notification:', error.message));
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
});
exports.upload = endpoint(async (req, res) => {
  let storedPath;
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const user = await userFor(req,connection),
      file = await fileFor(req.params.fileId,connection,true);
    if (user.role_name === ROLES.portal) throw fail(403, 'Document uploads are not available for Portal Entry.');
    if (!canRead(user, file) || ['Cancelled', 'Completed'].includes(file.file_status) || taskScope(user) && workflow.deskStep(file,user)?.role !== user.role_name) throw fail(403, 'You cannot upload documents to this file.');
    if (!req.file) throw fail(400, 'Choose a file to upload (maximum 10 MB).');
    const current = workflow.deskStep(file,user);
    if (!current) throw fail(409,'This file has an unsupported stage.');
    const isProof = req.body.workflow_step === current.key;
    if (req.body.workflow_step && !isProof) throw fail(409, 'The stage changed. Refresh before uploading.');
    if (isProof && !decorate(file, user).can_act) throw fail(403, 'Only the assigned desk can upload stage proof.');
    const ext = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'application/pdf': '.pdf'
    }[req.file.mimetype];
    if (!ext) throw fail(400, 'Choose a JPG, PNG, WebP or PDF file.');
    const buffer = req.file.buffer;
    const signature = ext === '.pdf' ? buffer.subarray(0, 5).toString() === '%PDF-' : ext === '.jpg' ? buffer[0] === 255 && buffer[1] === 216 : ext === '.png' ? buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' : buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
    if (!signature) throw fail(400, 'File content does not match its type.');
    if (isProof && current.proof && ext === '.pdf') throw fail(400, 'This stage requires a photo.');
    if (isProof && current.pdf && ext !== '.pdf') throw fail(400, 'This stage requires a PDF.');
    const directory = path.join(__dirname, '../private_documents');
    await fs.mkdir(directory, {
      recursive: true
    });
    const name = randomUUID() + ext;
    storedPath = path.join(directory, name);
    await fs.writeFile(storedPath, buffer);
    // Required stage slips must retain their submitted document type. Previously
    // every non-proof upload at a required-document stage could be stored as a
    // generic proof label, so the action validator could not find "Application
    // fee slip" / "Demand slip" and rejected Proceed with HTTP 400.
    const submittedType = String(req.body.doc_type || '').trim().slice(0, 100);
    const isRequiredDocument = current.requiredDocuments?.includes(submittedType);
    const documentType = isRequiredDocument
      ? submittedType
      : isProof
        ? current.proof || 'Work Completion PDF'
        : submittedType || 'Other';
    const workflowStep = isProof || current.requiredDocuments?.includes(documentType) ? current.key : null;
    const [result] = await connection.query(`INSERT INTO project_documents (file_id,doc_type,file_url,original_filename,uploaded_by,workflow_step) VALUES (?,?,?,?,?,?)`, [file.id, documentType, '/private-documents/' + name, req.file.originalname, user.id, workflowStep]);
    await logEvent(connection,file,current,user,'Document Uploaded',{ remarks:documentType + ': ' + req.file.originalname,document_id:result.insertId },null);
    await connection.commit();
    res.status(201).json({
      success: true,
      document_id: result.insertId
    });
    Promise.resolve().then(() => require('../services/notificationService').notifyDocumentUploaded({
      fileId: file.id, fileNumber: file.file_number, customerName: file.customer_name,
      docType: documentType, currentRoleName: current.role,
      uploadedByName: user.full_name, salesRepId: file.assigned_to
    })).catch(error => console.error('Document notification:', error.message));
  } catch (error) {
    await connection.rollback();
    if (storedPath) await fs.unlink(storedPath).catch(() => {});
    throw error;
  } finally { connection.release(); }
});
exports.download = endpoint(async (req, res) => {
  const user = await userFor(req);
  const [rows] = await db.query('SELECT * FROM project_documents WHERE id=?', [req.params.documentId]);
  if (!rows[0]) throw fail(404, 'Document not found.');
  const file = await fileFor(rows[0].file_id);
  if (!canRead(user, file) || taskScope(user) && !taskScope(user).keys.includes(rows[0].workflow_step)) throw fail(403, 'You do not have access to this document.');
  const base = path.resolve(__dirname, rows[0].file_url.startsWith('/private-documents/') ? '../private_documents' : '../uploads/documents');
  const target = path.resolve(base, path.basename(rows[0].file_url));
  if (!target.startsWith(base + path.sep)) throw fail(400, 'Invalid document path.');
  await fs.access(target).catch(() => {
    throw fail(404, 'The document file is unavailable.');
  });
  res.set('Content-Disposition', 'inline');
  res.sendFile(target);
});
exports.documents = endpoint(async (req, res) => {
  const user = await userFor(req);
  const [rows] = await db.query(`SELECT pd.*, ${fieldHistorySQL},
    (SELECT COALESCE(SUM(pp.amount),0) FROM project_payments pp WHERE pp.file_id=pf.id AND pp.is_verified=0 AND pp.status='Pending') AS pending_payments,pf.modification_type,pf.is_in_modification,pf.is_loan,pf.customer_name,pf.file_number,
    pf.rate_approval_status,pf.file_status,pf.current_stage,pf.workflow_version,pf.sub_pipeline_step,
    EXISTS(SELECT 1 FROM file_stage_logs al WHERE al.file_id=pf.id AND al.stage_number IN (5,7,15) AND al.action_taken IN ('Proceed','Approve','Approved','Pass')) AS accounts_approved,
    EXISTS(SELECT 1 FROM project_payments vp WHERE vp.file_id=pf.id AND vp.is_verified=1) AS accounts_verified_payment,pf.created_by,l.assigned_to,l.created_by AS lead_created_by,
    owner.manager_id AS owner_manager_id FROM project_documents pd
    JOIN project_files pf ON pf.id=pd.file_id JOIN leads l ON l.id=pf.lead_id
    LEFT JOIN users owner ON owner.id=l.assigned_to ORDER BY pd.id DESC`);
  const allowed = rows.filter(row => canRead(user, row) && (!taskScope(user) || taskScope(user).keys.includes(row.workflow_step)));
  res.json({
    documents: allowed
  });
});
exports.canRead = canRead;
exports.userFor = userFor;
exports.fileFor = fileFor;

exports.permanentDelete = endpoint(async (req,res) => {
  const user = await userFor(req);
  if (!isAdmin(user)) throw fail(403,'Only Admin can permanently delete projects.');
  const connection = await db.getConnection();
  try { res.json(await require('../services/deleteProject').deleteProject(connection,user,req.params.fileId,req.body)); } finally { connection.release(); }
});
