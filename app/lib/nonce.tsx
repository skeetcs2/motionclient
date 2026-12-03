import { createContext, useContext } from "react";

const NonceContext = createContext<string | undefined>(undefined);
export const NonceProvider = NonceContext.Provider;
/** Per-response CSP nonce (server only; browsers hide it from the DOM after load). */
export const useNonce = () => useContext(NonceContext);
