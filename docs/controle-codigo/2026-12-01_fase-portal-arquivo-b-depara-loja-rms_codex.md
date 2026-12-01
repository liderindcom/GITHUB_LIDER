# Controle de código — de-para loja lógica Atlas/RMS no Arquivo B

- Data: 2026-12-01
- Autor: Codex
- Ticket MAOADC: `tkt_20261201T151208Z_bbdd96df`
- Fase: correção do endpoint RMS/cache do Arquivo B

## Problema

O Atlas usa o número lógico da loja, enquanto o RMS grava `GET_COD_LOCAL` como
`número + dígito` (por exemplo, loja 1 = local 19 e loja 4 = local 43). O
endpoint comparava diretamente esses valores e devolvia estoque, vendas,
bloqueios e parâmetros vazios para lojas lógicas sem o mesmo código físico.

## Alteração

- `src/routes/api/atlas/arquivo-b.ts`: resolve o código físico RMS pelo estoque
  cacheado, priorizando correspondência exata e depois o código físico de um
  dígito adicional; usa o código resolvido nas consultas do cálculo.
- O `storeId` retornado e a chave de programação continuam sendo o ID lógico
  informado pelo Atlas.

## Critérios de controle

- Oracle/RMS: nenhuma consulta quente ou mutação foi executada; a resolução usa
  somente o cache PostgreSQL existente.
- Segurança: nenhum segredo ou dado sensível foi adicionado.
- Escopo: somente o endpoint do Arquivo B e este registro foram alterados.
- Status: `validado_local` após checagem sintática; deploy e aceite funcional
  ainda pendentes.

## Validação planejada

- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`
- Teste do endpoint para loja lógica 1 confirmando dados da loja RMS 19.
