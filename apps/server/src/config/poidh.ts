// Poidh V3 Contract Addresses
// Source: https://github.com/picsoritdidnthappen/poidh-v3/tree/main/docs-site/docs/deployment.md

export const POIDH_CONTRACTS = {
  base: {
    address: "0xF3872201171A0fF0a6e789627583E8036C41Baec" as const,
    chainId: 8453,
    explorer: "https://basescan.org",
  },
  arbitrum: {
    address: "0x5555Fa783936C260f77385b4E153B9725feF1719" as const,
    chainId: 42161,
    explorer: "https://arbiscan.io",
  },
  degen: {
    address: "0x18E5585ca7cE31b90Bc8BB7aAf84152857cE243f" as const,
    chainId: 666666666,
    explorer: "https://explorer.degen.tips",
  },
} as const;

export type PoidhChain = keyof typeof POIDH_CONTRACTS;

export function getPoidhContract(chain: string) {
  const chainKey = chain.toLowerCase() as PoidhChain;
  const contract = POIDH_CONTRACTS[chainKey];

  if (!contract) {
    throw new Error(
      `Poidh contract not deployed on chain: ${chain}. Supported chains: ${Object.keys(POIDH_CONTRACTS).join(", ")}`,
    );
  }

  return contract;
}
