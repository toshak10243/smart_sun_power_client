import api from '../api/axios';

export async function createProjectFileFromLead({ lead, filePayload, statusPayload, pendingFile }, client = api) {
  if (pendingFile) return { file_id: pendingFile.id, file_number: pendingFile.number };
  let existing;
  try { existing = (await client.get(`/files/web/lead/${lead.id}`)).data.file; }
  catch (error) { if (error.response?.status !== 404) throw error; }
  if (existing) throw new Error('A project file already exists for this lead. Open View Project File / Payments.');
  if (lead.status !== 'Won') await client.patch(`/leads/${lead.id}/status`, statusPayload);
  return (await client.post('/files/web/create', filePayload)).data;
}
