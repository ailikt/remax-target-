"use client";
import { createContext, useContext } from "react";

const Ctx = createContext(false);
/** Broker (salt okunur) kullanıcıda tüm yönetim formları kapalıdır; sunucu da ayrıca reddeder */
export function ReadOnlyProvider({ readOnly, children }: { readOnly: boolean; children: React.ReactNode }) {
  return <Ctx.Provider value={readOnly}>{children}</Ctx.Provider>;
}
export const useReadOnly = () => useContext(Ctx);
