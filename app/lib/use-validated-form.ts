import { useState, type FormEvent } from "react";
import type { z } from "zod";
import { parseForm, type FieldErrors } from "./validation";

/**
 * Client-side pre-validation with the same zod schema the server uses.
 * Server errors (actionData) still win after submission; editing a field clears its error.
 */
export function useValidatedForm(schema: z.ZodTypeAny, serverErrors?: FieldErrors) {
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const [dirty, setDirty] = useState<Set<string>>(new Set());

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const res = parseForm(schema, new FormData(e.currentTarget));
    if (!res.ok) {
      e.preventDefault();
      setClientErrors(res.errors);
      const first = Object.keys(res.errors)[0];
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    } else {
      setClientErrors(null);
      setDirty(new Set());
    }
  };
  const onChange = (e: FormEvent<HTMLFormElement>) => {
    const name = (e.target as HTMLInputElement).name;
    if (name) setDirty((d) => new Set(d).add(name));
  };
  const merged = { ...(serverErrors ?? {}), ...(clientErrors ?? {}) } as FieldErrors;
  for (const k of dirty) delete merged[k];
  return { errors: merged, formProps: { onSubmit, onChange, noValidate: true } };
}
