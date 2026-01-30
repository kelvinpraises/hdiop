# Skills Directory

Local skills for development and testing.

## Structure

Each skill folder must contain:
- `agx.json` - Manifest file
- `logic.js` - Built ESM module (export default { fetch })

## Development Mode

When `NODE_ENV=development` or `SKILLS_MODE=local`, the server scans this directory instead of GitHub.

## Creating a Skill

1. Create folder: `apps/skills/my-skill/`
2. Add `agx.json`:
```json
{
  "name": "My Skill",
  "version": "1.0.0",
  "description": "What it does",
  "author": "your-name",
  "logic": "logic.js",
  "permissions": ["storage::isolated"]
}
```

3. Add `logic.js` (ESM module):
```javascript
export default {
  async fetch(request, env) {
    // MCP server implementation
    return new Response("OK");
  }
};
```

4. Run discovery: Server will register the skill

## Production

For production, skills are hosted on GitHub and referenced by URL in `agx.json`:
```json
{
  "logic": "https://raw.githubusercontent.com/user/repo/main/skill/logic.js"
}
```

## Available Skills

- `hello-world` - Simple skill with MCP tools and storage
