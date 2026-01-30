# Hello World Skill

Simple skill demonstrating MCP protocol and isolated storage.

## Structure

```
hello-world/
├── agx.json       # Manifest with proper fields
├── logic.js       # Built ESM module (ready to run)
└── README.md
```

## Features

- **MCP Tools:**
  - `sayHello` - Returns personalized greeting
  - `saveGreeting` - Saves to isolated storage
  - `getGreeting` - Retrieves from isolated storage

- **UI:** Interactive test interface at `/ui`
- **Permissions:** `storage::isolated` only

## Development

For local development with TypeScript:

1. Create `logic/` folder with source
2. Build to `logic.js`
3. Commit only `logic.js` (pre-built artifact)

## Testing

1. Start server in dev mode
2. Run skill discovery
3. Access UI at `http://localhost:{port}/ui`
4. Test MCP tools and storage
