# RentControl — T3: Migrations SQL e segurança (preparação local)

## Status e escopo

- **Tarefa:** T3 — preparação local de migrations SQL + documentação (revisão final local, pré-aplicação).
- **Execução remota pelo app:** **nenhuma**. O aplicativo nunca executou SQL remoto; as 7 migrations `0001`–`0007` **já foram aplicadas manualmente no Supabase pelo usuário**, fora do app, conforme confirmado pelo próprio usuário.
- **Aplicação:** **concluída pelo usuário** (`0001`–`0007`), manualmente e fora do aplicativo. Não há aplicação pendente. O app não reaplica migrations nem alterou schema/RLS nesta reformulação.
- **Fora de escopo (T4+):** UI/fluxos de autenticação, CRUDs, lógica de geração de cobranças no app, relatórios, e qualquer implementação de aplicação além dos artefatos desta etapa.
- **Artefatos preservados:** T1–T5 e `.opencode/` preservados. `.env.local` não alterado. **P5/P6 não alterados.**
- **Estado das correções locais (confirmado):** **P1** — `DROP POLICY IF EXISTS` antes de cada `CREATE POLICY` e `DROP TRIGGER IF EXISTS` antes dos triggers sem proteção prévia correspondente (semântica preservada); **P2** — policies de `0002`/`0003` padronizadas com `(select auth.uid())`, sem alterar lógica de isolamento; **P3** — view `rent_charges_with_status` declarada com `WITH (security_invoker = true)`, com corpo/semântica preservados.
- **P4 (esta atualização documental):** reexecução/idempotência, privilégios para função/trigger em `auth.users`, verificação de segurança da view e procedimento de erro/recuperação.
- **Transacionalidade:** cada migration `0001`–`0007` possui `BEGIN;` e `COMMIT;` explícitos (confirmado).

## Decisões aprovadas refletidas

- **Migrations (Opção A):** SQL versionado em `supabase/migrations/` com passos para aplicação manual no SQL Editor.
- **Cobranças/parcelas (`rent_charges`):** status **dinâmico** (não armazenado como fonte de verdade). Atrasado se vencido e saldo > 0; parcial se pagamento parcial; se vencido com saldo parcial, deve ser indicado como atrasado visualmente na UI. **1 cobrança por contrato + competência (`AAAA-MM`)** com proteção contra duplicidade (`UNIQUE`). Geração automática (futura, T6) deve usar valor/vencimento do contrato e respeitar a unicidade. Pagamentos parciais e múltiplos suportados.
- **Dashboard (semântica):** Previsto por **vencimento** (`due_date`); Recebido por **data do pagamento registrado** (`payments.paid_at`); Atrasado = vencidas com saldo pendente.
- **Auth:** login + recuperação de senha + **cadastro público** em `/cadastro` (nome, e-mail, telefone opcional, senha, confirmação, aceite de termos; confirmação por e-mail via Supabase Auth). Bootstrap de perfil suportado por função/trigger segura no banco. Novos perfis herdam o default do banco (`role='admin'`), mas nenhuma autorização no código brancha nisso — isolamento é por RLS.
- **UI/locale (referência para consumo futuro):** pt-BR, BRL (R$), datas formato BR.
- **Segurança:** isolamento por usuário via `auth.uid()`/`(select auth.uid())` conforme aplicável nas policies, RLS habilitado em todas as tabelas de `public`, sem `service_role` no frontend, sem tabelas desprotegidas e sem políticas permissivas injustificadas. Em `0002`/`0003` as policies usam `(select auth.uid())` (P2) sem alteração da lógica de isolamento.

## Ordem das migrations e o que cada uma faz

Aplicar em ordem sequencial e determinística: **0001 → 0002 → 0003 → 0004 → 0005 → 0006 → 0007**. Não aplicar fora de ordem, em paralelo, nem pular arquivos.

1. **`0001_extensions_and_foundation.sql`**
   - Habilita extensão `pgcrypto` (UUIDs com `gen_random_uuid()`).
   - Cria função compartilhada `public.set_updated_at()` (trigger `BEFORE UPDATE`) para manter `updated_at` automático.

2. **`0002_profiles_auth_bootstrap_and_settings.sql`**
   - Cria `public.profiles` (1:1 com `auth.users`, PK/FK `id -> auth.users(id)`), com campos administrativos básicos, `role` controlado (`admin|manager`), timestamps e trigger de `updated_at`.
   - Habilita RLS de perfil próprio (SELECT/UPDATE/DELETE com `id = (select auth.uid())`), **sem policy de INSERT direto pelo cliente** (linhas criadas pelo trigger bootstrap/admin seguro).
   - Cria função/trigger `prevent_profile_privilege_changes()` para bloquear autoelevação/alteração de `role`/`is_active` por usuários autenticados (contextos administrativos sem `auth.uid()`, ex.: SQL Editor, podem gerenciar).
   - Cria função `public.handle_new_user()` como `SECURITY DEFINER` com `search_path` seguro (`public, auth, pg_temp`) e trigger `AFTER INSERT` em `auth.users` (`on_auth_user_created`) para criar/atualizar perfil automaticamente (bootstrap de perfil; hoje também atendido pelo cadastro público em `/cadastro`).
   - Revoga execução da função de bootstrap para `public/anon/authenticated`.
   - Cria `public.settings` (por usuário, `UNIQUE(user_id)`), incluindo `pix_key`, `pix_receiver_name`, `whatsapp_message_template` para suporte futuro a cobrança (T8), com RLS por dono (policies com `(select auth.uid())`).
   - **P1:** inclui guards de idempotência (`DROP POLICY IF EXISTS` / `DROP TRIGGER IF EXISTS`) antes dos objetos nomeados correspondentes, preservando semântica.

3. **`0003_core_parties_and_properties.sql`**
   - Cria entidades centrais por usuário: `property_owners` (proprietários, incluídos conforme necessidade), `tenants` (inquilinos, com telefone para WhatsApp futuro, status controlado) e `properties` (imóveis, status controlado, vínculo opcional a proprietário).
   - Adiciona FKs, checks básicos, índices (incluindo `user_id`, status, FKs/buscas) e triggers de `updated_at`.
   - Habilita RLS em todas e políticas restritas ao dono; políticas de insert/update em `properties` validam que `property_owner_id` (quando informado) pertence ao mesmo usuário. Policies padronizadas com `(select auth.uid())` (P2), sem alterar lógica de isolamento. **P1** aplicado.

4. **`0004_contracts.sql`**
   - Cria `public.contracts` vinculando imóvel e inquilino (e contexto de proprietário via imóvel), com `rent_amount NUMERIC(12,2)`, `due_day` (1–31), datas, status controlado e timestamps.
   - Define checks (`rent_amount >= 0`, datas coerentes), índices e trigger de `updated_at`.
   - Habilita RLS e garante que `property_id`/`tenant_id` referenciados pertencem ao usuário autenticado conforme policies definidas. **P1** aplicado.

5. **`0005_financial_categories_expenses_and_revenues.sql`**
   - Cria `public.financial_categories` (tipo `expense|revenue`, por usuário, unicidade por usuário+tipo+nome).
   - Cria `public.expenses` (despesas) e `public.revenues` (receitas) como tabelas distintas, com `amount NUMERIC(12,2) > 0`, datas, status controlado, vínculos opcionais (categoria/imóvel/contrato), índices e timestamps.
   - Habilita RLS em todas e valida nas políticas que vínculos opcionais pertencem ao mesmo usuário e que a categoria é do tipo correto. **P1** aplicado.

6. **`0006_rent_charges_payments_and_dynamic_status.sql`**
   - Cria `public.rent_charges` (cobranças/parcelas) com `competence` no formato `AAAA-MM`, `due_date`, `amount NUMERIC(12,2)`, **unicidade `(contract_id, competence)`** e FKs/índices. **Sem coluna de status persistido**.
   - Cria `public.payments` com `amount NUMERIC(12,2) > 0`, `paid_at` (timestamptz, data de pagamento registrado), vínculo à cobrança; suporta **múltiplos pagamentos parciais** por cobrança.
   - Habilita RLS em ambas com verificação de propriedade encadeada (cobrança/pagamento pertencem ao usuário e ao contrato/cobrança do usuário).
   - Cria view `public.rent_charges_with_status` declarada explicitamente com `WITH (security_invoker = true)` (**P3**, PostgreSQL 15+/Supabase), derivando: `total_paid`, `balance`, `is_paid`, `is_partial`, `is_overdue` e `computed_status` (`open|partial|overdue|partial_overdue|paid`) a partir de `due_date`, `amount` e soma de pagamentos (fonte de verdade dinâmica). **P1** aplicado.

7. **`0007_audit_logs_and_triggers.sql`**
   - Cria `public.audit_logs` (histórico de alterações) com `user_id`, `table_name`, `record_id`, `action` controlada, `old_data/new_data` (`jsonb`), `changed_by`, timestamps e índices.
   - Habilita RLS com política **apenas de SELECT** para o dono (`user_id = auth.uid()` na policy conforme migration atual); não cria políticas de insert/update/delete para usuários (evita escrita direta indevida).
   - Cria função `public.log_audit_event()` como `SECURITY DEFINER` com `search_path` seguro e revogação de execução; insere registros de auditoria com escopo do dono.
   - Anexa triggers de auditoria (`AFTER INSERT/UPDATE/DELETE`) nas tabelas-chave: `profiles`, `settings`, `property_owners`, `tenants`, `properties`, `contracts`, `financial_categories`, `expenses`, `revenues`, `rent_charges`, `payments`. **P1** aplicado (incluindo drop antes de `trg_audit_logs_set_updated_at`, mantendo drops `trg_audit_*`).

## Estrutura do banco e relacionamentos

### Entidades solicitadas (mapeamento)

- **Usuários/perfis administrativos:** `profiles` (1:1 `auth.users`).
- **Imóveis:** `properties`.
- **Inquilinos:** `tenants`.
- **Proprietários (se necessário):** `property_owners` (incluída e vinculável a `properties`).
- **Contratos de aluguel:** `contracts`.
- **Pagamentos e parcelas/cobranças mensais:** `rent_charges` (parcelas/cobranças) e `payments` (pagamentos, parciais/múltiplos).
- **Despesas e receitas:** `expenses` e `revenues` (tabelas distintas, modelagem explícita).
- **Categorias financeiras:** `financial_categories`.
- **Configurações:** `settings` (por usuário).
- **Histórico de alterações:** `audit_logs` (com triggers/funções de auditoria).

### Relacionamentos principais (alto nível)

- `profiles (1)` —< `settings (1)` (único por usuário)
- `profiles (1)` —< `property_owners (*)`
- `profiles (1)` —< `tenants (*)`
- `profiles (1)` —< `properties (*)` —> `property_owners (0..1)`
- `profiles (1)` —< `contracts (*)` —> `properties (1)` e `tenants (1)`
- `profiles (1)` —< `financial_categories (*)`
- `profiles (1)` —< `expenses (*)` (opcional: categoria/imóvel/contrato)
- `profiles (1)` —< `revenues (*)` (opcional: categoria/imóvel/contrato)
- `profiles (1)` —< `rent_charges (*)` —> `contracts (1)`; **`UNIQUE(contract_id, competence)`**
- `profiles (1)` —< `payments (*)` —> `rent_charges (1)`; **N pagamentos por cobrança**
- `profiles (1)` —< `audit_logs (*)` (registro de alterações das tabelas auditadas)

### Convenções de integridade e tipos

- **Chaves:** PKs UUID (`gen_random_uuid()` quando aplicável) e FKs UUID coerentes.
- **Valores monetários:** `NUMERIC(12,2)` (nunca `float`).
- **Timestamps:** `created_at` e `updated_at` (`timestamptz`, defaults) com atualização automática via trigger `set_updated_at()` nas tabelas criadas.
- **Status/tipos controlados:** `CHECK` constraints/enums lógicos explícitos (ex.: status de imóvel/inquilino/contrato, tipo de categoria, ação de auditoria, formato de competência).
- **Índices:** em `user_id`, FKs e colunas de busca/consulta (`contract_id`, competência, datas, status) para suportar filtros e isolamento por usuário.

### Modelo de cobrança e status dinâmico

- **Unicidade:** `rent_charges.contract_id + competence` evita cobrança duplicada por contrato/mês.
- **Status não persistido:** o estado de pagamento é derivado em consulta (`rent_charges_with_status`) a partir de `due_date` (date), `amount` e `SUM(payments.amount)`; `paid_at` é a base para “Recebido por data do pagamento registrado”.
- **Semântica de dashboard (implementada no dashboard, usando o schema):**
  - *Previsto:* por `rent_charges.due_date`.
  - *Recebido:* por `payments.paid_at` (pagamento registrado).
  - *Atrasado:* cobranças vencidas com saldo pendente (`due_date < current_date` e `balance > 0`).
- **Parcial e vencido:** `computed_status` diferencia `partial` e `partial_overdue`; a UI deve indicar atraso visualmente mesmo quando houver pagamento parcial e saldo pendente após vencimento.

## Segurança e RLS

### Princípios aplicados

- **RLS habilitado** em todas as tabelas criadas em `public`: `profiles`, `settings`, `property_owners`, `tenants`, `properties`, `contracts`, `financial_categories`, `expenses`, `revenues`, `rent_charges`, `payments`, `audit_logs`.
- **Isolamento por usuário:** políticas baseadas em `auth.uid()`/`(select auth.uid())` conforme definidas (normalmente via `user_id`, ou `id` em `profiles`), com validação de vínculos dependentes pertencentes ao mesmo usuário.
- **Sem insert direto de `profiles` pelo cliente autenticado:** não há policy `profiles_insert_own`; linhas de perfil são criadas apenas pelo trigger bootstrap `handle_new_user()` em `auth.users` (ou procedimento administrativo seguro).
- **Proteção contra autoelevação de privilégios em `profiles`:** trigger/função `prevent_profile_privilege_changes()` bloqueia alterações de `role` e `is_active` quando `auth.uid()` não é nulo (usuários autenticados); contextos administrativos sem `auth.uid()` (ex.: SQL Editor/service context) permanecem aptos a gerenciar perfis.
- **Sem políticas permissivas injustificadas:** não há `USING (true)`/`WITH CHECK (true)` para usuários autenticados/anônimos.
- **Validação de vínculos dependentes:** inserts/updates verificam que registros relacionados (ex.: imóvel/inquilino/contrato/categoria/cobrança) pertencem ao mesmo usuário autenticado conforme policies definidas, reduzindo risco de referência cruzada indevida.
- **P2 (0002/0003):** policies usam `(select auth.uid())` para avaliação consistente, sem alterar a lógica de isolamento.
- **`service_role` não usado no frontend:** o schema/políticas assumem cliente com contexto de usuário; qualquer uso administrativo futuro deve ser server-side e explicitamente controlado (fora do escopo desta etapa).

### Funções utilitárias, de guarda e `SECURITY DEFINER` (uso justificado e controlado)

- **`public.handle_new_user()`**: cria/atualiza `profiles` no bootstrap de `auth.users` (trigger). Definida como `SECURITY DEFINER` com `search_path = public, auth, pg_temp`; execução revogada de `public/anon/authenticated`. Mantém a criação segura de perfis, inclusive no cadastro público em `/cadastro`.
- **`public.prevent_profile_privilege_changes()`**: função/trigger de guarda em `profiles` que impede usuários autenticados de alterar o próprio `role`/`is_active`; permite ajustes administrativos em contextos sem `auth.uid()`.
- **`public.log_audit_event()`**: insere em `audit_logs` a partir de triggers nas tabelas de negócio. `SECURITY DEFINER` com `search_path` seguro e execução revogada; permite trilha de auditoria sem conceder insert/update/delete direto em `audit_logs` aos usuários.
- **`public.set_updated_at()`**: função utilitária de trigger para `updated_at` (não requer privilégios elevados além do contexto de trigger; mantida simples e explícita).

### Bootstrap de perfil e cadastro público

1. O cadastro público em `/cadastro` cria usuários no Supabase Auth com confirmação por e-mail; o link de confirmação usa a env var `NEXT_PUBLIC_APP_URL` (obrigatória, única origem confiável).
2. O trigger `on_auth_user_created` em `auth.users` executa `public.handle_new_user()` e cria a linha correspondente em `public.profiles`, com `role` herdado do default do banco.
3. O callback `/auth/callback` preenche `full_name`/`phone` em colunas nulas/vazias; falha secundária gera log estruturado sem PII e não bloqueia o login.
4. O formulário nunca aceita campo de `role`; nenhuma autorização no código brancha nesse valor — o isolamento entre contas é feito por RLS. A criação administrativa direta em SQL Editor continua disponível como procedimento operacional fora do app.

## 1. Reexecução e idempotência (P1/P4)

- **Ordem obrigatória:** executar/aplicar apenas na sequência **`0001` → `0002` → `0003` → `0004` → `0005` → `0006` → `0007`**, um arquivo por vez, sem paralelismo e sem pular etapas.
- **Não reaplicar migrations já executadas sem verificar o estado do banco:** antes de qualquer nova tentativa, confirmar quais arquivos foram concluídos com sucesso, quais objetos existem e se o ambiente já contém alterações parciais ou divergentes. Evite “reexecutar por garantia”.
- **`DROP IF EXISTS` não torna toda a migration automaticamente segura para reexecução:** os guards (`DROP POLICY IF EXISTS`, `DROP TRIGGER IF EXISTS`, além de padrões como `IF NOT EXISTS`/`CREATE OR REPLACE` onde aplicável) reduzem conflitos para objetos nomeados específicos, **mas não garantem** que o arquivo inteiro seja idempotente em todos os estados (ex.: efeitos colaterais, dependências, dados, estado parcial prévio, diferenças de ambiente/permissão, ou comandos que não são reexecutáveis de forma neutra).
- **Conferir estado antes de qualquer tentativa:** inspecionar tabelas, constraints, policies, triggers, funções e view (consultas de verificação abaixo e/ou inspeção no painel), registrar o estado atual e executar somente a ação estritamente necessária e autorizada.
- **Cada migration é transacional (`BEGIN; ... COMMIT;`):** um erro tende a causar rollback do arquivo em execução, mas o estado global permanece no ponto do último arquivo concluído com sucesso — confirmar sempre. (Todas as sete migrations `0001`–`0007` possuem `BEGIN;` e `COMMIT;` explícitos, confirmado.)

## 2. Privilégios para o trigger em `auth.users` (0002)

- **Objetos envolvidos (0002):** função `public.handle_new_user()` definida como **`SECURITY DEFINER`** com `search_path` seguro (`public, auth, pg_temp`), `REVOKE` de execução para `public/anon/authenticated`, e trigger `on_auth_user_created` (`AFTER INSERT` em `auth.users`) que executa essa função para bootstrap de `public.profiles`.
- **Privilégios necessários (operacional):** a criação/substituição da função `SECURITY DEFINER`, a aplicação de `REVOKE` conforme o script e a criação do trigger em `auth.users` (schema `auth`) exigem **privilégios administrativos suficientes no banco do projeto Supabase**, no contexto autorizado de execução (tipicamente **Supabase SQL Editor** com papel privilegiado do projeto, conforme modelo de permissões do ambiente). O papel utilizado deve ter permissão para criar objetos/funções/triggers previstos pelo script nos schemas/tabelas envolvidos.
- **Falha de permissão exige interrupção e diagnóstico:** se ocorrer erro de permissão (ex.: ao criar função `SECURITY DEFINER`, revogar privilégios ou criar trigger em `auth.users`), **interromper imediatamente** a aplicação, não executar migrations seguintes e não repetir o arquivo cegamente. Registrar o erro, identificar o comando/etapa afetada e diagnosticar a causa (papel utilizado, permissões no schema `auth`/tabela `auth.users`, ambiente incorreto, divergência de estado).
- **Não recomendar concessões indiscriminadas de privilégios:** **não** conceder permissões amplas/genéricas (ex.: privilégios excessivos em `auth`, `public` ou papéis globais) como “correção rápida”. Qualquer ajuste de acesso deve ser o **mínimo necessário**, revisado, autorizado explicitamente e alinhado às políticas de segurança do projeto/ambiente.

## 3. Segurança da view `rent_charges_with_status` (P3)

- A view é declarada explicitamente com `WITH (security_invoker = true)` em `0006` (compatível com PostgreSQL 15+/Supabase), preservando semântica de cálculo/status dinâmico.
- Com *security invoker*, a view é avaliada com a identidade/privilégios do **chamador** (não do owner da view). As consultas devem **respeitar as permissões e as políticas RLS das tabelas-base** acessadas pela view (ex.: `public.rent_charges`, `public.payments`), além de quaisquer grants aplicáveis ao papel consultante.
- A existência da view não substitui/dispensa RLS das tabelas-base; resultados e acesso dependem do contexto autenticado e das policies vigentes.

**Consulta para verificar a opção `security_invoker` nas propriedades da view:**

```sql
select
  n.nspname as schema_name,
  c.relname as view_name,
  c.relkind,
  c.reloptions
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'rent_charges_with_status';
-- Esperado (quando disponível/aplicado): reloptions contendo security_invoker=true
```

## 4. Procedimento de erro e recuperação (P4)

- **Parar no primeiro erro:** interromper a execução imediatamente ao detectar falha em qualquer migration/comando.
- **Registrar evidências:** anotar a **migration** (arquivo), **mensagem de erro** completa, **etapa/comando/objeto** afetado (quando identificável), horário, ambiente e quais migrations já concluíram com sucesso.
- **Não executar as migrations seguintes:** não prosseguir para o próximo arquivo enquanto o estado não estiver compreendido e validado.
- **Não reaplicar cegamente o arquivo:** não repetir o mesmo script (nem anteriores) automaticamente; primeiro entender a causa e o estado real do banco.
- **Verificar se houve rollback:** confirmar se as alterações do arquivo com erro foram revertidas (migrations transacionais com **`BEGIN/COMMIT`**) ou se há estado parcial/divergente; inspecionar objetos/dados conforme necessário.
- **Diagnosticar e corrigir somente com autorização:** identificar causa raiz (ordem/dependência, conflito de objeto, permissão insuficiente, ambiente incorreto, etc.). Qualquer correção em migrations/scripts ou ajuste operacional sensível deve ser proposta, revisada e **executada apenas com autorização explícita**.
- **Retomar apenas após verificar o estado do banco:** depois da correção autorizada, validar o estado atual, aplicar somente o passo estritamente necessário (evitando reexecuções indevidas), revalidar com as consultas de verificação e só então continuar a sequência restante, se aplicável.
- **Não contornar controles de segurança:** em especial, não aplicar concessões indiscriminadas de privilégios para “destravar” falhas (ver seção 2).

## Passo a passo: aplicação manual no Supabase SQL Editor (registro histórico)

> **Atenção:** as migrations `0001`–`0007` **já foram aplicadas manualmente pelo usuário** (confirmado em 2026-11-21). Esta seção é mantida apenas como registro do artefato congelado. **Não reaplicar** sem verificar antes o estado real do banco.

1. **Pré-requisitos**
   - Acesso ao projeto Supabase correto ([**`https://ldtttheozumurladxzhi.supabase.co`**](https://ldtttheozumurladxzhi.supabase.co/)).
   - Confirmar que será aplicado em ambiente adequado (dev/staging/prod) e que há janela/backup conforme política do projeto.
   - Revisar os arquivos em **`supabase/migrations/`** na ordem abaixo.
2. **Abrir o SQL Editor**
   - No painel do Supabase, acessar **SQL Editor** e criar uma nova query.
3. **Aplicar cada migration em ordem, uma por vez**
   - Copiar e executar o conteúdo de:
     1. **`0001_extensions_and_foundation.sql`**
     2. **`0002_profiles_auth_bootstrap_and_settings.sql`**
     3. **`0003_core_parties_and_properties.sql`**
     4. **`0004_contracts.sql`**
     5. **`0005_financial_categories_expenses_and_revenues.sql`**
     6. **`0006_rent_charges_payments_and_dynamic_status.sql`**
     7. **`0007_audit_logs_and_triggers.sql`**
   - Aguardar sucesso de cada arquivo antes de prosseguir para o próximo.
   - Conferir o estado do banco antes de qualquer reaplicação/tentativa adicional (ver seções 1 e 4).
   - Em caso de erro, **parar imediatamente** e seguir o procedimento de erro/recuperação (seção 4). **Não** executar arquivos seguintes.
4. **Pós-aplicação (bootstrap administrativo, se aplicável)**
   - O cadastro público em `/cadastro` cuida da criação de usuários com confirmação por e-mail.
   - Verificar/criar ajuste de **`profiles.role`** via SQL Editor, se necessário.

## Como verificar a aplicação

Executar verificações no SQL Editor (somente leitura quando possível) após a aplicação:

1. **Tabelas e view criadas**
   - Confirmar existência de: **`profiles`**, **`settings`**, **`property_owners`**, **`tenants`**, **`properties`**, **`contracts`**, **`financial_categories`**, **`expenses`**, **`revenues`**, **`rent_charges`**, **`payments`**, **`audit_logs`** e view **`rent_charges_with_status`**.
2. **RLS habilitado em todas as tabelas**
   - Consultar **`pg_class`**/**`pg_tables`** ou a UI de Table Editor/Policies para confirmar **`rowsecurity = true`** em todas as tabelas de **`public`** criadas.
3. **Políticas presentes e não permissivas**
   - Revisar políticas por tabela (SELECT/INSERT/UPDATE/DELETE conforme necessário) e garantir ausência de **`USING (true)`**/**`WITH CHECK (true)`** sem escopo de dono.
   - Confirmar que **`audit_logs`** não possui políticas de escrita para **`authenticated/anon`**.
   - Confirmar P2 em **`0002`**/**`0003`** (uso de **`(select auth.uid())`** nas policies, sem mudança de lógica de isolamento) e P1 (guards de idempotência presentes) conforme revisão do SQL versionado.
4. **Constraints e unicidade críticas**
   - Verificar **`UNIQUE(contract_id, competence)`** em **`rent_charges`** e formato de **`competence`** (**`AAAA-MM`**).
   - Verificar colunas monetárias como **`NUMERIC(12,2)`** e checks de valores positivos/não negativos conforme definido.
5. **Triggers e funções**
   - Confirmar trigger **`set_updated_at`** nas tabelas com **`updated_at`**.
   - Confirmar trigger **`on_auth_user_created`** em **`auth.users`** e função **`handle_new_user()`** com **`SECURITY DEFINER`**.
   - Confirmar triggers de auditoria nas tabelas-chave e função **`log_audit_event()`** com **`SECURITY DEFINER`** e **`search_path`** seguro.
6. **Segurança da view (P3)**
   - Verificar **`WITH (security_invoker = true)`** em **`public.rent_charges_with_status`** (consulta na seção 3).
   - Validar, em contexto autenticado apropriado, que consultas à view respeitam permissões e RLS das tabelas-base (**`rent_charges`**, **`payments`**).
7. **Smoke test lógico (ambiente de teste, com usuário autenticado)**
   - Criar registros do próprio usuário e validar que outro usuário não consegue ler/escrever (teste de isolamento RLS).
   - Inserir/atualizar/excluir em uma tabela auditada e confirmar geração de linha correspondente em **`audit_logs`** para o mesmo **`user_id`**.

## Auditoria técnica final (pré-aplicação) — correções e documentação locais (P1–P4)

- **Correções anteriores (histórico):** ajustes em **`0007`** (resolução de **`v_user_id`** em **`profiles`** na auditoria), **`0002`** (remoção de insert direto de perfil pelo cliente; guarda de privilégio/ativação) e **`0004`**–**`0006`** (reforço de **`user_id = (select auth.uid())`** em **`WITH CHECK`** de tabelas sensíveis/vínculos), conforme revisões prévias.
- **P1 (confirmado nas migrations):** **`DROP POLICY IF EXISTS`** antes de cada **`CREATE POLICY`** e **`DROP TRIGGER IF EXISTS`** antes dos triggers sem proteção prévia correspondente, preservando semântica.
- **P2 (confirmado em 0002/0003):** normalização para **`(select auth.uid())`** nas policies de **`0002`** e **`0003`**, sem alterar lógica de isolamento.
- **P3 (confirmado em 0006):** view **`rent_charges_with_status`** com **`WITH (security_invoker = true)`** explícito, corpo/semântica preservados.
- **P4 (documentação):** esta atualização acrescenta/explicita reexecução e idempotência, privilégios para função/trigger em **`auth.users`**, verificação de segurança da view e procedimento de erro/recuperação.
- **Status:** preparação local e revisão estática/documental concluídas; as migrations `0001`–`0007` **foram aplicadas manualmente pelo usuário no Supabase, fora do app** (confirmado em 2026-11-21). O aplicativo não executou SQL remoto e não alterou schema/RLS.

## Notas de implementação para T4–T10 (consumo futuro)

- **T4 (Auth):** usar clientes Supabase já integrados (**`@supabase/ssr`**, **`src/lib/supabase/server.ts`**, **`src/proxy.ts`**) e **`auth.uid()`** como identidade; login, recuperação de senha e cadastro público implementados.
- **T6 (Cobranças/pagamentos):** gerar cobranças por contrato+competência com tratamento de idempotência/duplicidade apoiado pela constraint única; registrar pagamentos parciais/múltiplos com **`paid_at`** correto; consultar **`rent_charges_with_status`** (ou lógica equivalente derivada) para status dinâmico.
- **T7 (Dashboard):** agregar previsto por **`due_date`**, recebido por **`payments.paid_at`**, atrasado por saldo pendente em cobranças vencidas.
- **T8 (PIX/WhatsApp):** usar **`settings.pix_key`**, **`settings.pix_receiver_name`**, **`settings.whatsapp_message_template`**.
- **T9 (Relatórios/CSV):** respeitar isolamento por usuário e campos monetários **`NUMERIC`**.
- **Risco operacional:** aplicar migrations fora de ordem, parcialmente ou sem verificar estado prévio pode quebrar dependências/consistência; executar sequencialmente, verificar estado e seguir o procedimento de erro/recuperação.
- **Resolvido:** aplicação das migrations no Supabase realizada manualmente pelo usuário, fora do app (confirmado em 2026-11-21). Nenhuma ação de aplicação permanece pendente neste documento.

