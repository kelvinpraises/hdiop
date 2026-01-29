import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { usePrivy } from "@privy-io/react-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/card";
import { Button } from "@/components/button";
import { Activity, DollarSign, Target, TrendingUp, Sparkles, Rocket, Loader2 } from "lucide-react";
import { useLogout, useBounties } from "@/hooks";
import { BottomNav } from "@/components/bottom-nav";
import { useMemo } from "react";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = usePrivy();
  const navigate = useNavigate();
  const logout = useLogout();
  const { data: bounties, isLoading } = useBounties();

  const stats = useMemo(() => {
    if (!bounties) {
      return {
        activeBounties: 0,
        totalBounties: 0,
        fundsSpent: 0,
        completedBounties: 0,
      };
    }

    const activeBounties = bounties.filter(
      (b) => b.status === "POSTED" || b.status === "MONITORING" || b.status === "EVALUATING"
    ).length;

    const completedBounties = bounties.filter(
      (b) => b.status === "PAID" || b.status === "WINNER_SELECTED"
    ).length;

    const fundsSpent = bounties
      .filter((b) => b.status === "PAID")
      .reduce((sum, b) => sum + b.reward, 0);

    return {
      activeBounties,
      totalBounties: bounties.length,
      fundsSpent,
      completedBounties,
    };
  }, [bounties]);

  const successRate = stats.totalBounties > 0 
    ? Math.round((stats.completedBounties / stats.totalBounties) * 100) 
    : 0;

  const recentBounties = useMemo(() => {
    if (!bounties) return [];
    return bounties.slice(0, 5);
  }, [bounties]);

  return (
    <div className="min-h-screen p-4 pb-20">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-serif font-light text-white">Dashboard</h1>
          <Button
            onClick={logout}
            variant="ghost"
            size="sm"
            className="text-slate-400 hover:text-white"
          >
            Logout
          </Button>
        </div>
        <p className="text-sm text-slate-400">
          Welcome back, {user?.farcaster?.displayName || "Anon"}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-slate-400 flex items-center gap-2">
              <Target className="w-4 h-4" />
              Active Bounties
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            ) : (
              <p className="text-2xl font-semibold text-white">{stats.activeBounties}</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-slate-400 flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Total Bounties
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            ) : (
              <p className="text-2xl font-semibold text-white">{stats.totalBounties}</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-slate-400 flex items-center gap-2">
              <DollarSign className="w-4 h-4" />
              Funds Spent
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            ) : (
              <p className="text-2xl font-semibold text-white">${stats.fundsSpent}</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-slate-400 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Success Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            ) : (
              <p className="text-2xl font-semibold text-white">{successRate}%</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            </div>
          ) : recentBounties.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="relative mb-6">
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 blur-2xl rounded-full" />
                <div className="relative bg-gradient-to-br from-cyan-500/10 to-blue-500/10 p-6 rounded-full border border-cyan-500/20">
                  <Sparkles className="w-12 h-12 text-cyan-400" />
                </div>
              </div>
              <h3 className="text-white font-medium text-lg mb-2">No activity yet</h3>
              <p className="text-slate-400 text-sm text-center mb-6 max-w-xs">
                Configure your AI agent and let it create bounties for you!
              </p>
              <Button
                onClick={() => navigate({ to: "/studio" })}
                className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border-0 flex items-center gap-2"
              >
                <Rocket className="w-4 h-4" />
                Configure AI Studio
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {recentBounties.map((bounty) => (
                <button
                  key={bounty.id}
                  onClick={() => navigate({ to: `/bounty/${bounty.id}` })}
                  className="w-full text-left p-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                >
                  <div className="flex items-start justify-between mb-1">
                    <h4 className="text-white font-medium text-sm">{bounty.title}</h4>
                    <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(bounty.status)}`}>
                      {bounty.status}
                    </span>
                  </div>
                  <p className="text-slate-400 text-xs line-clamp-2 mb-2">{bounty.description}</p>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>${bounty.reward}</span>
                    <span>•</span>
                    <span>{new Date(bounty.createdAt).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}

function getStatusColor(status: string) {
  switch (status) {
    case "DRAFTING":
      return "bg-yellow-500/20 text-yellow-400";
    case "POSTED":
    case "MONITORING":
      return "bg-blue-500/20 text-blue-400";
    case "EVALUATING":
      return "bg-purple-500/20 text-purple-400";
    case "WINNER_SELECTED":
    case "PAID":
      return "bg-green-500/20 text-green-400";
    case "EXPIRED":
    case "CANCELLED":
      return "bg-red-500/20 text-red-400";
    default:
      return "bg-slate-500/20 text-slate-400";
  }
}
