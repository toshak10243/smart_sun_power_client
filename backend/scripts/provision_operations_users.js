require('dotenv').config();
const bcrypt = require('bcrypt');
const { db } = require('../config/db');
const users = [
  ['admin','Admin','Super Admin'], ['jeetu','Jeetu','Back Office Online'],
  ['suresh','Suresh','Back Office Field'], ['rahul','Rahul','Loan Officer'],
  ['ashok','Ashok','Accounts'], ['narender','Narender','Installation Lead'], ['moin','Moin','Portal Entry']
];
async function main() {
  const apply = process.argv.includes('--apply');
  const connection = await db.getConnection();
  try {
    if (apply) await connection.beginTransaction();
    for (const [username,name,role] of users) {
      const [existing] = await connection.query('SELECT id FROM users WHERE username=?',[username]);
      if (existing.length) { console.log(username + ': exists; account and password unchanged');continue; }
      const [roles] = await connection.query('SELECT id FROM roles WHERE role_name=? LIMIT 1',[role]);
      if (!roles.length) throw new Error('Missing role: ' + role + '. Run server migrations first.');
      if (apply) {
        const hash = await bcrypt.hash(name + '@123',12);
        await connection.query(`INSERT INTO users (role_id,full_name,username,email,password,status,is_deleted) VALUES (?,?,?,?,?,'Active',0)`,[roles[0].id,name,username,username + '@users.invalid',hash]);
      }
      console.log(username + (apply ? ': created' : ': would create') + ' (' + role + ')');
    }
    if (apply) await connection.commit();
    console.log(apply ? 'Provisioning complete. Existing credentials were preserved.' : 'Preview only. Run with --apply to create missing accounts.');
  } catch(error) { if (apply) await connection.rollback();throw error; }
  finally { connection.release();await db.end(); }
}
main().catch(error => { console.error(error.message);process.exitCode=1; });
