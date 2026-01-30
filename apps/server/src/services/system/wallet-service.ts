import { PrivyClient } from "@privy-io/server-auth";
import {
  defineChain,
  encodeFunctionData,
  erc20Abi,
  parseUnits,
  type Address,
  type Chain,
} from "viem";
import { arbitrum, base, mainnet, optimism } from "viem/chains";

import {
  IEVMTransactionRequest,
  IEVMTransferRequest,
  IPortfolioData,
  ISignatureResult,
  IWalletGenerationResult,
} from "@/types/portfolio";

const degenChain = defineChain({
  id: 666666666,
  name: "Degen Chain",
  nativeCurrency: {
    decimals: 18,
    name: "DEGEN",
    symbol: "DEGEN",
  },
  rpcUrls: {
    default: {
      http: ["https://rpc.degen.tips"],
    },
  },
  blockExplorers: {
    default: {
      name: "Degen Explorer",
      url: "https://explorer.degen.tips",
    },
  },
});

const CHAIN_CONFIGS: Record<string, Chain> = {
  ethereum: mainnet,
  base: base,
  arbitrum: arbitrum,
  optimism: optimism,
  degen: degenChain,
};

export function getChain(chainName: string): Chain {
  const chain = CHAIN_CONFIGS[chainName.toLowerCase()];
  if (!chain) {
    throw new Error(`Unsupported chain: ${chainName}`);
  }
  return chain;
}

function createPrivyClient(): PrivyClient {
  if (!process.env.PRIVY_APP_ID || !process.env.PRIVY_SECRET) {
    throw new Error("Privy credentials not found in environment variables");
  }

  return new PrivyClient(process.env.PRIVY_APP_ID, process.env.PRIVY_SECRET);
}

function getAuthConfig() {
  if (!process.env.POIHDLY_WALLET_AUTH || !process.env.POIHDLY_WALLET_AUTH_ID) {
    throw new Error("Privy auth config not found in environment variables");
  }

  return {
    authKeyId: process.env.POIHDLY_WALLET_AUTH,
    keyQuorumId: process.env.POIHDLY_WALLET_AUTH_ID,
  };
}

const client = createPrivyClient();

export const walletService = {
  async generateWallet(portfolioData: IPortfolioData): Promise<IWalletGenerationResult> {
    if (!portfolioData.id) {
      throw new Error("Portfolio ID is required");
    }

    try {
      const { authKeyId } = getAuthConfig();

      const wallet = await client.walletApi.createWallet({
        chainType: "ethereum",
        owner: {
          publicKey: authKeyId,
        },
      });

      return {
        address: wallet.address,
        chain: portfolioData.chain,
        publicKey: wallet.id,
      };
    } catch (error) {
      throw new Error(
        `Failed to generate ${portfolioData.chain} wallet for portfolio ${portfolioData.id}: ${error}`,
      );
    }
  },

  async getWalletAddress(portfolioData: IPortfolioData): Promise<string> {
    if (!portfolioData.id) {
      throw new Error("Portfolio ID is required");
    }

    if (!portfolioData.privy_wallet_id) {
      throw new Error(`Privy wallet ID required to get ${portfolioData.chain} address`);
    }

    const wallet = await client.walletApi.getWallet({
      id: portfolioData.privy_wallet_id,
    });
    return wallet.address;
  },

  async signTransaction(
    portfolioData: IPortfolioData,
    transaction: IEVMTransactionRequest,
  ): Promise<ISignatureResult> {
    if (!portfolioData.id) {
      throw new Error("Portfolio ID is required");
    }

    if (!portfolioData.privy_wallet_id) {
      throw new Error(`Privy wallet ID required for ${portfolioData.chain} transactions`);
    }

    try {
      const result = await client.walletApi.ethereum.signTransaction({
        walletId: portfolioData.privy_wallet_id,
        transaction: {
          to: transaction.to as `0x${string}`,
          value: (transaction.value || "0x0") as `0x${string}`,
          chainId: transaction.chainId,
          data: transaction.data as `0x${string}` | undefined,
          gasLimit: transaction.gasLimit as `0x${string}` | undefined,
          gasPrice: transaction.gasPrice as `0x${string}` | undefined,
          maxFeePerGas: transaction.maxFeePerGas as `0x${string}` | undefined,
          maxPriorityFeePerGas: transaction.maxPriorityFeePerGas as
            | `0x${string}`
            | undefined,
          nonce: transaction.nonce ? Number(transaction.nonce) : undefined,
        },
      });

      return {
        signature: result.signedTransaction,
        encoding: "rlp",
      };
    } catch (error) {
      throw new Error(
        `Failed to sign transaction for portfolio ${portfolioData.id}: ${error}`,
      );
    }
  },

  async transfer(
    portfolioData: IPortfolioData,
    transferRequest: IEVMTransferRequest,
  ): Promise<ISignatureResult> {
    if (!portfolioData.id) {
      throw new Error("Portfolio ID is required");
    }

    if (!portfolioData.privy_wallet_id) {
      throw new Error(`Privy wallet ID required for ${portfolioData.chain} transfer`);
    }

    const chain = getChain(portfolioData.chain);
    const rawTransaction = createTransferRequest(portfolioData.chain, transferRequest);

    return this.signTransaction(portfolioData, rawTransaction);
  },
};

// Utility function to create a unified transfer request
export function createTransferRequest(
  chainName: string,
  transfer: IEVMTransferRequest,
): IEVMTransactionRequest {
  const chain = getChain(chainName);

  if (transfer.type === "native") {
    return {
      to: transfer.to,
      value: transfer.value,
      chainId: chain.id,
      gasLimit: transfer.gasLimit,
      gasPrice: transfer.gasPrice,
      maxFeePerGas: transfer.maxFeePerGas,
      maxPriorityFeePerGas: transfer.maxPriorityFeePerGas,
      nonce: transfer.nonce,
    };
  } else {
    if (!transfer.decimals && transfer.decimals !== 0) {
      throw new Error(
        "Token decimals must be specified for ERC-20 transfers - never assume 18",
      );
    }
    const amountInUnits = parseUnits(transfer.amount!, transfer.decimals);
    const data = encodeFunctionData({
      abi: erc20Abi,
      functionName: "transfer",
      args: [transfer.to as Address, amountInUnits],
    });

    return {
      to: transfer.contractAddress!,
      value: "0x0",
      data: data,
      chainId: chain.id,
      gasLimit: transfer.gasLimit,
      gasPrice: transfer.gasPrice,
      maxFeePerGas: transfer.maxFeePerGas,
      maxPriorityFeePerGas: transfer.maxPriorityFeePerGas,
      nonce: transfer.nonce,
    };
  }
}
