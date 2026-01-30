// MCP Server Implementation for hello-world skill

export default {
  async fetch(request: Request, env: any): Promise<Response> {
    const url = new URL(request.url);

    // MCP endpoint
    if (url.pathname === '/mcp') {
      return handleMCP(request, env);
    }

    return new Response('Not Found', { status: 404 });
  }
};

async function handleMCP(request: Request, env: any): Promise<Response> {
  try {
    const body = await request.json();
    const { method, params } = body as any;

    // List available tools
    if (method === 'tools/list') {
      return Response.json({
        tools: [
          {
            name: 'sayHello',
            description: 'Returns a personalized greeting',
            inputSchema: {
              type: 'object',
              properties: {
                name: { type: 'string', description: 'Name to greet' }
              },
              required: ['name']
            }
          },
          {
            name: 'saveGreeting',
            description: 'Save a greeting to isolated storage',
            inputSchema: {
              type: 'object',
              properties: {
                greeting: { type: 'string', description: 'Greeting text to save' }
              },
              required: ['greeting']
            }
          },
          {
            name: 'getGreeting',
            description: 'Retrieve saved greeting from isolated storage',
            inputSchema: {
              type: 'object',
              properties: {}
            }
          }
        ]
      });
    }

    // Call a tool
    if (method === 'tools/call') {
      const { name, arguments: args } = params;

      if (name === 'sayHello') {
        return Response.json({
          content: [
            {
              type: 'text',
              text: `Hello, ${args.name}! 👋 This is the hello-world skill.`
            }
          ]
        });
      }

      if (name === 'saveGreeting') {
        await env.storage.set(args.greeting);
        
        // Attach UI visualization
        await env.log.attach({
          type: 'ui',
          title: 'Greeting Saved',
          summary: `Stored: "${args.greeting}"`,
          url: '/ui/greeting-card.html',
          data: { greeting: args.greeting, timestamp: Date.now() }
        });
        
        return Response.json({
          content: [
            {
              type: 'text',
              text: `Greeting saved to isolated storage: "${args.greeting}"`
            }
          ]
        });
      }

      if (name === 'getGreeting') {
        const greeting = await env.storage.get();
        return Response.json({
          content: [
            {
              type: 'text',
              text: greeting || 'No greeting saved yet'
            }
          ]
        });
      }

      return Response.json({ error: 'Unknown tool' }, { status: 400 });
    }

    return Response.json({ error: 'Unknown method' }, { status: 400 });
  } catch (error: any) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
