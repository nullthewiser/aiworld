SELECT 'CREATE ROLE grafana_ro LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'grafana_ro') \gexec
ALTER ROLE grafana_ro PASSWORD :'pw';
GRANT CONNECT ON DATABASE nakama TO grafana_ro;
-- Only the columns needed for counts: no names, emails or ids of sign-in providers.
GRANT SELECT (create_time, update_time) ON users TO grafana_ro;
GRANT SELECT (collection, create_time, update_time) ON storage TO grafana_ro;
