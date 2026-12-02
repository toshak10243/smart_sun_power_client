// Read-only diagnostics: validate FCM messages with dryRun=true; never deliver
// a test notification or expose device tokens/credentials.
require('../services/notificationService');
const admin = require('firebase-admin');
const { db } = require('../config/db');
(async () => {
  try {
    const [rows] = await db.query(`SELECT r.role_name, COUNT(*) AS active_users,
      SUM(u.fcm_token IS NOT NULL AND u.fcm_token <> '') AS devices
      FROM users u JOIN roles r ON r.id=u.role_id
      WHERE u.status='Active' AND u.is_deleted=0 GROUP BY r.role_name`);
    console.log('TOKEN_COVERAGE', JSON.stringify(rows));
    const [devices] = await db.query(`SELECT r.role_name,u.fcm_token FROM users u JOIN roles r ON r.id=u.role_id
      WHERE u.status='Active' AND u.is_deleted=0 AND u.fcm_token IS NOT NULL AND u.fcm_token<>''`);
    const seen = new Set();
    for (const device of devices) {
      if (seen.has(device.role_name)) continue;
      seen.add(device.role_name);
      try {
        await admin.messaging().send({ token: device.fcm_token,
          notification: { title: 'Validation only', body: 'Not delivered' } }, true);
        console.log('FCM_DRY_RUN', device.role_name, 'OK');
      } catch (error) {
        console.log('FCM_DRY_RUN', device.role_name, error.code || 'VALIDATION_FAILED');
      }
    }
  } finally { await db.end(); }
})().catch(error => { console.error('DIAGNOSTIC_FAILED', error.code || error.message); process.exitCode = 1; });
