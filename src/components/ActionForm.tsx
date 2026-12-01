"use client";
import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/admin/actions";
import { Flash } from "./ui";
import { useReadOnly } from "./ReadOnly";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;

/** Sunucu eylemi formu: sonucu (başarılı/hatalı) gösterir, onay isteyebilir. */
export function ActionForm({
  action, children, className, confirm, resetOnSuccess, inlineFlash = true,
}: { action: Act; children: React.ReactNode; className?: string; confirm?: string; resetOnSuccess?: boolean; inlineFlash?: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  const readOnly = useReadOnly();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (readOnly) { e.preventDefault(); return; }
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      title={readOnly ? "Salt okunur: değişiklik yetkiniz yok" : undefined}
    >
      <fieldset disabled={pending || readOnly} className={readOnly ? "contents [&_button]:opacity-40 [&_input]:opacity-60 [&_select]:opacity-60" : "contents"}>{children}</fieldset>
      {inlineFlash && state && <div className="mt-2 basis-full"><Flash msg={state} /></div>}
    </form>
  );
}
