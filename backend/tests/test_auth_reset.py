"""
Testes do reset de senha: a resposta do pedido de código deve ser SEMPRE
idêntica (status + corpo), exista ou não o usuário, busca por e-mail ou CPF,
com ou sem e-mail configurado — e nunca pode conter o e-mail da conta.
"""
from unittest.mock import patch

import pytest

from tests.conftest import FakeResponse

USUARIO = {
    'id': 'user-1',
    'email': 'segredo.da.conta@clinica.com',
    'cpf': '12345678901',
    'nome_completo': 'Fulana de Tal',
}


class _UsuariosQuery:
    """Simula supabase.table('usuarios') filtrando por email/cpf."""

    def __init__(self, rows, update_ok=True, raise_on_execute=False):
        self._rows = rows
        self._filters = {}
        self._is_update = False
        self._update_ok = update_ok
        self._raise = raise_on_execute

    def select(self, *a, **kw):
        return self

    def update(self, data):
        self._is_update = True
        return self

    def eq(self, col, val):
        self._filters[col] = val
        return self

    def execute(self):
        if self._raise:
            raise RuntimeError('relation "usuarios" does not exist (detalhe interno)')
        if self._is_update:
            return FakeResponse([{'id': self._filters.get('id')}] if self._update_ok else [])
        found = [
            r for r in self._rows
            if all(r.get(c) == v for c, v in self._filters.items())
        ]
        return FakeResponse(found)


class _FakeClient:
    def __init__(self, rows, **kw):
        self._rows = rows
        self._kw = kw

    def table(self, name):
        return _UsuariosQuery(self._rows, **self._kw)


def _post_reset_request(client, fake_client, identificador, email_result):
    with patch('app.services.auth_service.get_supabase_client', return_value=fake_client), \
         patch('app.services.auth_service.EmailService.send_reset_password_email',
               return_value=email_result) as send_mock:
        resp = client.post('/auth/reset-password-request', json={'email': identificador})
    return resp, send_mock


EMAIL_OK = {'sucesso': True, 'mensagem': 'Código de reset enviado', 'email_id': 'x'}
EMAIL_NAO_CONFIGURADO = {'sucesso': False, 'mensagem': 'Serviço de email não configurado', 'email_id': None}


class TestResetPasswordRequestGenerico:
    """Todas as variações devem produzir exatamente a mesma resposta."""

    CENARIOS = [
        ('email existente, e-mail enviado', [USUARIO], USUARIO['email'], EMAIL_OK, {}),
        ('cpf existente, e-mail enviado', [USUARIO], USUARIO['cpf'], EMAIL_OK, {}),
        ('email existente, Resend não configurado', [USUARIO], USUARIO['email'], EMAIL_NAO_CONFIGURADO, {}),
        ('cpf existente, Resend não configurado', [USUARIO], USUARIO['cpf'], EMAIL_NAO_CONFIGURADO, {}),
        ('email inexistente', [USUARIO], 'ninguem@x.com', EMAIL_OK, {}),
        ('cpf inexistente', [USUARIO], '99999999999', EMAIL_OK, {}),
        ('falha ao gravar código', [USUARIO], USUARIO['email'], EMAIL_OK, {'update_ok': False}),
        ('erro do banco', [USUARIO], USUARIO['email'], EMAIL_OK, {'raise_on_execute': True}),
    ]

    def test_respostas_identicas(self, client):
        respostas = []
        for nome, rows, ident, email_result, kw in self.CENARIOS:
            resp, _ = _post_reset_request(client, _FakeClient(rows, **kw), ident, email_result)
            respostas.append((nome, resp.status_code, resp.get_data(as_text=True)))

        base_status, base_body = respostas[0][1], respostas[0][2]
        assert base_status == 200
        for nome, status, body in respostas:
            assert status == base_status, f'status diferente em: {nome}'
            assert body == base_body, f'corpo diferente em: {nome}'

    @pytest.mark.parametrize('identificador', [USUARIO['email'], USUARIO['cpf']])
    def test_nunca_devolve_o_email(self, client, identificador):
        resp, send_mock = _post_reset_request(
            client, _FakeClient([USUARIO]), identificador, EMAIL_OK,
        )
        assert resp.status_code == 200
        body = resp.get_data(as_text=True)
        assert USUARIO['email'] not in body
        assert 'segredo' not in body
        # O código é de fato enviado para o e-mail cadastrado (mesmo buscando por CPF)
        send_mock.assert_called_once()
        assert send_mock.call_args.kwargs['email'] == USUARIO['email']

    def test_usuario_inexistente_nao_envia_email(self, client):
        _, send_mock = _post_reset_request(
            client, _FakeClient([USUARIO]), 'ninguem@x.com', EMAIL_OK,
        )
        send_mock.assert_not_called()

    def test_identificador_vazio_retorna_400(self, client):
        resp = client.post('/auth/reset-password-request', json={'email': '   '})
        assert resp.status_code == 400


class TestResetPasswordConfirmacao:
    def test_usuario_inexistente_mesma_mensagem_de_codigo_invalido(self, client):
        from app.services.auth_service import RESET_INVALID_MESSAGE

        with patch('app.services.auth_service.get_auth_client', return_value=_FakeClient([])):
            resp = client.post('/auth/reset-password', json={
                'email': 'ninguem@x.com', 'reset_code': 'ABCD1234', 'nova_senha': 'senhaforte123',
            })
        assert resp.status_code == 400
        assert resp.get_json()['mensagem'] == RESET_INVALID_MESSAGE
        assert 'não encontrado' not in resp.get_data(as_text=True).lower()


class TestMascaraPII:
    def test_mask_email(self):
        from app.utils.pii import mask_email
        assert mask_email('joao.silva@gmail.com') == 'jo***@gmail.com'
        assert 'joao.silva' not in mask_email('joao.silva@gmail.com')
        assert mask_email('') == '<vazio>'

    def test_mask_cpf(self):
        from app.utils.pii import mask_cpf
        assert mask_cpf('123.456.789-01') == '***.***.*89-01'
        assert '123456' not in mask_cpf('12345678901')

    def test_mask_identifier(self):
        from app.utils.pii import mask_identifier
        assert mask_identifier('a@b.com') == 'a***@b.com'
        assert mask_identifier('12345678901') == '***.***.*89-01'
