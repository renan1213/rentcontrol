"use client";

import type { JSX, ReactNode } from "react";

import { CheckCircle2 } from "lucide-react";
import { useActionState, useSyncExternalStore } from "react";

import type { SettingsData, SettingsFormState } from "@/app/(app)/configuracoes/actions";

import { updatePixAction, updateProfileAction, updateTemplateAction } from "@/app/(app)/configuracoes/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { getNavCompact, getNavCompactServer, setNavCompact, subscribeNavCompact } from "@/lib/ui/nav-preference-store";

const initial: SettingsFormState = { error: null, success: null };

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }): JSX.Element {
  return (
    <section className="card animate-in grid gap-6 p-5 sm:p-6 lg:grid-cols-[260px_1fr]">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

function Feedback({ state }: { state: SettingsFormState }): JSX.Element | null {
  if (state.error) return <p className="alert alert-error" role="alert">{state.error}</p>;
  if (state.success) {
    return (
      <p className="alert alert-success flex items-center gap-2" role="status">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
        {state.success}
      </p>
    );
  }
  return null;
}

export function AccountInfo({ data }: { data: SettingsData }): JSX.Element {
  const created = data.createdAt ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(data.createdAt)) : "—";
  return (
    <Section title="Dados da conta" description="Informações de acesso. O e-mail e o perfil são gerenciados pela autenticação e não podem ser alterados aqui.">
      <dl className="grid gap-4 sm:grid-cols-3">
        <div><dt className="kbd-label">E-mail de acesso</dt><dd className="mt-1 break-all text-sm text-foreground">{data.email || "—"}</dd></div>
        <div><dt className="kbd-label">Perfil</dt><dd className="mt-1 text-sm text-foreground">{data.role === "admin" ? "Administrador" : "Gestor"}</dd></div>
        <div><dt className="kbd-label">Conta criada em</dt><dd className="mt-1 text-sm text-foreground">{created}</dd></div>
      </dl>
    </Section>
  );
}

export function ProfileForm({ data }: { data: SettingsData }): JSX.Element {
  const [state, action] = useActionState(updateProfileAction, initial);
  return (
    <Section title="Dados do usuário" description="Seu nome é exibido na barra superior.">
      <form action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="full_name" className="label">Nome completo</label>
            <input id="full_name" name="full_name" maxLength={200} defaultValue={data.fullName ?? ""} className="input" autoComplete="name" />
          </div>
          <div>
            <label htmlFor="phone" className="label">Telefone</label>
            <input id="phone" name="phone" maxLength={30} defaultValue={data.phone ?? ""} className="input" autoComplete="tel" />
          </div>
        </div>
        <Feedback state={state} />
        <SubmitButton pendingLabel="Salvando...">Salvar dados</SubmitButton>
      </form>
    </Section>
  );
}

export function PixForm({ data }: { data: SettingsData }): JSX.Element {
  const [state, action] = useActionState(updatePixAction, initial);
  return (
    <Section title="Recebimento via PIX" description="Chave e nome do recebedor usados nas mensagens de cobrança. O sistema não processa pagamentos: eles são registrados manualmente.">
      <form action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pix_key" className="label">Chave PIX</label>
            <input id="pix_key" name="pix_key" maxLength={140} defaultValue={data.pixKey ?? ""} className="input" placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" />
          </div>
          <div>
            <label htmlFor="pix_receiver_name" className="label">Nome do recebedor</label>
            <input id="pix_receiver_name" name="pix_receiver_name" maxLength={140} defaultValue={data.pixReceiverName ?? ""} className="input" placeholder="Nome que aparece no PIX" />
          </div>
        </div>
        <Feedback state={state} />
        <SubmitButton pendingLabel="Salvando...">Salvar dados de PIX</SubmitButton>
      </form>
    </Section>
  );
}

export function TemplateForm({ data }: { data: SettingsData }): JSX.Element {
  const [state, action] = useActionState(updateTemplateAction, initial);
  return (
    <Section title="Mensagem de cobrança" description="Modelo usado na tela de detalhes da cobrança para copiar ou abrir no WhatsApp.">
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="whatsapp_message_template" className="label">Modelo</label>
          <textarea
            id="whatsapp_message_template"
            name="whatsapp_message_template"
            rows={7}
            maxLength={2000}
            defaultValue={data.messageTemplate ?? ""}
            className="input font-mono !text-[13px] leading-6"
            placeholder={"Olá {nome}, tudo bem?\nSegue a cobrança do aluguel de {imovel} ({competencia}) no valor de {valor}, com vencimento em {vencimento}.\nPIX: {pix}"}
          />
          <p className="hint">
            Variáveis: <code>{"{nome}"}</code>, <code>{"{imovel}"}</code>, <code>{"{competencia}"}</code>, <code>{"{valor}"}</code>, <code>{"{vencimento}"}</code>, <code>{"{saldo}"}</code>, <code>{"{pix}"}</code>, <code>{"{recebedor}"}</code>.
          </p>
        </div>
        <Feedback state={state} />
        <SubmitButton pendingLabel="Salvando...">Salvar modelo</SubmitButton>
      </form>
    </Section>
  );
}

export function InterfacePreferences(): JSX.Element {
  const compact = useSyncExternalStore(subscribeNavCompact, getNavCompact, getNavCompactServer);
  return (
    <Section title="Preferências de interface" description="Salvas apenas neste navegador, sem alterar o banco de dados.">
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border-subtle p-4 transition-colors hover:bg-surface-elevated">
        <span>
          <span className="block text-sm font-medium text-foreground">Navegação compacta</span>
          <span className="block text-xs text-muted-foreground">Mostra apenas os ícones na barra superior.</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={compact}
          onChange={(e) => setNavCompact(e.target.checked)}
          className="h-5 w-9 cursor-pointer appearance-none rounded-full bg-border transition-colors checked:bg-accent relative before:absolute before:left-0.5 before:top-0.5 before:h-4 before:w-4 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4"
        />
      </label>
    </Section>
  );
}
