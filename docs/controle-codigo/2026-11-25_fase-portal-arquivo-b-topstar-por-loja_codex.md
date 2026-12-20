# Controle de Código — Arquivo B: Top Star por loja

- Data: 2026-11-25
- Autor: Codex
- Projeto: portal-fornecedor
- Ticket: tkt_20261125T174914Z_f35c6c6a
- Evidência canônica: `/home/administrador/RM/docs/controle-codigo/2026-11-25_fase-portal-arquivo-b-topstar-por-loja_codex.md`.

A CTE `vendas_topstar` do endpoint do Arquivo B passou a filtrar o histórico
pela loja selecionada antes de calcular as classes por departamento, seção e
grupo. Um Top Star do Grupo Líder não é mais aplicado automaticamente à Loja 01.

Validação: `git diff --check` PASS. `npx tsc --noEmit` permanece bloqueado por
erros baseline preexistentes em diversos módulos não relacionados; nenhum erro
novo foi identificado na rota alterada.
CODE-01: PASS. CODE-02: PASS. CODE-05: PASS. CODE-07: PASS. CODE-08: PASS. CODE-09: PASS.
Revisão de qualidade/complexidade: PASS. Confirmou filtro de loja normalizado e preservação do
contrato de autorização/token, sem segredo novo.
Fonte canônica: `/lider/.agent-collab/protocol/PROTOCOLO_MAOADC.md`.
Deploy: pendente de ticket próprio.
