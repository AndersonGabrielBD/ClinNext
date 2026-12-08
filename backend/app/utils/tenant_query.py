"""
Consultas multi-tenant centralizadas (id + clinica_id).

O backend usa service_role; RLS não aplica. Sempre filtrar por clinica_id
nas leituras por ID reduz risco de vazamento entre clínicas.
"""
from __future__ import annotations

import logging
import uuid
from typing import Any, Optional

logger = logging.getLogger(__name__)


class TenantResourceNotFound(LookupError):
    """Recurso inexistente ou não pertence ao tenant (uso em serviços/rotas)."""


def fetch_row_for_tenant(
    client: Any,
    table: str,
    row_id: str,
    clinica_id: str,
    *,
    select: str = '*',
) -> Optional[dict]:
    """
    Busca uma linha por id garantindo clinica_id.

    Retorna None se não houver resultado (sem lançar por ausência de linha).
    """
    try:
        res = (
            client.table(table)
            .select(select)
            .eq('id', row_id)
            .eq('clinica_id', clinica_id)
            .execute()
        )
        rows = res.data or []
        if not rows:
            return None
        if len(rows) > 1:
            logger.warning(
                '[TENANT] Múltiplas linhas para id=%s table=%s clinica_id=%s',
                row_id,
                table,
                clinica_id,
            )
        return rows[0]
    except Exception as e:
        logger.error('[TENANT] fetch_row_for_tenant falhou table=%s: %s', table, e)
        raise


def _is_uuid(value: Any) -> bool:
    try:
        uuid.UUID(str(value))
        return True
    except (ValueError, TypeError, AttributeError):
        return False


def ids_belong_to_tenant(
    client: Any,
    table: str,
    ids: Any,
    clinica_id: str,
) -> bool:
    """
    True se TODOS os ids informados existem em `table` com o clinica_id dado.

    Use antes de gravar IDs vindos do body (paciente_id, profissional_ids,
    agendamento_id...): como o backend usa service_role, sem essa checagem um
    usuário da clínica A consegue gravar referências a registros da clínica B
    (e depois ler dados deles via joins). Aceita um id ou uma lista; valores
    vazios/None são ignorados. IDs que não são UUID contam como inválidos
    (evita 500 por "invalid input syntax for type uuid" no Postgres).
    """
    if ids is None:
        return True
    if not isinstance(ids, (list, tuple, set)):
        ids = [ids]
    unicos = {str(i) for i in ids if i not in (None, '')}
    if not unicos:
        return True
    if not all(_is_uuid(i) for i in unicos):
        return False
    res = (
        client.table(table)
        .select('id')
        .eq('clinica_id', clinica_id)
        .in_('id', list(unicos))
        .execute()
    )
    encontrados = {str(r.get('id')) for r in (res.data or [])}
    return unicos <= encontrados
