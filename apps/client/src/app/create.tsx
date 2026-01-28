import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/create")({
  component: CreateBountyPage,
});

function CreateBountyPage() {
  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Create Bounty</h1>
      <p className="text-muted-foreground">
        Create and edit bounty drafts, configure policy phases, set budgets and deadlines
      </p>
    </div>
  );
}
