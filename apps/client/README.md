# hdiop Client

Mobile-first Farcaster mini app for AI-powered bounty creation and management.

## Setup

```bash
cd apps/client
npm install
```

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required variables:
- `VITE_PRIVY_APP_ID` - Your Privy app ID for Farcaster authentication
- `VITE_API_URL` - Backend API URL (defaults to http://localhost:3001)

## Development

```bash
npm run dev
```

The app will be available at `http://localhost:5173` (or next available port).

## Build

```bash
npm run build
```

## Features

- **Dashboard** - View active bounties, submission counts, funds, agent performance
- **Bounty Creator** - Create and edit bounty drafts, configure policies, set budgets
- **Leaderboard** - Track top bounty creators and highest paid submissions
- **Settings** - Manage account and notifications

## Tech Stack

- React 19 + TypeScript
- TanStack Router for routing
- Tailwind CSS v4 for styling
- Privy for Farcaster authentication
- Vite for build tooling

## Mobile-First Design

This app is optimized for mobile (Farcaster mini app dimensions). On desktop, the app is centered with a max-width and black bars on the sides.
