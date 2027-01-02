# Clear out finished branches

Only `develop`, `main` and `release/x.y` live on ([ways of working](https://github.com/nullthewiser/aiworld/blob/develop/AGENTS.md)).
AI sessions cannot delete branches on GitHub, so a person does it. It takes about two minutes.

1. On GitHub: **Settings → General → Pull Requests**, tick **Automatically delete head branches**. Merged pull request
   branches then go by themselves.
2. In PowerShell 7, in your copy of the repository, list what is already in `develop`:

   ```powershell
   git fetch --prune
   $done = git branch -r --merged origin/develop --format '%(refname:short)' |
     Where-Object { $_ -match '^origin/(ai|feature|fix|hotfix)/' -and $_ -notmatch '^origin/ai/(0\.2|coordination)$' } |
     ForEach-Object { $_ -replace '^origin/' }
   $done
   ```

3. Read the list, then delete them:

   ```powershell
   $done | ForEach-Object { git push origin --delete $_ }
   ```

Branches that are **not** in `develop` are left alone: they may hold work nobody has merged. To see them:

```powershell
git branch -r --no-merged origin/develop
```
