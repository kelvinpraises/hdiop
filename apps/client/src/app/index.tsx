import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: LoginPage,
});

function LoginPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4">
      <h1 className="text-4xl font-serif font-bold mb-4">hdiop</h1>
      <p className="text-muted-foreground mb-8 text-center">
        AI-powered bounty creation and management
      </p>
      {/* Privy auth will go here */}
    </div>
  );
}
