"""Extensões Flask compartilhadas (evita import circular com blueprints)."""
import os

from dotenv import load_dotenv
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

load_dotenv()

# Storage do rate limit. Padrão "memory://" é POR PROCESSO: com vários workers
# do gunicorn ou várias instâncias serverless (Vercel) cada um conta sozinho, e
# o limite real vira N vezes o configurado. Em produção aponte para um Redis
# compartilhado, ex. Upstash: rediss://default:<senha>@<host>.upstash.io:6379
# Variável vazia/ausente => memória (dev e testes funcionam sem Redis).
RATELIMIT_STORAGE_URI = (os.getenv('RATELIMIT_STORAGE_URI') or '').strip() or 'memory://'
_USING_MEMORY = RATELIMIT_STORAGE_URI.startswith('memory://')

limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=RATELIMIT_STORAGE_URI,
    default_limits=[],
    strategy='fixed-window',
    # Se o Redis cair, degrada para memória em vez de derrubar as rotas com 500.
    in_memory_fallback_enabled=not _USING_MEMORY,
)
