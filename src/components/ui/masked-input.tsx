"use client";

import type { ChangeEvent, InputHTMLAttributes, JSX } from "react";

import { useState } from "react";

import { applyMask, type MaskKind } from "@/lib/format/masks";

type MaskedInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "onChange" | "value"> & {
  mask: MaskKind;
  defaultValue?: string | null;
  /** Chamado a cada digitação com o valor já mascarado. */
  onValueChange?: (masked: string) => void;
};

const INPUT_MODE: Record<MaskKind, "numeric" | "tel"> = { cpfcnpj: "numeric", cep: "numeric", phone: "tel" };

export function MaskedInput({ mask, defaultValue, onValueChange, ...rest }: MaskedInputProps): JSX.Element {
  const [value, setValue] = useState(() => applyMask(mask, defaultValue ?? ""));

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    const masked = applyMask(mask, event.target.value);
    setValue(masked);
    onValueChange?.(masked);
  }

  return <input {...rest} value={value} onChange={handleChange} inputMode={INPUT_MODE[mask]} autoComplete="off" />;
}
