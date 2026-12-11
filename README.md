# RentControl

Aplicação web para gestão de aluguéis construída com Next.js (App Router), React, TypeScript e Tailwind CSS, com autenticação e dados via Supabase.

A interface segue a identidade **Executive Premium**: navy `#070F18`, dourado `#81663B` e superfícies claras `#F9F9F9`, com contraste AA. A navegação é **horizontal, no header**.

## Pré-requisitos

- Node.js (LTS recomendado)
- npm

## Configuração local

1. Instale as dependências no diretório do projeto:

   ```bash
   npm.cmd install
   ```

   > No Windows/PowerShell, prefira `npm.cmd` (evita bloqueios de execução do `npm.ps1`).

2. Crie um arquivo `.env.local` a partir de `.env.example` e preencha as variáveis de ambiente:

   ```bash
   copy .env.example .env.local
   ```

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_APP_URL`

   `NEXT_PUBLIC_APP_URL` é **obrigatória**: é a única origem confiável usada para montar o link de confirmação de e-mail no cadastro. No desenvolvimento, use `http://localhost:3000`; em produção, use `https`. Sem essa variável, o cadastro retorna uma mensagem de erro amigável em vez de concluir.

   Não versione segredos reais. Arquivos `.env` e `.env*.local` já estão ignorados pelo Git.

## Scripts disponíveis

- `npm.cmd run dev` — inicia o servidor de desenvolvimento
- `npm.cmd run lint` — executa a verificação de lint (ESLint)
- `npm.cmd run build` — gera o build de produção
- `npm.cmd run start` — inicia o servidor com o build de produção

## Desenvolvimento

Após iniciar o servidor:

```bash
npm.cmd run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

## Autenticação e cadastro público

A aplicação usa Supabase Auth (`@supabase/ssr`):

- **Cadastro público** (`/cadastro`): nome, e-mail, telefone (opcional), senha, confirmação de senha e aceite dos termos. A confirmação da conta é feita por e-mail via Supabase Auth, com link montado a partir de `NEXT_PUBLIC_APP_URL`.
- **Termos e privacidade**: páginas `/termos` e `/privacidade`, com texto **provisório** identificado como tal no próprio conteúdo.
- **Login** com e-mail e senha (`/login`).
- **Recuperação e redefinição de senha** (`/recuperar-senha`, `/auth/callback` → `/redefinir-senha`).
- **Logout** a partir da área interna.
- **Proteção de páginas internas** com redirecionamento para login quando não autenticado.
- **Sessão persistente** com atualização/refresh de cookies no fluxo do Next.js.
- **Redirecionamento pós-login** para o destino interno solicitado (quando seguro) ou para `/dashboard`.

O formulário de cadastro **nunca aceita `role`**. Novos perfis herdam `role='admin'` a partir do banco (default da coluna), mas nenhuma autorização no código brancha nesse valor — o isolamento de dados entre usuários é feito por **RLS** no Supabase.

> Observação: no projeto Supabase, as URLs de redirecionamento permitidas precisam incluir o callback da aplicação (por exemplo, `http://localhost:3000/auth/callback` e o domínio de produção correspondente) para que as confirmações e fluxos de senha funcionem corretamente. O domínio de produção não está fixado nesta documentação.

## Navegação e módulos implementados

A navegação horizontal do header (`src/lib/navigation.ts`) dá acesso aos módulos abaixo, todos com dados reais do Supabase:

- **Dashboard** (`/dashboard`)
- **Imóveis** (`/imoveis`), **Proprietários** (`/proprietarios`), **Inquilinos** (`/inquilinos`) e **Contratos** (`/contratos`): cadastros-base com listagem, busca/filtro e operações de criação, detalhe, edição e exclusão.
- **Cobranças** (`/cobrancas`): geração por competência, registro manual de pagamentos e detalhe com saldo/status calculados dinamicamente pela visão `rent_charges_with_status`.
- **Pagamentos** (`/pagamentos`): leitura dos pagamentos por período (`loadPayments`).
- **Receitas** (`/receitas`) e **Despesas** (`/despesas`): lançamentos financeiros do modelo real.
- **Relatórios** (`/relatorios`): filtros e exportação CSV via `/relatorios/exportar`.
- **Configurações** (`/configuracoes`): conta, perfil, PIX e template — restritos às colunas reais de `settings`. As preferências de interface ficam no navegador.

Não há dados fictícios: os módulos leem e escrevem no modelo real do Supabase, respeitando o modelo e as restrições/RLS.

### Cobranças e pagamentos manuais

- **Geração por competência** (`/cobrancas`): selecione o mês (`AAAA-MM`) e o sistema cria as cobranças faltantes para contratos ativos vigentes, sem duplicar as já existentes (proteção por restrição única). O vencimento é calculado pelo dia de vencimento do contrato, ajustado ao último dia do mês quando necessário.
- **Registro manual de pagamentos** (detalhe da cobrança): informe valor, data, método (PIX, Dinheiro, Transferência, Outras) e, opcionalmente, observações. O servidor valida o valor contra o saldo e os totais/status são recalculados dinamicamente.

**Não há** Open Finance, APIs bancárias ou pagas, conciliação automática, mensalidades, cobrança recorrente nem PIX automático. Todos os pagamentos são registrados manualmente pelo usuário autenticado.

### Dashboard

O dashboard sauda o usuário pelo `full_name` real de `profiles` e apresenta KPIs e gráficos com filtro de período, sobre o hero `public/images/dashboard-hero.png`.

A leitura é resiliente: se um indicador individual falhar, ele exibe **"Indicador indisponível"** sem zerar ou derrubar os demais. Dado vazio é tratado como estado vazio, não como erro. Detalhes técnicos de falhas ficam apenas no log estruturado do servidor, não na interface.

## Banco de dados e migrations

As 7 migrations em `supabase/migrations/` (`0001`–`0007`) **já foram aplicadas manualmente pelo usuário no Supabase**, fora da aplicação, com documentação em `docs/database-migrations-t3.md`.

A aplicação não executa SQL remoto, não reaplica migrations e não alterou schema nem RLS. Nenhuma data, ordem de execução ou detalhe operacional dessa aplicação é registrado aqui — essas informações não estão disponíveis no projeto.

## Estrutura principal

- `src/app/` — rotas e layouts (App Router), incluindo os grupos `(app)` e `(auth)`
- `src/app/(app)/` — dashboard e módulos protegidos (imóveis, proprietários, inquilinos, contratos, cobranças, pagamentos, receitas, despesas, relatórios e configurações)
- `src/app/(auth)/` — cadastro, login, recuperação/redefinição de senha, termos e privacidade
- `src/app/globals.css` — tema global e tokens de estilo (Executive Premium)
- `src/components/layout/` — shell da aplicação (`app-shell.tsx` e `header.tsx`, com a navegação horizontal)
- `src/components/domain/` — componentes compartilhados dos cadastros (ex.: cabeçalho e badge de status)
- `src/lib/navigation.ts` — definição dos grupos e itens de navegação
- `src/lib/supabase/` — clientes Supabase (browser/server) e utilitários de sessão
- `src/lib/auth/` — utilitários de autenticação (ex.: sanitização de redirecionamento)
- `src/lib/domain/` — tipos e rótulos de domínio (status/labels)
- `src/lib/format/` — formatação/utilitários pt-BR (moeda, datas, texto)
- `src/proxy.ts` — atualização de sessão/cookies e proteção/redirecionamento de rotas
- `public/images/dashboard-hero.png` — imagem de destaque do dashboard
- `.env.example` — modelo de variáveis de ambiente (placeholders, sem segredos)

## Validação

A validação final foi executada com sucesso:

- `tsc --noEmit`
- `eslint .`
- `next build` — 40 páginas geradas

## Observações

- Interface em pt-BR, com identidade Executive Premium e contraste AA.
- Os termos e a privacidade estão em texto provisório, sinalizado no próprio conteúdo.
- As integrações bancárias/Open Finance/PIX automatizado/WhatsApp, conciliação automática e cobrança recorrente automática não fazem parte deste estado do produto.
- Histórico de alterações e versões está em `changelog.md`.

## Geração de contrato e carnê de aluguel

A versão inclui geração de documentos para impressão a partir dos dados do contrato:

- **Gerar contrato PDF**: abre o contrato preenchido com locador, locatário, imóvel, valor, vigência, vencimento e parâmetros documentais. Use `Imprimir / Salvar em PDF` no navegador para exportar.
- **Gerar carnê**: cria os recibos mensais do período contratual, com duas vias por competência e a ilustração original do modelo de carnê.
- Os campos complementares são armazenados em `document_data` nas tabelas `property_owners`, `tenants` e `contracts`.

### Migration obrigatória

Antes de usar a geração de documentos em um ambiente Supabase, aplique `supabase/migrations/0008_document_generation_fields.sql` no banco. A migration adiciona somente colunas JSONB com `{}` como padrão e preserva os registros existentes.

### Observações

- A geração do carnê não cria pagamentos nem marca cobranças como pagas.
- Contratos sem data final geram 12 competências no carnê.
- O documento é preparado para impressão pelo navegador; selecione **Salvar como PDF** na janela de impressão.
- Os dados documentais complementares devem ser preenchidos nos cadastros de proprietários, inquilinos e contratos antes de emitir o contrato definitivo.
- O texto das cláusulas foi transcrito do modelo fornecido; divergências internas do modelo original devem ser revisadas pelas partes e por assessoria jurídica antes de assinar.


### Proprietários pessoa física e jurídica

O cadastro de proprietários aceita pessoa física (CPF) e pessoa jurídica (CNPJ). Para empresas, o CNPJ pode ser consultado pela BrasilAPI (`/api/cnpj/v1/{cnpj}`) para sugerir razão social, endereço e contatos; os dados retornados devem ser conferidos pelo usuário antes de salvar. A consulta depende de conexão e disponibilidade do serviço externo; o preenchimento manual continua disponível. O tipo de pessoa e o endereço empresarial são armazenados em `property_owners.document_data`, sem exigir nova migration.

## Deploy no Cloudflare

O projeto usa o adaptador [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare) e roda como Worker (com assets estáticos). O `@cloudflare/next-on-pages` está descontinuado e não é usado.

### Pelo painel (Workers Builds, conectado ao GitHub)

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → importar o repositório do GitHub.
2. **Build command:** `npx opennextjs-cloudflare build`
3. **Deploy command:** `npx wrangler deploy`
4. **Variáveis de build** (obrigatórias, são embutidas no build):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_APP_URL` (URL final em `https`, por exemplo `https://rentcontrol.<conta>.workers.dev` ou o domínio próprio)
5. No Supabase, em **Authentication → URL Configuration**, adicione `<NEXT_PUBLIC_APP_URL>/auth/callback` às Redirect URLs.

### Pela linha de comando

```bash
npm run preview   # build + execução local no runtime do Cloudflare
npm run deploy    # build + deploy (precisa de `wrangler login`)
```

Para testar localmente com variáveis, copie `.dev.vars.example` para `.dev.vars` e preencha.

### Observações

- `cacheComponents` e `partialPrefetching` foram desativados porque o Cache Components ainda não é totalmente suportado no Cloudflare. O projeto não usa `"use cache"`, e o `export const instant = false` das páginas foi removido por depender dessa opção.
- O `src/proxy.ts` (Node.js middleware do Next 16) roda no Cloudflare por suporte **experimental** do adaptador. Foi testado localmente (redirecionamento de rotas protegidas e rotas públicas), mas vale conferir login/cadastro/recuperação de senha após o primeiro deploy.
