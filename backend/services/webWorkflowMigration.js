const { db } = require('../config/db');
async function runWebWorkflowMigration() {
  const [columns] = await db.query("SHOW COLUMNS FROM project_files LIKE 'workflow_version'");
  if (!columns.length) await db.query('ALTER TABLE project_files ADD COLUMN workflow_version INT NOT NULL DEFAULT 1');
  const [docColumns] = await db.query("SHOW COLUMNS FROM project_documents LIKE 'workflow_step'");
  if (!docColumns.length) await db.query('ALTER TABLE project_documents ADD COLUMN workflow_step VARCHAR(50) DEFAULT NULL');
  await db.query(`ALTER TABLE project_documents MODIFY COLUMN doc_type VARCHAR(100) NOT NULL`);
  // The legacy migrator adds these before creating their tables on a fresh database.
  for (const [table, column, definition] of [
    ['project_payments', 'is_verified', 'TINYINT(1) DEFAULT 0'],
    ['file_stage_logs', 'sla_hours_allowed', 'INT DEFAULT 24']
  ]) {
    const [found] = await db.query('SHOW COLUMNS FROM ' + table + ' LIKE ?', [column]);
    if (!found.length) await db.query('ALTER TABLE ' + table + ' ADD COLUMN ' + column + ' ' + definition);
  }
  await db.query(`CREATE TABLE IF NOT EXISTS project_expenses (
    id INT AUTO_INCREMENT PRIMARY KEY, file_id INT NOT NULL,
    expense_category VARCHAR(100) NOT NULL, amount DECIMAL(12,2) NOT NULL,
    description TEXT DEFAULT NULL, is_cleared TINYINT(1) DEFAULT 0,
    created_by INT DEFAULT NULL, cleared_by INT DEFAULT NULL, cleared_at DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX idx_expense_file (file_id),
    CONSTRAINT fk_web_expense_file FOREIGN KEY (file_id) REFERENCES project_files(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE IF NOT EXISTS web_workflow_events (
    id INT AUTO_INCREMENT PRIMARY KEY, file_id INT NOT NULL, step_key VARCHAR(50) NOT NULL,
    action VARCHAR(30) NOT NULL, payload JSON DEFAULT NULL, performed_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX idx_web_file (file_id),
    CONSTRAINT fk_web_event_file FOREIGN KEY (file_id) REFERENCES project_files(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
}
module.exports = { runWebWorkflowMigration };
