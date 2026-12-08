"""
Isolamento multi-tenant de REFERÊNCIAS vindas do body.

O backend usa service_role (sem RLS). Estes testes garantem que um usuário da
clínica A não consegue gravar paciente_id / profissional_ids / agendamento_id
que pertencem à clínica B — e que, nesses casos, nada é gravado.

Usa um client fake que RESPEITA os filtros eq/in_ (o FakeQueryBuilder do
conftest ignora filtros, o que não serve para testar isolamento).
"""
import io
import json
import uuid
from contextlib import contextmanager
from unittest.mock import patch

from tests.conftest import (
    auth_header,
    FakeResponse,
    CLINICA_A_ID, CLINICA_B_ID,
    ADMIN_A_ID, PROF_A_ID, RECEPCAO_A_ID, ADMIN_B_ID, PROF_B_ID,
    PACIENTE_A1_ID, PACIENTE_A2_ID, PACIENTE_B1_ID,
    PRONTUARIO_A1_ID, AGENDAMENTO_A1_ID,
)

AGENDAMENTO_B1_ID = str(uuid.uuid4())


class FilteringQuery:
    """Query builder que aplica eq/in_ de verdade e registra escritas."""

    def __init__(self, client, table):
        self._client = client
        self._table = table
        self._filters = []
        self._op = 'select'
        self._payload = None

    # filtros
    def eq(self, col, val):
        self._filters.append(lambda r, c=col, v=val: r.get(c) == v)
        return self

    def in_(self, col, vals):
        vals = list(vals)
        self._filters.append(lambda r, c=col, v=vals: r.get(c) in v)
        return self

    def is_(self, col, val):
        if val == 'null':
            self._filters.append(lambda r, c=col: r.get(c) is None)
        return self

    # no-ops encadeáveis
    def select(self, *a, **kw): return self
    def order(self, *a, **kw):  return self
    def limit(self, *a):        return self
    def range(self, *a):        return self
    def neq(self, *a):          return self

    # escritas
    def insert(self, data):
        self._op = 'insert'
        self._payload = data
        return self

    def update(self, data):
        self._op = 'update'
        self._payload = data
        return self

    def delete(self):
        self._op = 'delete'
        return self

    def _rows(self):
        rows = self._client.tables.get(self._table, [])
        return [r for r in rows if all(f(r) for f in self._filters)]

    def execute(self):
        if self._op == 'insert':
            rows = self._payload if isinstance(self._payload, list) else [self._payload]
            rows = [{'id': str(uuid.uuid4()), **r} for r in rows]
            self._client.writes.append(('insert', self._table, rows))
            return FakeResponse(rows)
        if self._op == 'update':
            matched = self._rows()
            self._client.writes.append(('update', self._table, self._payload))
            return FakeResponse([{**r, **self._payload} for r in matched])
        if self._op == 'delete':
            self._client.writes.append(('delete', self._table, None))
            return FakeResponse([])
        return FakeResponse(self._rows())


class FilteringClient:
    def __init__(self, tables):
        self.tables = tables
        self.writes = []

    def table(self, name):
        return FilteringQuery(self, name)

    def rpc(self, *a, **kw):
        # Força o fallback para query direta (que respeita clinica_id)
        raise RuntimeError('rpc indisponível no teste')

    def inserts_in(self, table):
        return [w for w in self.writes if w[0] == 'insert' and w[1] == table]


def _dados():
    return {
        'pacientes': [
            {'id': PACIENTE_A1_ID, 'clinica_id': CLINICA_A_ID, 'nome_completo': 'Pac A1'},
            {'id': PACIENTE_A2_ID, 'clinica_id': CLINICA_A_ID, 'nome_completo': 'Pac A2'},
            {'id': PACIENTE_B1_ID, 'clinica_id': CLINICA_B_ID, 'nome_completo': 'Pac B1'},
        ],
        'usuarios': [
            {'id': ADMIN_A_ID, 'clinica_id': CLINICA_A_ID, 'role': 'admin',
             'nome_completo': 'Admin A', 'email': 'admin_a@test.com',
             'reset_code': 'SEGREDO1', 'reset_code_expires': '2099-01-01'},
            {'id': PROF_A_ID, 'clinica_id': CLINICA_A_ID, 'role': 'fono',
             'nome_completo': 'Prof A', 'email': 'prof_a@test.com', 'ativo': True},
            {'id': ADMIN_B_ID, 'clinica_id': CLINICA_B_ID, 'role': 'admin',
             'nome_completo': 'Admin B', 'email': 'admin_b@test.com'},
            {'id': PROF_B_ID, 'clinica_id': CLINICA_B_ID, 'role': 'fono',
             'nome_completo': 'Prof B', 'email': 'prof_b@test.com'},
        ],
        'agendamentos': [
            {'id': AGENDAMENTO_A1_ID, 'clinica_id': CLINICA_A_ID, 'paciente_id': PACIENTE_A1_ID},
            {'id': AGENDAMENTO_B1_ID, 'clinica_id': CLINICA_B_ID, 'paciente_id': PACIENTE_B1_ID},
        ],
        'prontuarios': [
            {'id': PRONTUARIO_A1_ID, 'clinica_id': CLINICA_A_ID,
             'paciente_id': PACIENTE_A1_ID, 'titulo': 'Pront A1', 'deletado_em': None},
        ],
        'pacientes_profissionais': [],
        'frequencia_atendimentos': [],
    }


@contextmanager
def tenant_db():
    """Instala o FilteringClient em todos os pontos que criam client."""
    fake = FilteringClient(_dados())
    with patch('app.repositories.base_repository.get_supabase_client', return_value=fake), \
         patch('app.services.frequencia_service.get_supabase_client', return_value=fake), \
         patch('app.services.relatorio_service.get_supabase_client', return_value=fake), \
         patch('database.supabase_client.get_supabase_client', return_value=fake):
        yield fake


def _json_headers(user_id):
    return {**auth_header(user_id), 'Content-Type': 'application/json'}


# ---------------------------------------------------------------------------
# Prontuários
# ---------------------------------------------------------------------------

class TestProntuarioRefs:

    def test_create_com_paciente_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = client.post('/prontuarios', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'paciente_id': PACIENTE_B1_ID, 'titulo': 'X',
            }))
        assert resp.status_code == 404
        assert db.inserts_in('prontuarios') == []

    def test_create_com_agendamento_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = client.post('/prontuarios', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'paciente_id': PACIENTE_A1_ID, 'titulo': 'X', 'agendamento_id': AGENDAMENTO_B1_ID,
            }))
        assert resp.status_code == 404
        assert db.inserts_in('prontuarios') == []

    def test_create_com_profissional_de_outra_clinica_400(self, client):
        with tenant_db() as db:
            resp = client.post('/prontuarios', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'paciente_id': PACIENTE_A1_ID, 'titulo': 'X', 'profissional_id': PROF_B_ID,
            }))
        assert resp.status_code == 400
        assert db.inserts_in('prontuarios') == []

    def test_create_com_id_nao_uuid_nao_quebra(self, client):
        with tenant_db():
            resp = client.post('/prontuarios', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'paciente_id': 'nao-e-uuid', 'titulo': 'X',
            }))
        assert resp.status_code == 404

    def test_create_valido_ignora_campos_fora_da_whitelist(self, client):
        with tenant_db() as db:
            resp = client.post('/prontuarios', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'paciente_id': PACIENTE_A1_ID, 'titulo': 'Ok',
                'agendamento_id': AGENDAMENTO_A1_ID,
                'clinica_id': CLINICA_B_ID, 'criado_por': PROF_B_ID,
                'id': str(uuid.uuid4()), 'deletado_em': '2020-01-01',
            }))
        assert resp.status_code == 201
        (_, _, rows), = db.inserts_in('prontuarios')
        row = rows[0]
        assert row['clinica_id'] == CLINICA_A_ID
        assert row['criado_por'] == ADMIN_A_ID
        assert 'deletado_em' not in row

    def test_update_trocando_paciente_para_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = client.put(f'/prontuarios/{PRONTUARIO_A1_ID}', headers=_json_headers(ADMIN_A_ID),
                              data=json.dumps({'paciente_id': PACIENTE_B1_ID}))
        assert resp.status_code == 404
        assert [w for w in db.writes if w[1] == 'prontuarios'] == []

    def test_evolucao_com_agendamento_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = client.post(
                f'/prontuarios/{PRONTUARIO_A1_ID}/evolucoes', headers=_json_headers(ADMIN_A_ID),
                data=json.dumps({'conteudo': 'Sessão', 'agendamento_id': AGENDAMENTO_B1_ID}),
            )
        assert resp.status_code == 404
        assert db.inserts_in('evolucoes') == []


# ---------------------------------------------------------------------------
# Vínculo paciente ↔ profissional
# ---------------------------------------------------------------------------

class TestVinculoProfissionalRefs:

    def test_vincular_profissional_de_outra_clinica_400(self, client):
        with tenant_db() as db:
            resp = client.post(
                f'/pacientes/{PACIENTE_A1_ID}/profissionais', headers=_json_headers(ADMIN_A_ID),
                data=json.dumps({'profissional_ids': [PROF_A_ID, PROF_B_ID]}),
            )
        assert resp.status_code == 400
        assert db.inserts_in('pacientes_profissionais') == []

    def test_vincular_a_paciente_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = client.post(
                f'/pacientes/{PACIENTE_B1_ID}/profissionais', headers=_json_headers(ADMIN_A_ID),
                data=json.dumps({'profissional_ids': [PROF_A_ID]}),
            )
        assert resp.status_code == 404
        assert db.inserts_in('pacientes_profissionais') == []

    def test_vincular_valido_201(self, client):
        with tenant_db() as db:
            resp = client.post(
                f'/pacientes/{PACIENTE_A1_ID}/profissionais', headers=_json_headers(RECEPCAO_A_ID),
                data=json.dumps({'profissional_ids': [PROF_A_ID]}),
            )
        assert resp.status_code == 201
        assert len(db.inserts_in('pacientes_profissionais')) == 1

    def test_sync_com_profissional_de_outra_clinica_400(self, client):
        with tenant_db() as db:
            resp = client.put(
                f'/pacientes/{PACIENTE_A1_ID}/profissionais/sync', headers=_json_headers(ADMIN_A_ID),
                data=json.dumps({'profissional_ids': [PROF_B_ID]}),
            )
        assert resp.status_code == 400
        assert db.writes == []


# ---------------------------------------------------------------------------
# Frequência
# ---------------------------------------------------------------------------

class TestFrequenciaRefs:

    def _post(self, client, **over):
        body = {
            'paciente_id': PACIENTE_A1_ID,
            'profissional_id': PROF_A_ID,
            'data_atendimento': '2026-12-01',
            'compareceu': True,
            **over,
        }
        return client.post('/frequencia', headers=_json_headers(RECEPCAO_A_ID), data=json.dumps(body))

    def test_paciente_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = self._post(client, paciente_id=PACIENTE_B1_ID)
        assert resp.status_code == 404
        assert db.inserts_in('frequencia_atendimentos') == []

    def test_profissional_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = self._post(client, profissional_id=PROF_B_ID)
        assert resp.status_code == 404
        assert db.inserts_in('frequencia_atendimentos') == []

    def test_agendamento_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = self._post(client, agendamento_id=AGENDAMENTO_B1_ID)
        assert resp.status_code == 404
        assert db.inserts_in('frequencia_atendimentos') == []

    def test_duplicidade_so_considera_a_propria_clinica(self, client):
        with tenant_db() as db:
            # Registro com o mesmo agendamento_id, mas de OUTRA clínica, não
            # pode bloquear (nem revelar) nada na clínica A.
            db.tables['frequencia_atendimentos'].append({
                'id': str(uuid.uuid4()), 'clinica_id': CLINICA_B_ID,
                'agendamento_id': AGENDAMENTO_A1_ID,
            })
            resp = self._post(client, agendamento_id=AGENDAMENTO_A1_ID)
        assert resp.status_code == 201
        assert len(db.inserts_in('frequencia_atendimentos')) == 1

    def test_duplicidade_na_propria_clinica_400(self, client):
        with tenant_db() as db:
            db.tables['frequencia_atendimentos'].append({
                'id': str(uuid.uuid4()), 'clinica_id': CLINICA_A_ID,
                'agendamento_id': AGENDAMENTO_A1_ID,
            })
            resp = self._post(client, agendamento_id=AGENDAMENTO_A1_ID)
        assert resp.status_code == 400


# ---------------------------------------------------------------------------
# Relatórios (upload)
# ---------------------------------------------------------------------------

class TestRelatorioRefs:

    def _post(self, client, paciente_id, profissional_id=None, user_id=ADMIN_A_ID):
        form = {
            'paciente_id': paciente_id,
            'titulo': 'Laudo',
            'arquivo': (io.BytesIO(b'%PDF-1.4 teste'), 'laudo.pdf'),
        }
        if profissional_id:
            form['profissional_id'] = profissional_id
        return client.post('/relatorios', headers=auth_header(user_id), data=form,
                           content_type='multipart/form-data')

    def test_paciente_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = self._post(client, PACIENTE_B1_ID, PROF_A_ID)
        assert resp.status_code == 404
        assert db.inserts_in('relatorios') == []

    def test_profissional_de_outra_clinica_404(self, client):
        with tenant_db() as db:
            resp = self._post(client, PACIENTE_A1_ID, PROF_B_ID)
        assert resp.status_code == 404
        assert db.inserts_in('relatorios') == []


# ---------------------------------------------------------------------------
# Usuários: atribuição em massa e campos sensíveis
# ---------------------------------------------------------------------------

class TestUsuarioMassAssignment:

    def test_update_ignora_campos_protegidos(self, client):
        with tenant_db() as db:
            resp = client.put(f'/usuarios/{PROF_A_ID}', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'nome_completo': 'Novo Nome',
                'role': 'admin', 'clinica_id': CLINICA_B_ID, 'id': str(uuid.uuid4()),
                'reset_code': 'HACK', 'email': 'outro@x.com',
            }))
        assert resp.status_code == 200
        (_, _, payload), = [w for w in db.writes if w[0] == 'update' and w[1] == 'usuarios']
        assert payload == {'nome_completo': 'Novo Nome'}

    def test_update_sem_campos_permitidos_400(self, client):
        with tenant_db() as db:
            resp = client.put(f'/usuarios/{PROF_A_ID}', headers=_json_headers(ADMIN_A_ID),
                              data=json.dumps({'role': 'admin'}))
        assert resp.status_code == 400
        assert db.writes == []

    def test_create_ignora_id_e_clinica(self, client):
        with tenant_db() as db:
            resp = client.post('/usuarios', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'nome_completo': 'Fulano', 'email': 'f@x.com', 'role': 'fono',
                'id': str(uuid.uuid4()), 'clinica_id': CLINICA_B_ID, 'reset_code': 'X',
            }))
        assert resp.status_code == 201
        (_, _, rows), = db.inserts_in('usuarios')
        row = rows[0]
        assert row['clinica_id'] == CLINICA_A_ID
        assert 'reset_code' not in row
        assert 'reset_code' not in resp.get_json()

    def test_create_role_invalido_400(self, client):
        with tenant_db() as db:
            resp = client.post('/usuarios', headers=_json_headers(ADMIN_A_ID), data=json.dumps({
                'nome_completo': 'Fulano', 'email': 'f@x.com', 'role': 'super_admin',
            }))
        assert resp.status_code == 400
        assert db.writes == []

    def test_listagem_nao_expoe_codigo_de_reset(self, client):
        with tenant_db():
            resp = client.get('/usuarios', headers=auth_header(ADMIN_A_ID))
        assert resp.status_code == 200
        body = resp.get_data(as_text=True)
        assert 'SEGREDO1' not in body
        assert 'reset_code' not in body
