const workflow = require('./webWorkflow');

function pendingDesks(file) {
  if (['Completed', 'Cancelled'].includes(file.file_status)) return [];
  const tasks = new Map();
  for (const role_name of Object.values(workflow.ROLES)) {
    const task = workflow.deskStep(file, { role_name });
    if (task?.role === role_name) tasks.set(task.key, task);
  }
  if (file.rate_approval_status === 'Approved' && Number(file.is_loan) === 1 && !Number(file.loan_online_done)) {
    tasks.set('loan_online', workflow.LOAN_ONLINE_STEP);
  }
  return [...tasks.values()];
}

async function deliver(file, before, actor, action, remarks) {
  const service = require('./notificationService');
  const oldTasks = new Set(pendingDesks(before).map(task => task.key));
  const recipients = new Set();
  const context = `${file.customer_name} (${file.file_number})`;
  const tasks = pendingDesks(file);
  for (const task of tasks.filter(task => !oldTasks.has(task.key) || before.file_status === 'On Hold')) {
    const payload = { title: `Action required: ${task.name}`, body: `${context}\nPending: ${task.name}\nUpdated by: ${actor.full_name || 'Staff'}`, type: 'stage_advanced', referenceId: file.id };
    await service.sendToRoleName(task.role, payload);
    if (task.role === workflow.ROLES.admin) recipients.add('admin');
  }
  const payload = {
    title: `${file.file_status === 'Completed' ? 'Project completed' : 'Project update'}: ${file.file_number}`,
    body: `${context}\n${workflow.currentStep(before)?.name || 'Project'}: ${action} by ${actor.full_name || 'Staff'}${remarks ? `\nReason: ${remarks}` : ''}\n${tasks.length ? `Pending: ${tasks.map(task => task.name).join('; ')}` : `Status: ${file.file_status}`}`,
    type: 'stage_advanced', referenceId: file.id
  };
  if (!recipients.has('admin')) await service.sendToRole(1, payload);
  if (file.assigned_to) await service.sendToUser(file.assigned_to, payload);
}

module.exports = { pendingDesks, deliver };
