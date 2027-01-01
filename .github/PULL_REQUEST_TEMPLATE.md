<!--
Title: conventional commit, e.g. "fix(web): keep focus after saving".
Base: develop (only release/ and hotfix/ branches target main). Never open a PR from ai/.
For people and AI agents: run the pr-review skill first (.claude/skills/pr-review/SKILL.md).
The `pr` check reads these headings, so keep them.
-->

## Description
<!-- What changes, and why. Link the issue or backlog item. -->

## Blast radius
<!-- One ticked line per area touched: web, backend, services, infra, pipeline, docs.
     Say who or what can break, and how you would roll back. Delete lines that do not apply. -->
- [ ] web:
- [ ] backend:
- [ ] services:
- [ ] infra:
- [ ] pipeline:
- [ ] docs:

## Testing and proof
<!-- What you ran and what it showed. Paste output or attach screenshots, traces or HAR files. -->
- [ ] Tests added or changed for the new behaviour, including failure cases
- [ ] `pwsh scripts/ci/test.ps1` run; result pasted below

## Formatting and quality
- [ ] `pwsh scripts/quality.ps1` passes, with no suppression added

## AI use
<!-- Tick exactly one. With AI, every assisted commit ends with "Assisted-by: <tool> (<model>)". -->
- [ ] No AI
- [ ] AI assisted
Tool:
Model:

## Review findings
<!-- From the pr-review skill or a human self-review. Status: fixed or explained. Never "open". -->
| Finding | Resolution | Status |
| --- | --- | --- |
