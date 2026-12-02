import api from '../api/axios';
const root = '/files/web';
export const getWebQueue = async () => (await api.get(`${root}/queue`)).data;
export const getWebFile = async (id, branch) => (await api.get(`${root}/${id}/detail`, { params: branch ? { branch } : undefined })).data;
export const getWebLeadFile = async id => (await api.get(`${root}/lead/${id}`)).data;
export const actOnWebFile = async (id, payload) => (await api.post(`${root}/${id}/action`, payload)).data;
export const addWebPayment = async (id, payload) => (await api.post(`${root}/${id}/payments`, payload)).data;
export const verifyWebPayment = async id => (await api.patch(`${root}/payments/${id}/verify`)).data;
export const cancelWebPayment = async (id, reason) => (await api.patch(`${root}/payments/${id}/cancel`, { reason })).data;
export const getWebDocuments = async () => (await api.get(`${root}/documents`)).data;
export const uploadWebDocument = async (id, file, step, type = 'Other') => {
  if (file.size > 10 * 1024 * 1024) throw new Error('Maximum upload size is 10 MB.');
  const form = new FormData();
  form.append('file', file);
  form.append('doc_type', type);
  if (step) form.append('workflow_step', step);
  return (await api.post(`${root}/${id}/documents`, form, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })).data;
};
export const viewWebDocument = async id => {
  const response = await api.get(`${root}/documents/${id}/view`, {
    responseType: 'blob'
  });
  return {
    url: URL.createObjectURL(response.data),
    type: response.data.type
  };
};
export const addWebExpense = async (id, payload) => (await api.post(`/files/${id}/expense`, payload)).data;
export const clearWebExpense = async id => (await api.patch(`/files/expense/${id}/toggle-clear`)).data;

export const deleteWebProject = async (id, payload) => (await api.delete(`${root}/${id}`, {data:payload})).data;
