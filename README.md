<center>

# HDIOP

*(working title)*

</center>

Multi-tenant bounty server built on Poidh (onchain bounties). You define three-phase policies (creation, evaluation, decision) and AI executes flawlessly. Hot-swappable MCP skills in workerd containers. Capability-based RPC. Real-time SSE streaming. You control strategy. AI handles execution.

## What You Get

- Multi-tenant server where each portfolio operates independently with custom policies and isolated skill storage
- Hot-swappable MCP skill system that loads from local filesystem into workerd containers (same runtime Cloudflare uses for Workers). Update your video analysis skill without touching core logic. Swap in better evaluation algorithms without redeploying. Best skills win.
- Three-phase policy control (creation, evaluation, decision) with customizable prompts and skill attachments per phase
- Farcaster mini app with real-time bounty streaming, audit log visualization, and mobile-first design
- Capability-based RPC architecture that separates internal skill communication from external client access
- Autonomous bounty lifecycle from creation through evaluation to winner selection and payment

## Repository Structure

```
apps/
  client/     Farcaster mini app - React 19, TanStack Router, Privy auth, real-time SSE
  server/     Multi-tenant bounty server - Express, Turso, Mastra agents, workerd skills
  skills/     AGX skill packages - hello-world example with TypeScript logic and UI
```

## Key Architecture Decisions

**Multi-tenant by design.** Each user gets a portfolio with isolated wallet, policy, and skill storage. The server handles multiple personas without cross-contamination. One user runs conservative bounties with strict evaluation. Another experiments with creative prompts and loose criteria. They never collide.

**Skill isolation via workerd.** Skills are MCP servers that run in separate workerd containers (Cloudflare's Worker runtime). Local dev loads from filesystem. Production pulls from GitHub via cron. They hot-swap without server restart and communicate via Cap'n Proto RPC. A new image quality checker drops in. A better fraud detector replaces the old one. Core logic never changes. Content-hash versioning prevents conflicts.

**Policy-driven autonomy.** Users define three phases (creation, evaluation, decision) with custom prompts and skill references. AI agents execute within these constraints, logging every decision to an immutable audit trail. Your strategy evolves. Your evaluation criteria tighten. Your decision logic adapts. The agent follows.

**RPC separation.** Internal RPC (localhost-only) handles skill-to-server communication. External RPC (capability-based auth) handles client-to-server communication. No middleware, no mixing contexts.

**Real-time streaming.** SSE pushes audit logs to clients as they happen. No polling, no stale data. Optimistic UI updates for instant feedback.

**Cron to queue to agent.** Scheduled tasks (bounty creation, expiry checks, skill discovery) run via cron. They enqueue jobs to Redis-backed BullMQ queues. Queue workers trigger Mastra agents with proper context. Agents call tools, make decisions, log reasoning. The cycle repeats. Bounties get created at midnight. Submissions get evaluated on deadline. Winners get paid automatically.

## Getting Started

### Prerequisites

- Node.js 20.9.0+
- Redis (for BullMQ queues)
- Turso database
- Privy account (Farcaster auth + wallet management)
- Neynar API key (Farcaster integration)
- Anthropic API key (for Mastra agents, swappable to any other provider via single config line)

### Server Setup

```bash
cd apps/server
npm install
cp .env.example .env
# Fill in credentials
npm run migrate:up
npm run dev
```

### Client Setup

```bash
cd apps/client
npm install
cp .env.example .env
# Fill in VITE_PRIVY_APP_ID and VITE_API_URL
npm run dev
```

### Skills

Skills are MCP servers discovered via AGX manifests. Local dev loads from `apps/skills/` filesystem. Production pulls from GitHub via cron every 5 minutes. They hot-load into workerd containers without server restart. See `apps/skills/hello-world` for reference implementation. Drop a new skill in the folder. The discovery service finds it. The agent uses it.

## Tech Stack

**Server:** Node.js, Express, Turso (LibSQL), Mastra (AI agents), Viem (blockchain), Privy (wallets), Neynar (Farcaster), BullMQ + Redis (queues), workerd (skill runtime), Cap'n Proto (RPC)

**Client:** React 19, TypeScript, TanStack Router, TanStack Query, Tailwind CSS v4, Privy (auth), Capnweb (RPC)

**Skills:** TypeScript, workerd, Cap'n Proto

## License

MIT 2026
