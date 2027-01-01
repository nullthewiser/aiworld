#!/bin/sh
# One database and login per service (least privilege). Runs once, when the volume is created.
set -eu
for role in nakama identity; do
  eval "pw=\$$(echo $role | tr a-z A-Z)_DB_PASSWORD"
  psql -v ON_ERROR_STOP=1 -U postgres -v pw="$pw" <<SQL
CREATE ROLE $role LOGIN PASSWORD :'pw';
CREATE DATABASE $role OWNER $role;
REVOKE CONNECT ON DATABASE $role FROM PUBLIC;
SQL
done
