import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/card";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { Textarea } from "@/components/textarea";
import { Label } from "@/components/label";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/create")({
  component: CreateBountyPage,
});

function CreateBountyPage() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reward, setReward] = useState("");
  const [deadline, setDeadline] = useState("");

  return (
    <div className="min-h-screen p-4 pb-24">
      {/* Header */}
      <div className="mb-6">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-4">
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">Back to Dashboard</span>
        </Link>
        <h1 className="text-2xl font-serif font-light text-white mb-2">Create Bounty</h1>
        <p className="text-sm text-slate-400">
          Set up a new AI-powered bounty campaign
        </p>
      </div>

      {/* Form */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white text-lg">Bounty Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="title" className="text-slate-300">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Best photo of a sunset"
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label htmlFor="description" className="text-slate-300">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you're looking for..."
              rows={4}
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label htmlFor="reward" className="text-slate-300">Reward (USD)</Label>
            <Input
              id="reward"
              type="number"
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              placeholder="100"
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label htmlFor="deadline" className="text-slate-300">Deadline</Label>
            <Input
              id="deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="bg-white/5 border-white/20 text-white"
            />
          </div>
        </CardContent>
      </Card>

      {/* AI Policy Configuration */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white text-lg">AI Policy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="evaluation" className="text-slate-300">Evaluation Criteria</Label>
            <Textarea
              id="evaluation"
              placeholder="How should the AI evaluate submissions? e.g., 'Focus on creativity and originality'"
              rows={3}
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label htmlFor="decision" className="text-slate-300">Decision Criteria</Label>
            <Textarea
              id="decision"
              placeholder="How should the AI select winners? e.g., 'Choose the most visually appealing submission'"
              rows={3}
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          variant="outline"
          className="flex-1 border-white/20 text-white hover:bg-white/10"
        >
          Save Draft
        </Button>
        <Button
          className="flex-1 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border-0"
        >
          Publish Bounty
        </Button>
      </div>
    </div>
  );
}
