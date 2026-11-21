import type { JSX } from "react";

import type {
  ContractStatus,
  PropertyStatus,
  RentChargeComputedStatus,
  TenantStatus,
} from "@/lib/domain/types";

import {
  getContractStatusLabel,
  getPropertyStatusLabel,
  getRentChargeStatusLabel,
  getStatusTone,
  getTenantStatusLabel,
} from "@/lib/domain/labels";

type StatusBadgeProps =
  | { kind: "tenant"; status: TenantStatus }
  | { kind: "property"; status: PropertyStatus }
  | { kind: "contract"; status: ContractStatus }
  | { kind: "charge"; status: RentChargeComputedStatus };

export function StatusBadge(props: StatusBadgeProps): JSX.Element {
  const label =
    props.kind === "tenant"
      ? getTenantStatusLabel(props.status)
      : props.kind === "property"
        ? getPropertyStatusLabel(props.status)
        : props.kind === "contract"
          ? getContractStatusLabel(props.status)
          : getRentChargeStatusLabel(props.status);
  const tone = getStatusTone(props.status);
  const toneClass =
    tone === "success"
      ? "border-success/30 bg-success/10 text-success"
      : tone === "warning"
        ? "border-warning/30 bg-warning/10 text-warning"
        : tone === "danger"
          ? "border-danger/30 bg-danger/10 text-danger"
          : tone === "accent"
            ? "border-accent/30 bg-accent-soft text-accent"
            : "border-border-subtle bg-surface-elevated/60 text-muted";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${toneClass}`}
    >
      {label}
    </span>
  );
}
