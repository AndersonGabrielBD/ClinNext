// Auth utilities — leitura do usuário/permissões a partir do localStorage.
//
// ATENÇÃO: o token NÃO é gerenciado aqui. Quem grava/lê/limpa o token é o
// AuthContext (chave 'token') junto com lib/api.js. Este arquivo já teve um
// getToken/setToken/removeToken/logout usando a chave 'auth_token', que nunca
// batia com a real — um logout() por aqui limpava a chave errada e deixava a
// sessão de pé. Foram removidos; não reintroduza um segundo dono do token.

// ============================================================================
// USER MANAGEMENT
// ============================================================================

export function getUser() {
  if (typeof window === 'undefined') return null;
  
  try {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

export function setUser(user) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('user', JSON.stringify(user));
}

export function removeUser() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('user');
}

// ============================================================================
// CLINICA ID
// ============================================================================

export function getClinicaId() {
  const user = getUser();
  return user?.clinica_id || null;
}

// ============================================================================
// PERMISSIONS
// ============================================================================

export function getUserRole() {
  const user = getUser();
  return user?.role || null;
}

export function hasPermission(requiredRole) {
  const role = getUserRole();
  if (!role) return false;
  
  // Hierarquia de permissões: admin > fono/medico/profissional > recepcao
  const roleHierarchy = {
    'admin': 4,
    'fono': 3,
    'medico': 3,
    'profissional': 3,
    'recepcao': 1,
  };
  
  const userLevel = roleHierarchy[role] || 0;
  const requiredLevel = roleHierarchy[requiredRole] || 0;
  
  return userLevel >= requiredLevel;
}

export function isAdmin() {
  return getUserRole() === 'admin';
}

export function isFono() {
  return getUserRole() === 'fono';
}

export function isMedico() {
  return getUserRole() === 'medico';
}

export function isProfissional() {
  const role = getUserRole();
  return role === 'fono' || role === 'medico' || role === 'profissional';
}

export function isRecepcao() {
  return getUserRole() === 'recepcao';
}
