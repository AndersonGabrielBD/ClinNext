// filepath: frontend-next/src/lib/api.js
import { getApiUrl } from './config';
import { logger } from './logger';

/** Extrai texto legível de erros JSON (Flask { error }, PostgREST { message, code }). */
function apiErrorMessage(body) {
  if (body == null) return 'Erro na requisição';
  if (typeof body === 'string') return body;
  if (typeof body.message === 'string' && body.message.trim()) return body.message;
  if (typeof body.error === 'string' && body.error.trim()) {
    const t = body.error.trim();
    if (t.startsWith('{') || t.startsWith('[')) {
      try {
        const parsed = JSON.parse(t);
        if (parsed && typeof parsed.message === 'string') return parsed.message;
      } catch {
        /* ignore */
      }
    }
    return body.error;
  }
  return 'Erro na requisição';
}

// Evita que múltiplas requisições paralelas (ex.: dashboard disparando 5+ chamadas
// de uma vez) cada uma dispare sua própria limpeza de sessão + redirect ao receber 401.
let loggingOut = false;

function getToken() {
  return typeof window !== 'undefined' ? localStorage.getItem('token') : null;
}

/**
 * Trata respostas não-OK de forma única para JSON, blob e upload:
 * - 401 fora do login derruba a sessão (uma vez só) e redireciona;
 * - corpo JSON ou texto vira Error com mensagem legível e `status`.
 */
async function handleErrorResponse(response, endpoint, tokenAtRequest, fallbackMessage) {
  const isAuthEndpoint = endpoint.includes('/auth/login');
  const isLoginPage = typeof window !== 'undefined' && window.location.pathname === '/login';

  if (response.status === 401 && typeof window !== 'undefined' && !isAuthEndpoint && !isLoginPage && !loggingOut) {
    const currentToken = localStorage.getItem('token');
    if (currentToken === tokenAtRequest) {
      loggingOut = true;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  }

  let errorText = '';
  try {
    errorText = await response.text();
  } catch {
    /* corpo ilegível */
  }
  let body;
  try {
    body = JSON.parse(errorText);
  } catch {
    // Respostas não-JSON (HTML de proxy/gateway, texto puro): não expor HTML cru.
    const looksLikeHtml = /^\s*</.test(errorText);
    body = { error: !errorText || looksLikeHtml ? `${fallbackMessage} (HTTP ${response.status})` : errorText };
  }
  const err = new Error(apiErrorMessage(body));
  err.status = response.status;
  return err;
}

// Helper para fazer requisições
// Falha de rede (servidor fora do ar, CORS, sem internet) chega como TypeError
// "Failed to fetch": troca por uma mensagem legível, com status 0.
function networkError(error) {
  if (error instanceof TypeError && !error.status) {
    const err = new Error('Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.');
    err.status = 0;
    err.cause = error;
    return err;
  }
  return error;
}

async function request(endpoint, options = {}) {
  const tokenAtRequest = getToken();

  const config = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  };

  if (tokenAtRequest) {
    config.headers.Authorization = `Bearer ${tokenAtRequest}`;
  }

  try {
    const response = await fetch(`${getApiUrl()}${endpoint}`, config);

    if (!response.ok) {
      throw await handleErrorResponse(response, endpoint, tokenAtRequest, 'Erro na requisição');
    }

    const text = await response.text();
    if (!text || !text.trim()) {
      return null;
    }
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }

  } catch (error) {
    logger.error('[API]', endpoint, error.message);
    throw networkError(error);
  }
}

// Helper para download de arquivos (blob) — mesmo tratamento de erro de request()
export async function downloadFile(endpoint, options = {}) {
  const tokenAtRequest = getToken();

  const config = {
    ...options,
    headers: { ...options.headers },
  };

  if (tokenAtRequest) {
    config.headers.Authorization = `Bearer ${tokenAtRequest}`;
  }

  try {
    const response = await fetch(`${getApiUrl()}${endpoint}`, config);

    if (!response.ok) {
      throw await handleErrorResponse(response, endpoint, tokenAtRequest, 'Erro ao baixar arquivo');
    }

    const blob = await response.blob();
    return { data: blob };
  } catch (error) {
    logger.error('[API download]', endpoint, error.message);
    throw networkError(error);
  }
}

// Upload multipart (FormData) — sem Content-Type para o browser definir o boundary
export async function uploadForm(endpoint, formData, options = {}) {
  const tokenAtRequest = getToken();

  const config = {
    method: 'POST',
    ...options,
    headers: { ...options.headers },
    body: formData,
  };

  if (tokenAtRequest) {
    config.headers.Authorization = `Bearer ${tokenAtRequest}`;
  }

  try {
    const response = await fetch(`${getApiUrl()}${endpoint}`, config);

    if (!response.ok) {
      throw await handleErrorResponse(response, endpoint, tokenAtRequest, 'Erro ao fazer upload');
    }

    const text = await response.text();
    if (!text || !text.trim()) return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } catch (error) {
    logger.error('[API upload]', endpoint, error.message);
    throw networkError(error);
  }
}

// Helper para construir query string
function buildQueryString(params) {
  if (!params || Object.keys(params).length === 0) return '';
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== null && value !== undefined) {
      query.append(key, value);
    }
  });
  return `?${query.toString()}`;
}

// Helper object para facilitar uso em services
export const api = {
  get: (endpoint, options = {}) => {
    const { params, ...restOptions } = options;
    const queryString = params ? buildQueryString(params) : '';
    return request(`${endpoint}${queryString}`, { ...restOptions, method: 'GET' });
  },
  post: (endpoint, data, options = {}) => {
    return request(endpoint, {
      ...options,
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  put: (endpoint, data, options = {}) => {
    return request(endpoint, {
      ...options,
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  delete: (endpoint, options = {}) => {
    return request(endpoint, { ...options, method: 'DELETE' });
  },
  // Download de arquivos (retorna blob)
  download: (endpoint, options = {}) => {
    const { params, ...restOptions } = options;
    const queryString = params ? buildQueryString(params) : '';
    return downloadFile(`${endpoint}${queryString}`, { ...restOptions, method: 'GET' });
  },
  // Auth methods
  login: (email, password) => {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
};

// ============================================================================
// AUTH
// ============================================================================

export const login = (email, password) => {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
};

export const getCurrentUser = () => {
  return request('/auth/me');
};

// ============================================================================
// PACIENTES
// ============================================================================

export const getPacientes = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/pacientes?${params}`);
};

export const getPacienteById = (id) => {
  return request(`/pacientes/${id}`);
};

export const createPaciente = (data) => {
  return request('/pacientes', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updatePaciente = (id, data) => {
  return request(`/pacientes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deletePaciente = (id) => {
  return request(`/pacientes/${id}`, {
    method: 'DELETE',
  });
};

// Relacionamento Paciente-Profissional
export const getPacienteProfissionais = (pacienteId) => {
  return request(`/pacientes/${pacienteId}/profissionais`);
};

export const addProfissionalToPaciente = (pacienteId, profissionalIds) => {
  return request(`/pacientes/${pacienteId}/profissionais`, {
    method: 'POST',
    body: JSON.stringify({ profissional_ids: profissionalIds }),
  });
};

export const removeProfissionalFromPaciente = (pacienteId, profissionalId) => {
  return request(`/pacientes/${pacienteId}/profissionais/${profissionalId}`, {
    method: 'DELETE',
  });
};

export const syncPacienteProfissionais = (pacienteId, profissionalIds) => {
  return request(`/pacientes/${pacienteId}/profissionais/sync`, {
    method: 'PUT',
    body: JSON.stringify({ profissional_ids: profissionalIds }),
  });
};

// ============================================================================
// AGENDAMENTOS
// ============================================================================

export const getAgendamentos = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/agendamentos?${params}`);
};

export const getAgendamentoById = (id) => {
  return request(`/agendamentos/${id}`);
};

export const createAgendamento = (data) => {
  return request('/agendamentos', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateAgendamento = (id, data) => {
  return request(`/agendamentos/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deleteAgendamento = (id) => {
  return request(`/agendamentos/${id}`, {
    method: 'DELETE',
  });
};

export const cancelarRecorrencia = (data) => {
  return request(`/agendamentos/cancelar-recorrencia`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

// ============================================================================
// PRONTUÁRIOS
// ============================================================================

export const getProntuarios = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/prontuarios?${params}`);
};

export const getProntuarioById = (id) => {
  return request(`/prontuarios/${id}`);
};

export const createProntuario = (data) => {
  // Não logar `data`: é conteúdo clínico do paciente e o console fica acessível
  // em produção.
  return request('/prontuarios', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateProntuario = (id, data) => {
  return request(`/prontuarios/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deleteProntuario = (id) => {
  return request(`/prontuarios/${id}`, {
    method: 'DELETE',
  });
};

export const getEvolucoes = (prontuarioId) => {
  return request(`/prontuarios/${prontuarioId}/evolucoes`, { method: 'GET' });
};

/** Última evolução do usuário logado neste prontuário (pode ser null). */
export const getUltimaEvolucao = (prontuarioId) => {
  return request(`/prontuarios/${prontuarioId}/evolucoes/ultima`, { method: 'GET' });
};

export const createEvolucao = (prontuarioId, data) => {
  return request(`/prontuarios/${prontuarioId}/evolucoes`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateEvolucao = (prontuarioId, evolucaoId, data) => {
  return request(`/prontuarios/${prontuarioId}/evolucoes/${evolucaoId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const finalizarEvolucao = (prontuarioId, evolucaoId) => {
  return request(`/prontuarios/${prontuarioId}/evolucoes/${evolucaoId}/finalizar`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
};

export const deleteEvolucao = (prontuarioId, evolucaoId) => {
  return request(`/prontuarios/${prontuarioId}/evolucoes/${evolucaoId}`, {
    method: 'DELETE',
  });
};

// ============================================================================
// USUÁRIOS / PROFISSIONAIS
// ============================================================================

export const getUsuarios = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/usuarios?${params}`);
};

export const getUsuarioById = (id) => {
  return request(`/usuarios/${id}`);
};

export const createUsuario = (data) => {
  return request('/usuarios', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateUsuario = (id, data) => {
  return request(`/usuarios/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deleteUsuario = (id) => {
  return request(`/usuarios/${id}`, {
    method: 'DELETE',
  });
};

export const getProfissionais = (filters = {}) => {
  const params = new URLSearchParams({ ...filters, role: 'fono,medico,profissional' });
  return request(`/usuarios?${params}`);
};

// ============================================================================
// SALAS
// ============================================================================

export const getSalas = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/salas?${params}`);
};

export const getSalaById = (id) => {
  return request(`/salas/${id}`);
};

export const createSala = (data) => {
  return request('/salas', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateSala = (id, data) => {
  return request(`/salas/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deleteSala = (id) => {
  return request(`/salas/${id}`, {
    method: 'DELETE',
  });
};

// ============================================================================
// TIPOS DE ATENDIMENTO
// ============================================================================

export const getTiposAtendimento = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/tipos-atendimento?${params}`);
};

export const createTipoAtendimento = (data) => {
  return request('/tipos-atendimento', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateTipoAtendimento = (id, data) => {
  return request(`/tipos-atendimento/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deleteTipoAtendimento = (id) => {
  return request(`/tipos-atendimento/${id}`, {
    method: 'DELETE',
  });
};

// ============================================================================
// DASHBOARD
// ============================================================================

export const getDashboardStats = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/dashboard/stats${query ? `?${query}` : ''}`);
};

export const getRecentActivity = () => {
  return request('/dashboard/recent');
};

// Bundle de resumo financeiro + pendências + resumo de pacotes (1 request em vez de 3)
export const getDashboardFinanceiroResumo = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/dashboard/financeiro-resumo${query ? `?${query}` : ''}`);
};

// Aliases para compatibilidade
export const getEstatisticas = getDashboardStats;
export const getProximosAgendamentos = (limite = 10) => getRecentActivity();

// ============================================================================
// FINANCEIRO
// ============================================================================

// Returns { data: [], pagination: { page, per_page, total, pages } }
export const getLancamentos = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/financeiro/lancamentos${query ? `?${query}` : ''}`);
};

export const getLancamentoById = (id) => {
  return request(`/financeiro/lancamentos/${id}`);
};

export const createLancamento = (data) => {
  return request('/financeiro/lancamentos', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateLancamento = (id, data) => {
  return request(`/financeiro/lancamentos/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deleteLancamento = (id) => {
  return request(`/financeiro/lancamentos/${id}`, {
    method: 'DELETE',
  });
};

export const getResumoFinanceiro = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/financeiro/relatorio/resumo${query ? `?${query}` : ''}`);
};

export const getPendencias = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/financeiro/pendencias${query ? `?${query}` : ''}`);
};

// ============================================================================
// PROFISSIONAIS
// ============================================================================

export const getMyPacientes = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/profissionais/me/pacientes?${params}`);
};

export const getProfissionalPacientes = (profissionalId, filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/profissionais/${profissionalId}/pacientes?${params}`);
};

export const getMyProntuarios = (filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/profissionais/me/prontuarios?${params}`);
};

export const getProfissionalProntuarios = (profissionalId, filters = {}) => {
  const params = new URLSearchParams(filters);
  return request(`/profissionais/${profissionalId}/prontuarios?${params}`);
};

export const getMyEstatisticas = () => {
  return request('/profissionais/me/estatisticas');
};

export const getModelosEvolucao = () => request('/modelos-evolucao');

export const createModeloEvolucao = (data) =>
  request('/modelos-evolucao', { method: 'POST', body: JSON.stringify(data) });

export const updateModeloEvolucao = (id, data) =>
  request(`/modelos-evolucao/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteModeloEvolucao = (id) =>
  request(`/modelos-evolucao/${id}`, { method: 'DELETE' });

// Export default para compatibilidade
export default {
  login,
  getCurrentUser,
  getPacientes,
  getPacienteById,
  createPaciente,
  updatePaciente,
  deletePaciente,
  getPacienteProfissionais,
  addProfissionalToPaciente,
  removeProfissionalFromPaciente,
  syncPacienteProfissionais,
  getAgendamentos,
  getAgendamentoById,
  createAgendamento,
  updateAgendamento,
  deleteAgendamento,
  getProntuarios,
  getProntuarioById,
  createProntuario,
  updateProntuario,
  deleteProntuario,
  getEvolucoes,
  getUltimaEvolucao,
  createEvolucao,
  updateEvolucao,
  finalizarEvolucao,
  deleteEvolucao,
  getUsuarios,
  getUsuarioById,
  createUsuario,
  updateUsuario,
  deleteUsuario,
  getProfissionais,
  getSalas,
  getSalaById,
  createSala,
  updateSala,
  deleteSala,
  getTiposAtendimento,
  createTipoAtendimento,
  updateTipoAtendimento,
  deleteTipoAtendimento,
  getDashboardStats,
  getRecentActivity,
  getDashboardFinanceiroResumo,
  getEstatisticas,
  getProximosAgendamentos,
  getLancamentos,
  getLancamentoById,
  createLancamento,
  updateLancamento,
  deleteLancamento,
  getResumoFinanceiro,
  getPendencias,
  getMyPacientes,
  getProfissionalPacientes,
  getMyProntuarios,
  getProfissionalProntuarios,
  getMyEstatisticas,
  getModelosEvolucao,
  createModeloEvolucao,
  updateModeloEvolucao,
  deleteModeloEvolucao,
};

