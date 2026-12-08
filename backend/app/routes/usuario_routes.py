# filepath: backend/app/routes/usuario_routes.py
from flask import Blueprint, request, jsonify
from app.utils.jwt_utils import require_auth, require_roles, get_current_user
from app.repositories.base_repository import BaseRepository
from database.supabase_client import get_supabase_client
import logging

logger = logging.getLogger(__name__)

usuario_bp = Blueprint('usuarios', __name__)

# Whitelists de escrita (evita atribuição em massa). Ficam DE FORA de propósito:
#   id, clinica_id         — definidos pelo servidor / vínculo com o Auth
#   reset_code*            — só o fluxo de reset de senha escreve
#   deletado_em, data_*    — controlados pelo backend/banco
#   password/senha         — senha vive no Supabase Auth, não nesta tabela
#   role (no update)       — troca de papel não é feita por esta rota
#   email (no update)      — o e-mail de login é o do Auth; mudar só aqui
#                            desalinharia os dois e desviaria o reset de senha
USUARIO_CREATE_FIELDS = (
    'nome_completo',
    'email',
    'role',
    'cpf',
    'telefone',
    'especialidade',
    'numero_registro',
    'foto_perfil_url',
)

USUARIO_UPDATE_FIELDS = (
    'nome_completo',
    'cpf',
    'telefone',
    'especialidade',
    'numero_registro',
    'foto_perfil_url',
    'ativo',  # rota já é restrita a admin
)

VALID_ROLES = ('admin', 'recepcao', 'fono', 'medico', 'profissional')

# Nunca devolver ao cliente (o código de reset permitiria assumir a conta).
_USUARIO_HIDDEN_FIELDS = (
    'password',
    'senha',
    'reset_code',
    'reset_code_expires',
    'reset_code_attempts',
    'ultimo_reset_code_gerado',
)


def _sanitize_usuario(usuario):
    if isinstance(usuario, dict):
        for campo in _USUARIO_HIDDEN_FIELDS:
            usuario.pop(campo, None)
    return usuario

@usuario_bp.route('', methods=['GET'])
@require_auth
@require_roles(['admin', 'recepcao'])
def get_usuarios():
    """Lista usuários da clínica"""
    import logging
    logger = logging.getLogger(__name__)
    
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        
        logger.info(f"👥 [USUARIOS] Listando usuários para clinica_id={clinica_id}")
        
        # Query params
        ativo = request.args.get('ativo')
        role = request.args.get('role')
        
        logger.info(f"👥 [USUARIOS] Filtros - ativo={ativo}, role={role}")
        
        filters = {}
        if ativo is not None:
            filters['ativo'] = ativo.lower() == 'true'

        if role:
            roles = [r.strip() for r in role.split(',') if r.strip()]
            logger.info(f"👥 [USUARIOS] Filtrando no banco por roles: {roles}")
            if not roles:
                usuarios = []
            else:
                client = get_supabase_client()
                q = client.table('usuarios').select('*').eq('clinica_id', clinica_id)
                if ativo is not None:
                    q = q.eq('ativo', ativo.lower() == 'true')
                q = q.in_('role', roles).order('nome_completo')
                usuarios = q.execute().data or []
            logger.info(f"👥 [USUARIOS] {len(usuarios)} usuários (role no PostgREST)")
        else:
            repo = BaseRepository('usuarios', clinica_id)
            usuarios = repo.get_all(filters=filters, order_by='nome_completo')
            logger.info(f"👥 [USUARIOS] {len(usuarios)} usuários (RPC/listagem geral)")
        
        # Remover senhas/código de reset dos resultados
        for u in usuarios:
            _sanitize_usuario(u)
        
        logger.info(f"✅ [USUARIOS] Retornando {len(usuarios)} usuários")
        return jsonify(usuarios), 200
        
    except Exception as e:
        logger.exception(f"❌ [USUARIOS] Erro: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@usuario_bp.route('/<usuario_id>', methods=['GET'])
@require_auth
@require_roles(['admin', 'recepcao'])
def get_usuario(usuario_id):
    """Busca usuário por ID"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        
        repo = BaseRepository('usuarios', clinica_id)
        usuario = repo.get_by_id(usuario_id)
        
        if not usuario:
            return jsonify({'error': 'Usuário não encontrado'}), 404
        
        _sanitize_usuario(usuario)
        
        return jsonify(usuario), 200
        
    except Exception as e:
        logger.exception('[USUARIO] Erro inesperado em get_usuario')
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@usuario_bp.route('', methods=['POST'])
@require_auth
@require_roles(['admin'])
def create_usuario():
    """Cria novo usuário"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({'error': 'JSON inválido'}), 400
        
        # Validações básicas
        required_fields = ['nome_completo', 'email', 'role']
        for field in required_fields:
            if not data.get(field):
                return jsonify({'error': f'Campo {field} é obrigatório'}), 400
        
        if data.get('role') not in VALID_ROLES:
            return jsonify({'error': 'Perfil (role) inválido'}), 400
        
        payload = {k: data[k] for k in USUARIO_CREATE_FIELDS if k in data}
        
        repo = BaseRepository('usuarios', clinica_id)
        novo_usuario = repo.create(payload)
        
        _sanitize_usuario(novo_usuario)
        
        return jsonify(novo_usuario), 201
        
    except Exception as e:
        logger.exception('[USUARIO] Erro inesperado em create_usuario')
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@usuario_bp.route('/<usuario_id>', methods=['PUT'])
@require_auth
@require_roles(['admin'])
def update_usuario(usuario_id):
    """Atualiza usuário existente"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({'error': 'JSON inválido'}), 400
        
        # Só campos da whitelist (role, clinica_id, id, reset_code... nunca)
        payload = {k: data[k] for k in USUARIO_UPDATE_FIELDS if k in data}
        if not payload:
            return jsonify({'error': 'Nenhum campo permitido para atualização'}), 400
        
        repo = BaseRepository('usuarios', clinica_id)
        
        # Verificar se usuário existe
        usuario = repo.get_by_id(usuario_id)
        if not usuario:
            return jsonify({'error': 'Usuário não encontrado'}), 404
        
        usuario_atualizado = repo.update(usuario_id, payload)
        
        _sanitize_usuario(usuario_atualizado)
        
        return jsonify(usuario_atualizado), 200
        
    except Exception as e:
        logger.exception('[USUARIO] Erro inesperado em update_usuario')
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@usuario_bp.route('/<usuario_id>', methods=['DELETE'])
@require_auth
@require_roles(['admin'])
def delete_usuario(usuario_id):
    """Deleta usuário (soft delete)"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        
        repo = BaseRepository('usuarios', clinica_id)
        
        # Verificar se usuário existe
        usuario = repo.get_by_id(usuario_id)
        if not usuario:
            return jsonify({'error': 'Usuário não encontrado'}), 404
        
        # Soft delete - apenas marca como inativo
        repo.update(usuario_id, {'ativo': False})
        
        return jsonify({'message': 'Usuário desativado com sucesso'}), 200
        
    except Exception as e:
        logger.exception('[USUARIO] Erro inesperado em delete_usuario')
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500
