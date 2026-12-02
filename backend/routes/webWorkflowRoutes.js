const express = require('express');
const multer = require('multer');
const {
  verifyToken
} = require('../middleware/authMiddleware');
const ctrl = require('../controllers/webWorkflowController');
const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 5
  }
});
router.use(verifyToken);
router.post('/create', async (req, res, next) => {
  try {
    const user = await ctrl.userFor(req);
    const [rows] = await require('../config/db').db.query(`SELECT l.*, u.manager_id AS owner_manager_id FROM leads l LEFT JOIN users u ON u.id=l.assigned_to WHERE l.id=?`, [req.body.lead_id]);
    const lead = rows[0];
    if (!lead) return res.status(404).json({
      message: 'Lead not found.'
    });
    const admin = ['Super Admin', 'Admin'].includes(user.role_name);
    const owns = Number(lead.assigned_to) === Number(user.id) || Number(lead.created_by) === Number(user.id);
    const team = /manager/i.test(user.role_name) && Number(lead.owner_manager_id) === Number(user.id);
    if (!admin && !owns && !team) return res.status(403).json({
      message: 'You cannot create a file for this lead.'
    });
    for (const key of ['current_sanctioned_load', 'kw_with_subsidy', 'inverter_kw', 'total_project_cost', 'advance_amount']) {
      if (!Number.isFinite(Number(req.body[key])) || Number(req.body[key]) <= 0) return res.status(400).json({
        message: 'Enter a valid ' + key.replaceAll('_', ' ') + '.'
      });
    }
    for (const key of ['customer_name', 'phone_number', 'aen_office', 'k_number', 'panel_company', 'panel_wattage', 'inverter_company']) {
      if (!String(req.body[key] || '').trim()) return res.status(400).json({
        message: 'Enter ' + key.replaceAll('_', ' ') + '.'
      });
    }
    if (!['1 Phase', '3 Phase'].includes(req.body.inverter_phase)) return res.status(400).json({
      message: 'Select inverter phase.'
    });
    if (!['Cash', 'QR', 'Online', 'NEFT', 'Cheque'].includes(req.body.payment_mode)) return res.status(400).json({
      message: 'Select payment mode.'
    });
    for (const key of ['is_loan','modification_required']) {
      if (typeof req.body[key] !== 'boolean') return res.status(400).json({ message:'Choose the loan and modification options.' });
    }
    req.webWorkflow = true;
    return require('../controllers/projectFileController').createFile(req, res);
  } catch (error) {
    next(error);
  }
});
router.get('/metadata', ctrl.metadata);
router.get('/queue', ctrl.queue);
router.get('/documents', ctrl.documents);
router.get('/documents/:documentId/view', ctrl.download);
router.get('/lead/:leadId', ctrl.byLead);
router.get('/:fileId/detail', ctrl.detail);
router.delete('/:fileId', ctrl.permanentDelete);
router.post('/:fileId/action', ctrl.action);
router.post('/:fileId/payments', ctrl.addPayment);
router.patch('/payments/:paymentId/verify', ctrl.verifyPayment);
router.patch('/payments/:paymentId/cancel', ctrl.cancelPayment);
router.post('/:fileId/documents', upload.single('file'), ctrl.upload);
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({
    success: false,
    message: error.code === 'LIMIT_FILE_SIZE' ? 'Maximum upload size is 10 MB.' : 'Invalid upload.'
  });
  next(error);
});
module.exports = router;
