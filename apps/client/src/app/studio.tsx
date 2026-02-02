import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/card";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { Textarea } from "@/components/textarea";
import { Label } from "@/components/label";
import { ArrowLeft, Sparkles, Loader2, Plus, X, Wand2 } from "lucide-react";
import { usePortfolio, useSkills } from "@/hooks";
import { useUpdatePolicy } from "@/hooks/use-policy";
import { useRequestBounty } from "@/hooks/use-request-bounty";
import { toast } from "sonner";
import { BottomNav } from "@/components/bottom-nav";

export const Route = createFileRoute("/studio")({
  component: AIStudioPage,
});

function AIStudioPage() {
  const navigate = useNavigate();
  const { data: portfolio, isLoading: portfolioLoading, error: portfolioError } = usePortfolio();
  const { data: skills, isLoading: skillsLoading } = useSkills();
  const updatePolicy = useUpdatePolicy();
  const requestBounty = useRequestBounty();

  const [bountyPrompt, setBountyPrompt] = useState("");
  const [policy, setPolicy] = useState(portfolio?.policy);

  // Update local policy when portfolio loads
  useEffect(() => {
    if (portfolio?.policy) {
      setPolicy(portfolio.policy);
    }
  }, [portfolio]);

  const handleSavePolicy = async () => {
    if (!policy) return;
    
    try {
      await updatePolicy.mutateAsync(policy);
      toast.success("Policy updated successfully!");
    } catch (error) {
      toast.error("Failed to update policy");
      console.error(error);
    }
  };

  const handleRequestBounty = async () => {
    if (!bountyPrompt.trim()) {
      toast.error("Please enter a bounty prompt");
      return;
    }

    try {
      await requestBounty.mutateAsync(bountyPrompt);
      toast.success("Bounty creation started! Redirecting to chat...");
    } catch (error) {
      toast.error("Failed to create bounty");
      console.error(error);
    }
  };

  const toggleSkill = (phase: "creation_phase" | "evaluation_phase" | "decision_phase", skillId: string) => {
    if (!policy) return;

    const currentSkills = policy[phase].skills;
    const newSkills = currentSkills.includes(skillId)
      ? currentSkills.filter((id) => id !== skillId)
      : [...currentSkills, skillId];

    setPolicy({
      ...policy,
      [phase]: {
        ...policy[phase],
        skills: newSkills,
      },
    });
  };

  if (portfolioLoading || !policy) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 pb-24">
      {/* Header */}
      <div className="mb-6">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-4">
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">Back to Dashboard</span>
        </Link>
        <h1 className="text-2xl font-serif font-light text-white mb-2">AI Studio</h1>
        <p className="text-sm text-slate-400">
          Configure your AI agent's behavior and create bounties
        </p>
      </div>

      {/* Quick Bounty Request */}
      <Card className="bg-gradient-to-br from-cyan-500/10 to-blue-500/10 border-cyan-500/20 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white text-lg flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-cyan-400" />
            Request Bounty Creation
          </CardTitle>
          <CardDescription className="text-slate-300">
            Tell the AI what kind of bounty you want to create
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={bountyPrompt}
            onChange={(e) => setBountyPrompt(e.target.value)}
            placeholder="e.g., Create a bounty for the best photo of a sunset over the ocean, reward $50, deadline in 7 days"
            rows={3}
            className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
          />
          <Button
            onClick={handleRequestBounty}
            disabled={requestBounty.isPending || !bountyPrompt.trim()}
            className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border-0 flex items-center justify-center gap-2"
          >
            {requestBounty.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating Bounty...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Create Bounty with AI
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Policy Configuration */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white text-lg">Creation Phase</CardTitle>
          <CardDescription className="text-slate-400">
            How should the AI create bounties?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="creation-prompt" className="text-slate-300">Prompt</Label>
            <Textarea
              id="creation-prompt"
              value={policy.creation_phase.prompt}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  creation_phase: { ...policy.creation_phase, prompt: e.target.value },
                })
              }
              placeholder="Instructions for creating bounties..."
              rows={3}
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label className="text-slate-300 mb-2 block">Skills</Label>
            {skillsLoading ? (
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {skills?.map((skill) => (
                  <button
                    key={skill.id}
                    onClick={() => toggleSkill("creation_phase", skill.id)}
                    className={`px-3 py-1 rounded-full text-xs transition-colors ${
                      policy.creation_phase.skills.includes(skill.id)
                        ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/50"
                        : "bg-white/5 text-slate-400 border border-white/10 hover:border-white/20"
                    }`}
                  >
                    {skill.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white text-lg">Evaluation Phase</CardTitle>
          <CardDescription className="text-slate-400">
            How should the AI evaluate submissions?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="evaluation-prompt" className="text-slate-300">Prompt</Label>
            <Textarea
              id="evaluation-prompt"
              value={policy.evaluation_phase.prompt}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  evaluation_phase: { ...policy.evaluation_phase, prompt: e.target.value },
                })
              }
              placeholder="Instructions for evaluating submissions..."
              rows={3}
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label className="text-slate-300 mb-2 block">Skills</Label>
            {skillsLoading ? (
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {skills?.map((skill) => (
                  <button
                    key={skill.id}
                    onClick={() => toggleSkill("evaluation_phase", skill.id)}
                    className={`px-3 py-1 rounded-full text-xs transition-colors ${
                      policy.evaluation_phase.skills.includes(skill.id)
                        ? "bg-purple-500/20 text-purple-400 border border-purple-500/50"
                        : "bg-white/5 text-slate-400 border border-white/10 hover:border-white/20"
                    }`}
                  >
                    {skill.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white text-lg">Decision Phase</CardTitle>
          <CardDescription className="text-slate-400">
            How should the AI select winners?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="decision-prompt" className="text-slate-300">Prompt</Label>
            <Textarea
              id="decision-prompt"
              value={policy.decision_phase.prompt}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  decision_phase: { ...policy.decision_phase, prompt: e.target.value },
                })
              }
              placeholder="Instructions for selecting winners..."
              rows={3}
              className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label className="text-slate-300 mb-2 block">Skills</Label>
            {skillsLoading ? (
              <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {skills?.map((skill) => (
                  <button
                    key={skill.id}
                    onClick={() => toggleSkill("decision_phase", skill.id)}
                    className={`px-3 py-1 rounded-full text-xs transition-colors ${
                      policy.decision_phase.skills.includes(skill.id)
                        ? "bg-green-500/20 text-green-400 border border-green-500/50"
                        : "bg-white/5 text-slate-400 border border-white/10 hover:border-white/20"
                    }`}
                  >
                    {skill.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Budget Limits */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white text-lg">Budget Limits</CardTitle>
          <CardDescription className="text-slate-400">
            Set spending limits for your AI agent
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="max-bounty" className="text-slate-300">Max Bounty Budget ($)</Label>
            <Input
              id="max-bounty"
              type="number"
              value={policy.budget_limits.max_bounty_budget}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  budget_limits: {
                    ...policy.budget_limits,
                    max_bounty_budget: Number(e.target.value),
                  },
                })
              }
              className="bg-white/5 border-white/20 text-white"
            />
          </div>

          <div>
            <Label htmlFor="daily-limit" className="text-slate-300">Daily Limit ($)</Label>
            <Input
              id="daily-limit"
              type="number"
              value={policy.budget_limits.daily_limit}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  budget_limits: {
                    ...policy.budget_limits,
                    daily_limit: Number(e.target.value),
                  },
                })
              }
              className="bg-white/5 border-white/20 text-white"
            />
          </div>

          <div>
            <Label htmlFor="monthly-limit" className="text-slate-300">Monthly Limit ($)</Label>
            <Input
              id="monthly-limit"
              type="number"
              value={policy.budget_limits.monthly_limit}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  budget_limits: {
                    ...policy.budget_limits,
                    monthly_limit: Number(e.target.value),
                  },
                })
              }
              className="bg-white/5 border-white/20 text-white"
            />
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <Button
        onClick={handleSavePolicy}
        disabled={updatePolicy.isPending}
        className="w-full bg-white/10 hover:bg-white/20 text-white border border-white/20"
      >
        {updatePolicy.isPending ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
            Saving...
          </>
        ) : (
          "Save Policy Configuration"
        )}
      </Button>

      <BottomNav />
    </div>
  );
}
