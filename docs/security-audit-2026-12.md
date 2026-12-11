# Auditoria de segurança — RentControl

Data: 11/12/2026  
Base analisada: snapshot do projeto enviado pelo usuário, incluindo cadastro de proprietários por CNPJ.

## Escopo

Revisão estática de autenticação, sessão, rotas, Server Actions, consultas Supabase, migrations/RLS, exportação CSV, configuração HTTP, variáveis de ambiente e dependências declaradas. Não houve acesso ao projeto Supabase de produção, aos logs, às configurações de Auth/redirects, aos secrets do deploy ou a uma conta de teste com dois usuários.

## Correções incluídas neste pacote

1. `listCategories` agora exige sessão autenticada e rejeita tipos de lançamento fora da lista permitida.
2. `listPropertyOptions` agora exige sessão autenticada.
3. `saveEntryAction` e `deleteEntryAction` validam o tipo de lançamento em runtime antes de acessar a configuração da tabela.
4. Nova migration `0010_profiles_least_privilege_default.sql` reforça o padrão `manager` para novos perfis. Não altera papéis de usuários existentes.

## Controles positivos observados

- O cliente Supabase server-side usa cookies de sessão e `auth.getUser()` para validar o usuário.
- Não foi encontrada chave `service_role` nem uso de `SUPABASE_SERVICE_ROLE_KEY` no código analisado.
- O middleware/proxy verifica sessão e estado `profiles.is_active` para as rotas da aplicação.
- As migrations analisadas criam políticas RLS com escopo por `auth.uid()` para os dados principais.
- A migration `0009_security_hardening.sql` muda o papel padrão para `manager`, impede exclusão direta de perfis, protege pagamentos acima do saldo e torna pagamentos append-only.
- O exportador CSV já neutraliza prefixos típicos de fórmulas de planilha (`=`, `+`, `-`, `@`, tab e CR).
- `next.config.ts` já define `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP` e HSTS em produção.
- O cadastro público está condicionado a `ALLOW_PUBLIC_SIGNUP=true`.

## Pontos que exigem confirmação/ação operacional

1. **Aplicação das migrations:** confirmar no Supabase de produção que `0009_security_hardening.sql` e `0010_profiles_least_privilege_default.sql` foram aplicadas. A migration 0009 é especialmente importante porque corrige o default antigo `admin` e reforça a trilha financeira. Não executar SQL sem backup e conferência do histórico de migrations.
2. **Dependências:** `npm audit` não pôde concluir porque o ambiente de auditoria não conseguiu alcançar `registry.npmjs.org` (erro DNS `EAI_AGAIN`). Portanto, este pacote não declara zero vulnerabilidades de dependências. A versão declarada de Next é `16.4.6`; a consulta pública encontrou correções de advisories anteriores a `16.4.5`, mas é necessário executar `npm audit` no ambiente com rede para avaliar toda a árvore transitiva.
3. **Configuração Supabase:** confirmar que RLS está habilitado em todas as tabelas expostas no schema `public`, que não existem policies adicionais permissivas, que as URLs de redirect do Auth são restritas aos domínios reais e que CAPTCHA/rate limits estão configurados para cadastro/login/recuperação conforme o risco.
4. **Configuração de produção:** confirmar HTTPS, HSTS no domínio real, variáveis de ambiente sem secrets em `NEXT_PUBLIC_*`, proteção do painel Supabase e rotação imediata caso alguma chave secreta tenha sido publicada.
5. **Teste de isolamento:** realizar teste autenticado com duas contas independentes tentando ler/editar registros uma da outra (IDOR/BOLA) em cada módulo. RLS reduz o risco, mas não substitui teste real das policies em produção.
6. **Proteção contra abuso:** revisar rate limiting de login, cadastro, recuperação de senha e consultas públicas de terceiros. Não foi identificada camada própria de rate limiting no código Next; aplicar no provedor/WAF/Auth para não introduzir bloqueios frágeis dentro da aplicação.

## Limitações

- `npm audit` não retornou dados por indisponibilidade do registry.
- Build, lint e testes de integração não foram executados: o ZIP não contém `node_modules` e a instalação de dependências depende de acesso à rede.
- Não houve teste de penetração, fuzzing, teste concorrente de pagamentos, teste real de RLS nem inspeção do ambiente de produção.
- Uma auditoria estática não pode garantir ausência de todas as vulnerabilidades.

## Próximos comandos de verificação

Executar no ambiente local com rede:

```bash
npm ci
npm audit
npm audit --omit=dev
npm run lint
npx tsc --noEmit
npm run build
```

Corrigir vulnerabilidades confirmadas por advisory, evitando `npm audit fix --force` sem avaliar breaking changes. Aplicar migrations pelo fluxo controlado do projeto após backup e conferência.
