SELECT 'CREATE ROLE grafana_ro LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'grafana_ro') \gexec
ALTER ROLE grafana_ro PASSWORD :'pw';
GRANT CONNECT ON DATABASE nakama TO grafana_ro;
-- Only the columns needed for counts: no names, emails or ids of sign-in providers.
GRANT SELECT (create_time, update_time) ON users TO grafana_ro;
GRANT SELECT (collection, create_time, update_time) ON storage TO grafana_ro;
-- AI use per player and day. Players appear as a short code, never by name.
CREATE OR REPLACE VIEW ai_usage AS
SELECT left(md5(s.user_id::text), 8) AS player, s.key::date AS day, t.key AS source,
       (t.value->>'calls')::int AS calls, (t.value->>'cached')::int AS cached,
       (t.value->>'inputTokens')::bigint AS input_tokens, (t.value->>'outputTokens')::bigint AS output_tokens,
       (t.value->>'usd')::numeric AS usd, (t.value->>'savedTokens')::bigint AS saved_tokens, (t.value->>'savedUsd')::numeric AS saved_usd
FROM storage s, jsonb_each(s.value) t WHERE s.collection = 'ai_usage';
GRANT SELECT ON ai_usage TO grafana_ro;
