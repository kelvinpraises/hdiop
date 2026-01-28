import type { ReactNode } from "react";
import { PrivyProvider } from "./privy-provider";
import { ThemeProvider } from "./theme-provider";

interface RootProviderProps {
  children: ReactNode;
}

export default function RootProvider({ children }: RootProviderProps) {
  return (
    <ThemeProvider>
      <PrivyProvider>{children}</PrivyProvider>
    </ThemeProvider>
  );
}
