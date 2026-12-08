// filepath: frontend-next/src/services/relatorioService.js
import { api, downloadFile, uploadForm } from '../lib/api';

export const relatorioService = {
  /**
   * Lista relatórios com filtros opcionais
   */
  async getAll(filters = {}) {
    return await api.get('/relatorios', { params: filters });
  },
  
  /**
   * Busca relatório por ID
   */
  async getById(id) {
    return await api.get(`/relatorios/${id}`);
  },
  
  /**
   * Upload de relatório com arquivo (FormData)
   */
  async upload(formData) {
    return await uploadForm('/relatorios', formData);
  },

  /**
   * Download do arquivo do relatório (Blob)
   */
  async download(id) {
    const { data } = await downloadFile(`/relatorios/${id}/download`, { method: 'GET' });
    return data;
  },

  /**
   * Atualiza relatório existente (apenas título e observações)
   */
  async update(id, data) {
    return await api.put(`/relatorios/${id}`, data);
  },
  
  /**
   * Deleta relatório e arquivo
   */
  async delete(id) {
    return await api.delete(`/relatorios/${id}`);
  }
};
