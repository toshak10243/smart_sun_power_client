// routes/projectFileRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { verifyToken } = require('../middleware/authMiddleware');
const ctrl = require('../controllers/projectFileController');
const { check } = require('../middleware/projectFileAccess');
const fs = require('fs');
const { randomUUID } = require('crypto');

const storage = multer.diskStorage({
    destination: (req, file, cb) => { const dir = path.join(__dirname,'../uploads/documents'); fs.mkdirSync(dir,{ recursive:true }); cb(null,dir); },
    filename: (req, file, cb) => cb(null, randomUUID() + path.extname(file.originalname).toLowerCase())
});
const upload = multer({ storage, limits:{ fileSize:10 * 1024 * 1024 }, fileFilter:(req,file,cb) => {
    const allowed = { 'image/jpeg':['.jpg','.jpeg'], 'image/png':['.png'], 'image/webp':['.webp'], 'application/pdf':['.pdf'] };
    cb(null, Boolean(allowed[file.mimetype]?.includes(path.extname(file.originalname).toLowerCase())));
} });

router.post('/create', verifyToken, async (req,res,next) => {
    try {
        const access = require('../controllers/webWorkflowController');
        const user = await access.userFor(req);
        const [rows] = await require('../config/db').db.query('SELECT l.*,u.manager_id AS owner_manager_id FROM leads l LEFT JOIN users u ON u.id=l.assigned_to WHERE l.id=?',[req.body.lead_id]);
        const lead = rows[0];
        if (!lead) return res.status(404).json({ message:'Lead not found.' });
        const owns = Number(lead.assigned_to) === Number(user.id) || Number(lead.created_by) === Number(user.id);
        const manages = /manager/i.test(user.role_name) && Number(lead.owner_manager_id) === Number(user.id);
        if (!['Super Admin','Admin'].includes(user.role_name) && !owns && !manages) return res.status(403).json({ message:'You cannot create a project for this lead.' });
        next();
    } catch(error) { next(error); }
}, ctrl.createFile);
router.get('/my-queue', verifyToken, ctrl.getMyQueue);
router.get('/dashboard/stats', verifyToken, ctrl.getDashboardStats);
router.get('/sales/won-files', verifyToken, ctrl.getSalesWonFiles);
router.get('/documents/all', verifyToken, ctrl.getAllDocuments);
router.get('/lead/:leadId/tracker', verifyToken, check(), ctrl.getTracker);
router.get('/:fileId', verifyToken, check(), ctrl.getFileDetail);
router.post('/:fileId/stage-action', verifyToken, check({ legacyAction:true }), ctrl.stageAction);
router.post('/:fileId/payment', verifyToken, check(), ctrl.addPayment);
router.patch('/payment/:paymentId/verify', verifyToken, check({ accounts:true }), ctrl.verifyPayment);
router.patch('/payment/:paymentId/toggle-clear', verifyToken, check({ accounts:true }), ctrl.togglePaymentClear);
router.post('/:fileId/expense', verifyToken, check({ accounts:true }), ctrl.addExpense);
router.get('/:fileId/expenses', verifyToken, check(), ctrl.getExpenses);
router.patch('/expense/:expenseId/toggle-clear', verifyToken, check({ accounts:true }), ctrl.toggleExpenseClear);
router.patch('/:fileId/rate-approval', verifyToken, check({ legacyAction:true }), ctrl.updateRateApproval);
router.post('/:fileId/document', verifyToken, check(), upload.single('file'), ctrl.uploadDocument);

router.use((error,req,res,next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({ message:error.code === 'LIMIT_FILE_SIZE' ? 'Maximum upload size is 10 MB.' : 'Invalid upload.' });
  next(error);
});
module.exports = router;
