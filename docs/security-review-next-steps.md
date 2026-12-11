# RentControl — revisão adicional de segurança

## Escopo desta entrega
Revisão estática do snapshot do projeto enviado anteriormente, com foco nas Server Actions que leem dados. A proteção principal dos registros continua sendo RLS no PostgreSQL.

## Correções aplicadas nesta rodada
Foram adicionadas verificações de sessão autenticada (`requireUser`) antes das consultas server-side nas funções:
- Contratos: `listContractOptions`, `listContracts`, `getContract`.
- Imóveis: `listPropertyOwners`, `listProperties`, `getProperty`.
- Inquilinos: `listTenants`, `getTenant`.
- Proprietários: `listOwnerProperties`.
- Lançamentos: `listCategories`, `listPropertyOptions`.

Essas verificações são defesa em profundidade: evitam que Server Actions de leitura dependam somente da proteção RLS para rejeitar chamadas sem sessão. As políticas RLS permanecem necessárias e não foram substituídas.

## Controles positivos observados no código
- Cliente Supabase server-side usa cookies e `auth.getUser()`.
- O proxy consulta o perfil e bloqueia contas desativadas.
- As queries usam cliente de sessão, não chave `service_role`.
- `next.config.ts` define cabeçalhos de segurança, incluindo HSTS em produção.
- Cadastro público depende de `ALLOW_PUBLIC_SIGNUP=true`.
- A migration 0009 define pagamentos append-only e trigger de saldo; o usuário confirmou manualmente no banco o trigger e apenas policies SELECT/INSERT para `payments`.

## Itens ainda não confirmados / pendentes
1. `npm audit` e auditoria transitiva de dependências: precisam ser executados com acesso ao registry npm.
2. Lint, TypeScript e build: não foram executados nesta entrega.
3. Testes reais de isolamento entre duas contas no Supabase (BOLA/IDOR) não foram realizados.
4. Configuração de Auth: redirects permitidos, CAPTCHA, rate limits e política de senha precisam ser conferidos no Dashboard.
5. Verificar RLS de todas as tabelas e views expostas, incluindo tabelas menos usadas, não apenas `payments`.
6. Revisar funções RPC/SQL com `SECURITY DEFINER`, grants e storage policies no banco real.
7. Rever se o produto precisa de um fluxo administrativo de estorno, já que pagamentos agora são append-only.

## Como validar no ambiente local
No diretório do projeto, com rede disponível:
```bash
npm ci
npm audit
npm audit --omit=dev
npm run lint
npx tsc --noEmit
npm run build
```
Não usar `npm audit fix --force` sem analisar os advisories e possíveis breaking changes.

## Limitações
Esta é uma revisão estática, não um teste de penetração nem uma certificação de segurança. Nenhuma alteração de schema/migration foi incluída nesta rodada. O ZIP contém o snapshot do projeto mais recente que estava disponível nesta conversa; confira `git diff` antes de integrar.
