"""
Mascaramento de dados pessoais (LGPD) para uso em LOGS.

Nunca logue e-mail/CPF em claro: logs vão para a Vercel/serviços de terceiros
e ficam retidos fora do controle da clínica. Use estes helpers para manter
alguma rastreabilidade ("jo***@gmail.com", "***.***.*89-01") sem expor o dado.
"""
from __future__ import annotations

import re


def mask_email(email: str | None) -> str:
    """'joao.silva@gmail.com' -> 'jo***@gmail.com'. Valores vazios -> '<vazio>'."""
    if not email:
        return '<vazio>'
    email = str(email).strip()
    if '@' not in email:
        return mask_identifier(email)
    local, _, domain = email.partition('@')
    visible = local[:2] if len(local) > 2 else local[:1]
    return f'{visible}***@{domain}'


def mask_cpf(cpf: str | None) -> str:
    """Mantém só os 4 últimos dígitos: '123.456.789-01' -> '***.***.*89-01'."""
    if not cpf:
        return '<vazio>'
    digits = re.sub(r'\D', '', str(cpf))
    if len(digits) < 4:
        return '***'
    tail = digits[-4:]
    return f'***.***.*{tail[:2]}-{tail[2:]}'


def mask_identifier(value: str | None) -> str:
    """
    Mascara um identificador de login que pode ser e-mail OU CPF (ex.: campo
    "email" do reset de senha, que aceita os dois).
    """
    if not value:
        return '<vazio>'
    value = str(value).strip()
    if '@' in value:
        return mask_email(value)
    if re.fullmatch(r'[\d.\-\s]+', value):
        return mask_cpf(value)
    return f'{value[:1]}***'
