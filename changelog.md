# Changelog

Todas as mudanças notáveis deste projeto são documentadas aqui. O formato segue as categorias Fixes, Features, Breaking Changes, Docs e Chores, com data no padrão `YYYY-MM-DD`.

## 0.3.0 — 2026-11-21

Reformulação Executive Premium da interface, com cadastro público, página de pagamentos, dashboard resiliente e documentação atualizada para o estado real do produto.

### Features

- **Cadastro público com confirmação por e-mail** via Supabase Auth, com formulário em `src/app/(auth)/cadastro/`, callback em `src/app/auth/callback/route.ts` e páginas de texto provisório em `src/app/(auth)/termos/` e `src/app/(auth)/privacidade/`. O link de confirmação usa `NEXT_PUBLIC_APP_URL` como origem confiável.
- **Página de pagamentos por período** em `src/app/(app)/pagamentos/`, com leitura via `loadPayments`, incluída na navegação em `src/lib/navigation.ts`.

### Fixes

- **Dashboard resiliente** em `src/app/(app)/dashboard/` e `src/lib/data/dashboard.ts`: a falha de um indicador individual exibe "Indicador indisponível" sem zerar os demais, e dado vazio é tratado como estado vazio, distinto de erro. Detalhes técnicos ficam apenas no log estruturado do servidor.

### Docs

- Atualização do `README.md` para refletir o estado real do código e da configuração.
- Atualização de `docs/database-migrations-t3.md` e `docs/redesign-notas.md`.
- Criação deste `changelog.md`.

### Chores

- **Identidade Executive Premium com navegação horizontal no header** em `src/app/globals.css`, `src/components/layout/header.tsx`, `src/lib/navigation.ts` e `public/images/dashboard-hero.png` (navy `#070F18`, dourado `#81663B`, superfícies `#F9F9F9`, contraste AA).
- **Bump de versão** de `0.1.0` para `0.3.0`.

## Atualização visual e capa do carnê

- Refinamento da identidade visual com superfícies mais limpas, hierarquia tipográfica e espaçamento consistente.
- Ajuste do layout principal, cabeçalhos de páginas, cards de indicadores, tabelas e campos de formulário.
- A geração do carnê agora produz somente uma capa A4 com nome do inquilino, endereço do imóvel e data de entrada (início do contrato).
- Mantida uma única testemunha no documento de contrato.

## Refinamento minimalista e capa do carnê
- Interface global simplificada com superfícies planas, menos sombras, bordas discretas e navegação mais leve.
- Capa do carnê refeita em uma única folha A4, seguindo o modelo de referência enviado.
- A capa exibe somente o título "RECIBO DE ALUGUEL", nome do inquilino, endereço do imóvel e data de início da locação.
- Removidos telefone, valor, mês, vencimento, assinatura, parcelas e recibos duplicados da capa.
