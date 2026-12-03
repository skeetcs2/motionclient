import { z } from "zod";
import type { MessageKey } from "./i18n";

/** Shared by server actions (authoritative) and forms (instant feedback). Messages are i18n keys. */
export const email = z.string().trim().toLowerCase().min(1, "err.required").max(254, "err.email").email("err.email");
export const password = z
  .string()
  .min(8, "err.password")
  .max(72, "err.password")
  .regex(/[A-Za-zА-Яа-я]/, "err.password")
  .regex(/\d/, "err.password");
export const username = z.string().trim().regex(/^[A-Za-z0-9_]{3,24}$/, "err.username");

export const loginSchema = z.object({ email, password: z.string().min(1, "err.required").max(72) });
export const registerSchema = z.object({ username, email, password });
export const forgotSchema = z.object({ email });
export const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "err.passwordMatch" });

export const ticketSchema = z.object({
  category: z.enum(["payment", "account", "download", "technical", "other"]),
  subject: z.string().trim().min(3, "err.subject").max(120, "err.subject"),
  body: z.string().trim().min(1, "err.message").max(5000, "err.message"),
});
export const replySchema = z.object({ body: z.string().trim().min(1, "err.message").max(5000, "err.message") });
export const referenceSchema = z.object({
  reference: z.string().trim().transform((v) => v.replace(/^#/, "").toUpperCase()).pipe(z.string().regex(/^[A-Z0-9]{6,16}$/, "err.invalidReference")),
});

export type FieldErrors = Partial<Record<string, MessageKey>>;

export function parseForm<T extends z.ZodTypeAny>(schema: T, form: FormData):
  | { ok: true; data: z.infer<T> }
  | { ok: false; errors: FieldErrors } {
  const res = schema.safeParse(Object.fromEntries(form));
  if (res.success) return { ok: true, data: res.data };
  const errors: FieldErrors = {};
  for (const issue of res.error.issues) {
    const k = String(issue.path[0] ?? "form");
    errors[k] ??= issue.message as MessageKey;
  }
  return { ok: false, errors };
}
