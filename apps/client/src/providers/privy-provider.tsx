import type { ReactNode } from "react";
import { PrivyProvider as PrivyProviderSDK } from "@privy-io/react-auth";

interface PrivyProviderProps {
  children: ReactNode;
}

export function PrivyProvider({ children }: PrivyProviderProps) {
  const appId = import.meta.env.VITE_PRIVY_APP_ID || "";

  return (
    <PrivyProviderSDK
      appId={appId}
      config={{
        loginMethods: ["farcaster", "email"],
        appearance: {
          theme: "dark",
          accentColor: "#06b6d4",
        },
        embeddedWallets: {
          createOnLogin: "users-without-wallets",
        },
      }}
    >
      {children}
    </PrivyProviderSDK>
  );
}
