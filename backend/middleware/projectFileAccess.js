const { db } = require('../config/db');
const ctrl = require('../controllers/webWorkflowController');
function check({ accounts = false, legacyAction = false } = {}) {
  return async (req,res,next) => {
    try {
      const user = await ctrl.userFor(req);
      if (accounts && !['Super Admin','Admin','Accounts'].includes(user.role_name)) return res.status(403).json({ message:'Only Accounts or Super Admin can perform this action.' });
      if (['Cancel','Reject'].includes(req.body?.action) && !['Super Admin','Admin'].includes(user.role_name)) return res.status(403).json({message:'Only Admin can cancel a project file.'});
      let fileId = req.params.fileId;
      if (req.params.paymentId || req.params.expenseId) {
        const table = req.params.paymentId ? 'project_payments' : 'project_expenses';
        const [rows] = await db.query('SELECT file_id FROM ' + table + ' WHERE id=?',[req.params.paymentId || req.params.expenseId]);
        if (!rows[0]) return res.status(404).json({ message:'Entry not found.' });
        fileId = rows[0].file_id;
      }
      if (req.params.leadId) {
        const [rows] = await db.query('SELECT id FROM project_files WHERE lead_id=? LIMIT 1',[req.params.leadId]);
        if (!rows[0]) return res.status(404).json({ message:'No project file found.' });
        fileId = rows[0].id;
      }
      if (fileId) {
        const file = await ctrl.fileFor(fileId);
        if (!ctrl.canRead(user,file)) return res.status(403).json({ message:'You do not have access to this file.' });
        if (legacyAction && Number(file.workflow_version) === 2) return res.status(409).json({ message:'This project uses the updated web workflow. Please open it in the web portal.' });
        if (req.method !== 'GET' && file.file_status === 'Cancelled') return res.status(409).json({ message:'This file is cancelled.' });
      }
      next();
    } catch(error) { res.status(error.status || 500).json({ message:error.status ? error.message : 'Unable to check project access.' }); }
  };
}
module.exports = { check };
