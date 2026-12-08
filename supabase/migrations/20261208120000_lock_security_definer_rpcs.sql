-- ============================================================================
-- Trava as RPCs SECURITY DEFINER que ignoram RLS
--
-- RODAR MANUALMENTE no SQL Editor do Supabase (Dashboard → SQL Editor).
-- Este repositório não aplica migrations automaticamente. Depois de rodar,
-- abra Advisors → Security Advisor e confira se os avisos sumiram.
--
-- Problema (auditoria 2026-12, item CRÍTICO):
--   get_prontuarios / get_prontuario_by_id rodam como o dono da função
--   (SECURITY DEFINER), ignoram RLS e confiam no p_clinica_id recebido. Com
--   EXECUTE para anon/authenticated, qualquer pessoa com a anon key (pública,
--   vai no bundle do front) lê prontuários de QUALQUER clínica via
--   POST /rest/v1/rpc/get_prontuarios. log_event permite forjar auditoria.
--
-- Correção:
--   - Revoga EXECUTE de public, anon e authenticated.
--   - Concede EXECUTE apenas a service_role. O backend Flask chama essas RPCs
--     SOMENTE pelo client service_role (database/supabase_client.py →
--     get_supabase_client, usado por BaseRepository), então nada quebra.
--     log_event não é chamado pelo backend hoje, e a trigger de auditoria
--     (audit_trigger_fn) insere direto em audit_logs, sem passar por ela.
--   - Fixa search_path = public (evita sequestro de objetos via search_path
--     em funções SECURITY DEFINER).
--
-- Idempotente: pode ser rodado mais de uma vez.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- get_prontuarios(p_clinica_id, p_paciente_id, p_limit, p_order_by, p_desc)
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.get_prontuarios(UUID, UUID, INT, TEXT, BOOLEAN)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_prontuarios(UUID, UUID, INT, TEXT, BOOLEAN)
    TO service_role;
ALTER FUNCTION public.get_prontuarios(UUID, UUID, INT, TEXT, BOOLEAN)
    SET search_path = public;

-- ----------------------------------------------------------------------------
-- get_prontuario_by_id(p_id, p_clinica_id)
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.get_prontuario_by_id(UUID, UUID)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_prontuario_by_id(UUID, UUID)
    TO service_role;
ALTER FUNCTION public.get_prontuario_by_id(UUID, UUID)
    SET search_path = public;

-- ----------------------------------------------------------------------------
-- log_event(p_tabela, p_registro_id, p_acao, p_usuario_id, p_clinica_id,
--           p_dados_anteriores, p_dados_novos)
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.log_event(TEXT, UUID, TEXT, UUID, UUID, JSONB, JSONB)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_event(TEXT, UUID, TEXT, UUID, UUID, JSONB, JSONB)
    TO service_role;
ALTER FUNCTION public.log_event(TEXT, UUID, TEXT, UUID, UUID, JSONB, JSONB)
    SET search_path = public;

COMMIT;

-- ----------------------------------------------------------------------------
-- Conferência (opcional): deve listar só postgres/service_role com EXECUTE.
-- ----------------------------------------------------------------------------
-- SELECT p.proname, r.rolname,
--        has_function_privilege(r.oid, p.oid, 'EXECUTE') AS pode_executar
-- FROM pg_proc p
-- JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
-- CROSS JOIN pg_roles r
-- WHERE p.proname IN ('get_prontuarios', 'get_prontuario_by_id', 'log_event')
--   AND r.rolname IN ('anon', 'authenticated', 'service_role')
-- ORDER BY 1, 2;
