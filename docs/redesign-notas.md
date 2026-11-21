# RentControl — redesign SaaS: notas e pendências

## Decisões de redesign implementadas (estado atual)
- **Navegação horizontal no topo:** o header (`src/components/layout/header.tsx`) concentra a navegação em grupos definidos em `src/lib/navigation.ts`. Não há sidebar, rail vertical nem drawer.
- **Identidade Executive Premium:** navy `#070F18`, dourado `#81663B`, superfícies claras `#F9F9F9`, contraste AA verificado; sem gradientes exagerados, cartões gigantes ou animações excessivas.
- **Dashboard resiliente:** saudação real derivada de `profiles.full_name`; falha isolada de uma fonte mostra “Indicador indisponível” local sem zerar os demais indicadores; dado vazio é distinto de erro; detalhes técnicos ficam apenas em log estruturado do servidor.
- **Cadastro público e páginas legais:** `/cadastro` com confirmação por e-mail via Supabase Auth; `/termos` e `/privacidade` usam texto **provisório**, a substituir por texto jurídico oficial.

## Limitações de schema (nenhuma alteração foi feita no banco)
- **Patrimônio em R$**: `properties` não tem valor de avaliação/compra. O dashboard mostra a *quantidade* de imóveis. Proposta (não aplicada): coluna `estimated_value numeric(14,2)` em `properties`.
- **Preferências financeiras** (dia de vencimento padrão, multa, juros): `settings` só tem `pix_key`, `pix_receiver_name` e `whatsapp_message_template`. Proposta (não aplicada): colunas opcionais em `settings`.
- **Preferências de interface**: guardadas apenas no navegador (localStorage), sem banco.

## Semântica financeira usada
- Receitas = pagamentos de cobranças (`payments.paid_at`) + receitas avulsas com situação "recebida". Se o usuário lançar manualmente em Receitas um aluguel que também registrou em Cobranças, haverá dupla contagem.
- Despesas = apenas situação "paga" nos totais/resultado; pendentes aparecem à parte.
- Status/saldo de cobrança vêm sempre de `rent_charges_with_status`.

## Concorrência no registro de pagamentos
`registerPaymentAction` valida saldo e depois insere (duas operações). Não é atômico: dois registros simultâneos podem ultrapassar o saldo. Mitigação real exigiria função SQL/trigger (proposta pendente, não aplicada).

## Verificação
Validação final verde em `2026-11-21`: `tsc --noEmit`, `eslint .` e `next build` (binários locais via `node`, 40 páginas geradas).
