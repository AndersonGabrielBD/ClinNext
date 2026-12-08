"""
Infraestrutura: /health/db (keep-alive do Supabase), retry do repositório
(só leituras) e erros 500 genéricos.
"""
from unittest.mock import MagicMock, patch

import pytest

from tests.conftest import auth_header, ADMIN_A_ID, CLINICA_A_ID


class TestHealthDb:

    def test_ok_sem_dados(self, client):
        fake = MagicMock()
        with patch('database.supabase_client.get_supabase_client', return_value=fake):
            resp = client.get('/health/db')
        assert resp.status_code == 200
        assert resp.get_json() == {'status': 'ok'}
        fake.table.assert_called_once_with('clinicas')

    def test_erro_503_sem_detalhes(self, client):
        fake = MagicMock()
        fake.table.side_effect = RuntimeError('connection refused host=db.interno senha=xyz')
        with patch('database.supabase_client.get_supabase_client', return_value=fake):
            resp = client.get('/health/db')
        assert resp.status_code == 503
        assert resp.get_json() == {'status': 'error'}

    def test_nao_exige_auth(self, client):
        with patch('database.supabase_client.get_supabase_client', return_value=MagicMock()):
            resp = client.get('/health/db')
        assert resp.status_code != 401


class TestRepositoryRetry:
    """Retry só em leituras: repetir escrita após timeout pode duplicar registro."""

    def _repo(self, client_mock):
        from app.repositories.base_repository import BaseRepository
        with patch('app.repositories.base_repository.get_supabase_client', return_value=client_mock):
            repo = BaseRepository('salas', CLINICA_A_ID)
        repo.retry_delay = 0
        return repo

    def test_create_nao_repete_em_timeout(self):
        client_mock = MagicMock()
        client_mock.table.return_value.insert.return_value.execute.side_effect = \
            RuntimeError('timeout')
        repo = self._repo(client_mock)
        with pytest.raises(RuntimeError):
            repo.create({'nome': 'Sala 1'})
        assert client_mock.table.return_value.insert.return_value.execute.call_count == 1

    def test_update_nao_repete_em_timeout(self):
        client_mock = MagicMock()
        (client_mock.table.return_value.update.return_value
         .eq.return_value.eq.return_value.execute.side_effect) = RuntimeError('503 service unavailable')
        repo = self._repo(client_mock)
        with pytest.raises(RuntimeError):
            repo.update('x', {'nome': 'Sala'})
        assert (client_mock.table.return_value.update.return_value
                .eq.return_value.eq.return_value.execute.call_count) == 1

    def test_leitura_ainda_repete(self):
        client_mock = MagicMock()
        execute = client_mock.table.return_value.select.return_value.eq.return_value.execute
        execute.side_effect = [RuntimeError('connection reset'), MagicMock(count=7)]
        repo = self._repo(client_mock)
        assert repo.count() == 7
        assert execute.call_count == 2


class TestErro500Generico:

    def test_500_nao_vaza_detalhe_do_banco(self, client):
        with patch('app.routes.sala_routes.BaseRepository') as BR:
            BR.return_value.get_all.side_effect = RuntimeError(
                'relation "salas" does not exist — host db.xyz.supabase.co'
            )
            resp = client.get('/salas', headers=auth_header(ADMIN_A_ID))
        assert resp.status_code == 500
        body = resp.get_data(as_text=True)
        assert 'relation' not in body
        assert 'supabase.co' not in body
