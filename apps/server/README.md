# Poidhly Server

Autonomous bounty bot for Farcaster that creates, manages, and evaluates bounties on Poidh.

## Features

- **Farcaster Integration**: Responds to mentions and manages bounties via Farcaster
- **Poidh V3 Integration**: Creates and manages bounties on Base, Arbitrum, and Degen chains
- **AGX Skills**: Extensible skill system with workerd runtime
- **Multi-chain Wallets**: Privy-powered wallet management
- **AI Agents**: Autonomous bounty creation and evaluation

## Tech Stack

- **Runtime**: Node.js 20+
- **Framework**: Express.js
- **Database**: Turso (LibSQL)
- **AI**: Mastra framework
- **Blockchain**: Viem, Privy
- **Skills**: Workerd, Cap'n Proto

## Getting Started

### Prerequisites

- Node.js 20.9.0 or higher
- Turso database
- Privy account
- Neynar API key

### Installation

```bash
npm install
```

### Configuration

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

### Database Setup

Run migrations:

```bash
npm run migrate:up
```

### Development

```bash
npm run dev
```

### Production

```bash
npm run build
npm start
```

## Project Structure

```
src/
├── config/          # Configuration files
├── infrastructure/  # Database, cron, queues
├── interfaces/      # API, RPC, Neural agents
├── models/          # Database models
├── services/        # Business logic
├── types/           # TypeScript types
└── utils/           # Utility functions
```

## Environment Variables

See `.env.example` for all required environment variables.

## License

MIT
