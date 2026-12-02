const path = require('path');
const fs = require('fs/promises');
const { randomUUID } = require('crypto');
const error = (status, message) => Object.assign(new Error(message), { status });
const tables = ['project_documents','project_payments','project_expenses','file_stage_logs','web_workflow_events'];
function localAttachment(url, root) {
  if (!url) return null;
  const prefix = ['/private-documents/', '/uploads/documents/'].find(p => url.startsWith(p));
  if (!prefix || path.posix.basename(url) !== url.slice(prefix.length)) throw error(409, 'Unsupported attachment path. Contact support before deleting this project.');
  return path.join(root, prefix === '/private-documents/' ? 'private_documents' : 'uploads/documents', path.posix.basename(url));
}
async function deleteProject(connection, user, id, payload, { root = path.resolve(__dirname, '..'), disk = fs } = {}) {
  if (!['Super Admin','Admin'].includes(user.role_name)) throw error(403, 'Only Admin can permanently delete projects.');
  const moved = [];
  let committed = false;
  await connection.beginTransaction();
  try {
    const [[file]] = await connection.query('SELECT * FROM project_files WHERE id=? FOR UPDATE', [id]);
    if (!file) throw error(404, 'Project file not found.');
    if (payload.confirm_file_number !== file.file_number) throw error(400, 'Enter the exact project file number to confirm permanent deletion.');
    if (Number(payload.version) !== Number(file.version)) throw error(409, 'Project changed. Refresh before deleting.');
    const [attachments] = await connection.query(`SELECT file_url AS url FROM project_documents WHERE file_id=? UNION SELECT receipt_url AS url FROM project_payments WHERE file_id=? UNION SELECT proof_attachment_url AS url FROM file_stage_logs WHERE file_id=?`, [id,id,id]);
    for (const url of new Set(attachments.map(a=>a.url).filter(Boolean))) {
      const target = localAttachment(url, root);
      const [[shared]] = await connection.query(`SELECT (SELECT COUNT(*) FROM project_documents WHERE file_id<>? AND file_url=?) + (SELECT COUNT(*) FROM project_payments WHERE file_id<>? AND receipt_url=?) + (SELECT COUNT(*) FROM file_stage_logs WHERE file_id<>? AND proof_attachment_url=?) AS count`, [id,url,id,url,id,url]);
      if (Number(shared.count)) continue;
      try {
        const real = await disk.realpath(target);
        if (real !== target) throw error(409, 'Unsafe attachment path. Deletion stopped.');
        const temporary = target + '.deleting-' + randomUUID();
        await disk.rename(target, temporary);
        moved.push([target,temporary]);
      } catch (err) { if (err.code !== 'ENOENT') throw err; }
    }
    await connection.query("DELETE FROM notifications WHERE reference_id=? AND type IN ('file_created','stage_advanced','parallel_stage_updated','file_hold','file_resumed','file_cancelled','payment_added','payment_verified','payment_cancelled','document_uploaded','rate_approval','expense_added')", [id]);
    for (const table of tables) await connection.query(`DELETE FROM ${table} WHERE file_id=?`, [id]);
    await connection.query('DELETE FROM project_files WHERE id=?', [id]);
    await connection.commit();
    committed = true;
    for (const [,temporary] of moved) await disk.unlink(temporary);
    return { success:true, message:'Project and its related records and documents permanently deleted.' };
  } catch (err) {
    if (!committed) {
      await connection.rollback();
      for (const [target,temporary] of moved.reverse()) await disk.rename(temporary,target);
    } else err.message = 'Project records deleted, but attachment cleanup needs support. Do not recreate the project yet.';
    throw err;
  }
}
module.exports = { deleteProject, localAttachment };
