# Backup and restore

With the local stack running:

    pwsh scripts/db.ps1 backup                        # writes backups/<UTC time>/
    pwsh scripts/db.ps1 restore backups/<folder>      # asks first; stops the services while it runs

The dumps hold player data: keep them off the repository (`backups/` is ignored) and encrypt them anywhere else.
Encryption keys in `infra/stack/.env` are needed to read restored data, so back that file up separately and safely.

Not done yet: scheduled and off-site backups, point-in-time recovery, and a restore tested against a real server.
