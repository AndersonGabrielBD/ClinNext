# filepath: backend/app/services/auth_service.py
import logging
import secrets
import string
from datetime import datetime, timedelta
from database.supabase_client import get_supabase_client, get_auth_client
from app.services.email_service import EmailService
from app.utils.pii import mask_identifier

logger = logging.getLogger(__name__)

# Resposta única do pedido de reset — ver generate_reset_code_for_user.
RESET_REQUEST_RESPONSE = {
    'sucesso': True,
    'mensagem': 'Se houver uma conta com esses dados, enviaremos um código de recuperação para o e-mail cadastrado.',
}

# Mensagem única para qualquer falha na troca de senha por código (usuário
# inexistente, código errado, expirado ou tentativas esgotadas): mensagens
# distintas revelariam se a conta existe.
RESET_INVALID_MESSAGE = 'Código inválido ou expirado'


class AuthService:
    """Authentication service including password reset."""

    @staticmethod
    def generate_reset_code(length: int = 8) -> str:
        characters = string.ascii_uppercase + string.digits
        return ''.join(secrets.choice(characters) for _ in range(length))

    @staticmethod
    def generate_reset_code_for_user(email: str) -> dict:
        """
        Gera e persiste um código de reset para o e-mail ou CPF informado.

        A resposta é SEMPRE a mesma (RESET_REQUEST_RESPONSE), exista ou não o
        usuário, seja a busca por e-mail ou CPF, o e-mail tenha sido enviado ou
        não (Resend fora do ar / não configurado) e mesmo em erro interno.
        Qualquer variação permitiria enumerar contas ou, pior, descobrir o
        e-mail de alguém a partir do CPF. Falhas ficam só no log.
        """
        try:
            supabase = get_supabase_client()

            user_response = (
                supabase.table('usuarios')
                .select('id, email, cpf, nome_completo')
                .eq('email', email)
                .execute()
            )

            if not user_response.data:
                user_response = (
                    supabase.table('usuarios')
                    .select('id, email, cpf, nome_completo')
                    .eq('cpf', email)
                    .execute()
                )

            if not user_response.data:
                logger.info('[AUTH] Reset solicitado para identificador inexistente (%s)',
                            mask_identifier(email))
                return dict(RESET_REQUEST_RESPONSE)

            user = user_response.data[0]
            user_id = user['id']
            reset_code = AuthService.generate_reset_code()
            expires_at = datetime.utcnow() + timedelta(hours=24)

            update_res = (
                supabase.table('usuarios')
                .update({
                    'reset_code': reset_code,
                    'reset_code_expires': expires_at.isoformat(),
                    'reset_code_attempts': 0,
                    'ultimo_reset_code_gerado': datetime.utcnow().isoformat(),
                })
                .eq('id', user_id)
                .execute()
            )

            if not update_res.data:
                logger.error('[AUTH] Falha ao persistir código de reset para %s', user_id)
                return dict(RESET_REQUEST_RESPONSE)

            user_email = user.get('email')
            if not user_email:
                logger.warning('[AUTH] Usuário %s sem e-mail cadastrado — reset não enviado', user_id)
                return dict(RESET_REQUEST_RESPONSE)

            nome_usuario = user.get('nome_completo') or user_email.split('@')[0]
            email_result = EmailService.send_reset_password_email(
                email=user_email,
                reset_code=reset_code,
                nome_usuario=nome_usuario,
            )
            if not email_result.get('sucesso'):
                logger.warning('[AUTH] E-mail de reset não enviado para o usuário %s', user_id)

            return dict(RESET_REQUEST_RESPONSE)

        except Exception:
            logger.exception('[AUTH] Erro ao gerar código de reset')
            return dict(RESET_REQUEST_RESPONSE)

    @staticmethod
    def validate_and_reset_password(email: str, reset_code: str, nova_senha: str) -> dict:
        """Validates the reset code and updates the password."""
        if len(nova_senha) < 8:
            return {'sucesso': False, 'mensagem': 'Senha deve ter no mínimo 8 caracteres'}

        try:
            supabase = get_auth_client()

            user_response = (
                supabase.table('usuarios')
                .select('id, reset_code, reset_code_expires, reset_code_attempts')
                .eq('email', email)
                .execute()
            )

            if not user_response.data:
                user_response = (
                    supabase.table('usuarios')
                    .select('id, reset_code, reset_code_expires, reset_code_attempts')
                    .eq('cpf', email)
                    .execute()
                )

            if not user_response.data:
                return {'sucesso': False, 'mensagem': RESET_INVALID_MESSAGE}

            user_id = user_response.data[0]['id']

            validation_res = supabase.rpc('validate_reset_code', {
                'p_user_id': user_id,
                'p_reset_code': reset_code,
            }).execute()

            if not validation_res.data or not validation_res.data[0]['is_valid']:
                if validation_res.data:
                    logger.info('[AUTH] Código de reset rejeitado para %s: %s',
                                user_id, validation_res.data[0].get('message'))
                return {'sucesso': False, 'mensagem': RESET_INVALID_MESSAGE}

            supabase.auth.admin.update_user_by_id(user_id, {'password': nova_senha})
            supabase.rpc('consume_reset_code', {'p_user_id': user_id}).execute()

            return {'sucesso': True, 'mensagem': 'Senha alterada com sucesso. Você pode fazer login agora.'}

        except Exception:
            logger.exception('[AUTH] Erro ao resetar senha')
            return {'sucesso': False, 'mensagem': 'Erro ao alterar senha'}
