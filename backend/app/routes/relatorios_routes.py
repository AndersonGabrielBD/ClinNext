# filepath: backend/app/routes/relatorios_routes.py
import logging
from flask import Blueprint, request, jsonify, send_file
from werkzeug.utils import secure_filename
from app.utils.jwt_utils import require_auth, require_roles, get_current_user
from app.services.relatorio_service import RelatorioService
from app.utils.audit import log_access
from app.utils.tenant_query import TenantResourceNotFound, ids_belong_to_tenant
from io import BytesIO

logger = logging.getLogger(__name__)

relatorios_bp = Blueprint('relatorios', __name__, url_prefix='/relatorios')

# Tipos de arquivo permitidos
ALLOWED_EXTENSIONS = {'pdf', 'doc', 'docx'}
ALLOWED_MIMETYPES = {
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}

MAX_UPLOAD_BYTES = 16 * 1024 * 1024  # alinhado com Config.MAX_FILE_SIZE

# Assinaturas (magic bytes) das extensões aceitas. A extensão do nome do
# arquivo e o Content-Type são informados pelo cliente e podem ser forjados;
# só o conteúdo real diz o que o arquivo é.
_MAGIC_POR_EXTENSAO = {
    'pdf': (b'%PDF-',),
    # .doc = OLE2 Compound File; .docx = ZIP (OOXML)
    'doc': (b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1',),
    'docx': (b'PK\x03\x04', b'PK\x05\x06', b'PK\x07\x08'),
}

_MIMETYPE_POR_EXTENSAO = {
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}


def _extensao(filename: str) -> str:
    return filename.rsplit('.', 1)[1].lower() if '.' in filename else ''


def allowed_file(filename):
    """Verifica se a extensão declarada é permitida (primeira barreira, fraca)."""
    return '.' in filename and _extensao(filename) in ALLOWED_EXTENSIONS


def conteudo_confere_extensao(file_content: bytes, filename: str) -> bool:
    """
    Confirma que os bytes iniciais batem com a extensão declarada.

    Impede que um executável/script seja enviado como "laudo.pdf" e depois
    servido de volta no download com Content-Type de PDF.
    """
    assinaturas = _MAGIC_POR_EXTENSAO.get(_extensao(filename))
    if not assinaturas:
        return False
    return any(file_content.startswith(sig) for sig in assinaturas)


@relatorios_bp.route('', methods=['GET'])
@require_auth
@require_roles(['admin', 'profissional', 'fono', 'medico'])
def listar_relatorios():
    """
    Lista relatórios.
    Admin: vê todos. Profissional/fono/medico: apenas os próprios.
    """
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        user_role = user.get('role')
        user_id = user['id']
        
        # Filtros da query string
        filters = {}
        if request.args.get('paciente_id'):
            filters['paciente_id'] = request.args.get('paciente_id')
        if request.args.get('profissional_id'):
            filters['profissional_id'] = request.args.get('profissional_id')
        if request.args.get('lixeira') == '1' and str(user_role).lower() == 'admin':
            filters['lixeira'] = True

        service = RelatorioService()
        relatorios = service.listar_relatorios(
            clinica_id, filters, user_role, user_id
        )
        
        return jsonify(relatorios), 200
        
    except Exception as e:
        logger.exception(f"❌ Erro ao listar relatórios: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@relatorios_bp.route('/<relatorio_id>', methods=['GET'])
@require_auth
@require_roles(['admin', 'profissional', 'fono', 'medico'])
@log_access('relatorio', 'view', id_param='relatorio_id')
def buscar_relatorio(relatorio_id):
    """Busca um relatório específico"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        user_role = user.get('role')
        user_id = user['id']
        
        service = RelatorioService()
        relatorio = service.buscar_relatorio(relatorio_id, clinica_id)
        
        if user_role in ('profissional', 'fono', 'medico'):
            if relatorio.get('profissional_id') != user_id:
                return jsonify({'error': 'Sem permissão para acessar este relatório'}), 403
        
        return jsonify(relatorio), 200

    except TenantResourceNotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        logger.exception(f"❌ Erro ao buscar relatório: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@relatorios_bp.route('', methods=['POST'])
@require_auth
@require_roles(['admin', 'profissional', 'fono', 'medico'])
def criar_relatorio():
    """
    Cria novo relatório com upload de arquivo.
    Profissional/fono/medico criam apenas para si mesmos.
    Admin pode criar para qualquer profissional.
    """
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        user_id = user['id']
        user_role = user.get('role')
        
        # Verificar se arquivo foi enviado
        if 'arquivo' not in request.files:
            return jsonify({'error': 'Nenhum arquivo enviado'}), 400
        
        file = request.files['arquivo']
        
        if file.filename == '':
            return jsonify({'error': 'Nenhum arquivo selecionado'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'Tipo de arquivo não permitido. Use PDF, DOC ou DOCX'}), 400
        
        # Obter dados do formulário
        paciente_id = request.form.get('paciente_id')
        profissional_id = request.form.get('profissional_id', user_id)
        titulo = request.form.get('titulo')
        observacoes = request.form.get('observacoes')
        
        # Validações
        if not paciente_id:
            return jsonify({'error': 'paciente_id é obrigatório'}), 400
        
        if not titulo:
            return jsonify({'error': 'titulo é obrigatório'}), 400
        
        # Profissionais/fono/medico só podem criar relatórios para si mesmos
        if user_role in ('profissional', 'fono', 'medico') and profissional_id != user_id:
            return jsonify({'error': 'Você só pode criar relatórios para si mesmo'}), 403
        
        # Ler conteúdo do arquivo
        filename = secure_filename(file.filename)
        file_content = file.read()

        if len(file_content) > MAX_UPLOAD_BYTES:
            return jsonify({
                'error': f'Arquivo excede o limite de {MAX_UPLOAD_BYTES // (1024 * 1024)}MB'
            }), 413

        if not file_content:
            return jsonify({'error': 'Arquivo vazio'}), 400

        if not conteudo_confere_extensao(file_content, filename):
            return jsonify({
                'error': 'O conteúdo do arquivo não corresponde à extensão informada.'
            }), 400

        # Deriva o mimetype da extensão já validada contra os magic bytes, em vez
        # de confiar no Content-Type enviado pelo cliente (que volta no download).
        tipo_arquivo = _MIMETYPE_POR_EXTENSAO[_extensao(filename)]

        # Paciente e profissional precisam ser da clínica do usuário (o backend
        # usa service_role, sem RLS). Checado antes do upload para não deixar
        # arquivo órfão no Storage.
        service = RelatorioService()
        if not ids_belong_to_tenant(service.supabase, 'pacientes', paciente_id, clinica_id):
            return jsonify({'error': 'Paciente não encontrado'}), 404
        if not ids_belong_to_tenant(service.supabase, 'usuarios', profissional_id, clinica_id):
            return jsonify({'error': 'Profissional não encontrado'}), 404

        # Criar relatório
        relatorio = service.criar_relatorio(
            clinica_id=clinica_id,
            paciente_id=paciente_id,
            profissional_id=profissional_id,
            titulo=titulo,
            file_content=file_content,
            file_name=filename,
            tipo_arquivo=tipo_arquivo,
            criado_por=user_id,
            observacoes=observacoes
        )
        
        return jsonify(relatorio), 201
        
    except Exception as e:
        logger.exception(f"❌ Erro ao criar relatório: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@relatorios_bp.route('/<relatorio_id>/download', methods=['GET'])
@require_auth
@require_roles(['admin', 'profissional', 'fono', 'medico'])
@log_access('relatorio', 'download', id_param='relatorio_id')
def download_relatorio(relatorio_id):
    """Faz download do arquivo do relatório"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        user_role = user.get('role')
        user_id = user['id']
        
        service = RelatorioService()
        
        relatorio = service.buscar_relatorio(relatorio_id, clinica_id)
        
        if user_role in ('profissional', 'fono', 'medico'):
            if relatorio.get('profissional_id') != user_id:
                return jsonify({'error': 'Sem permissão para baixar este relatório'}), 403
        
        file_data = service.download_arquivo(relatorio_id, clinica_id)
        
        # Preparar para envio
        file_buffer = BytesIO(file_data)
        file_buffer.seek(0)
        
        return send_file(
            file_buffer,
            mimetype=relatorio['tipo_arquivo'],
            as_attachment=True,
            download_name=relatorio['nome_arquivo_original']
        )

    except TenantResourceNotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        logger.exception(f"❌ Erro ao fazer download: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@relatorios_bp.route('/<relatorio_id>', methods=['PUT'])
@require_auth
@require_roles(['admin', 'profissional', 'fono', 'medico'])
def atualizar_relatorio(relatorio_id):
    """Atualiza informações do relatório (não o arquivo)"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        user_id = user['id']
        user_role = user.get('role')
        
        dados = request.get_json()
        
        if user_role in ('profissional', 'fono', 'medico'):
            relatorio = RelatorioService().buscar_relatorio(relatorio_id, clinica_id)
            if relatorio['profissional_id'] != user_id:
                return jsonify({'error': 'Você só pode editar seus próprios relatórios'}), 403
        
        service = RelatorioService()
        relatorio_atualizado = service.atualizar_relatorio(
            relatorio_id, clinica_id, dados
        )
        
        return jsonify(relatorio_atualizado), 200

    except TenantResourceNotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        logger.exception(f"❌ Erro ao atualizar relatório: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@relatorios_bp.route('/<relatorio_id>', methods=['DELETE'])
@require_auth
@require_roles(['admin', 'profissional', 'fono', 'medico'])
def excluir_relatorio(relatorio_id):
    """Exclui relatório e arquivo"""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']
        user_id = user['id']
        user_role = user.get('role')
        
        if user_role in ('profissional', 'fono', 'medico'):
            service = RelatorioService()
            relatorio = service.buscar_relatorio(relatorio_id, clinica_id)
            if relatorio['profissional_id'] != user_id:
                return jsonify({'error': 'Você só pode excluir seus próprios relatórios'}), 403
        
        service = RelatorioService()
        service.excluir_relatorio(relatorio_id, clinica_id)
        
        return jsonify({'message': 'Relatório excluído com sucesso'}), 200

    except TenantResourceNotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        logger.exception(f"❌ Erro ao excluir relatório: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500


@relatorios_bp.route('/<relatorio_id>/restaurar', methods=['POST'])
@require_auth
@require_roles(['admin'])
def restaurar_relatorio(relatorio_id):
    """Restaura relatório soft-deleted (até expirar o prazo do job de limpeza)."""
    try:
        user = get_current_user()
        clinica_id = user['clinica_id']

        service = RelatorioService()
        relatorio = service.restaurar_relatorio(relatorio_id, clinica_id)
        return jsonify(relatorio), 200

    except TenantResourceNotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        logger.exception(f"❌ Erro ao restaurar relatório: {str(e)}")
        return jsonify({'error': 'Erro interno ao processar a solicitação'}), 500
