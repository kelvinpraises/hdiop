import { createFileRoute, Link } from "@tanstack/react-router";
import { usePrivy } from "@privy-io/react-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/card";
import { Button } from "@/components/button";
import { Activity, DollarSign, Target, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const { user, logout } = usePrivy();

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
            <p className="text-2xl font-semibold text-white">0</p>
          </CardContent>
        </Card>

        <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-slate-400 flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Submissions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-white">0</p>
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
            <p className="text-2xl font-semibold text-white">$0</p>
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
            <p className="text-2xl font-semibold text-white">0%</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-400 text-sm text-center py-8">
            No activity yet. Create your first bounty to get started!
          </p>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="flex gap-3">
        <Link to="/create" className="flex-1">
          <Button className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border-0">
            Create Bounty
          </Button>
        </Link>
        <Link to="/leaderboard" className="flex-1">
          <Button variant="outline" className="w-full border-white/20 text-white hover:bg-white/10">
            Leaderboard
          </Button>
        </Link>
      </div>

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}

function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-black/80 backdrop-blur-xl border-t border-white/10 px-4 py-3">
      <div className="flex items-center justify-around">
        <Link
          to="/dashboard"
          className="flex flex-col items-center gap-1 text-cyan-400"
        >
          <Activity className="w-5 h-5" />
          <span className="text-xs">Dashboard</span>
        </Link>
        <Link
          to="/create"
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-white"
        >
          <Target className="w-5 h-5" />
          <span className="text-xs">Create</span>
        </Link>
        <Link
          to="/leaderboard"
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-white"
        >
          <TrendingUp className="w-5 h-5" />
          <span className="text-xs">Leaderboard</span>
        </Link>
        <Link
          to="/settings"
          className="flex flex-col items-center gap-1 text-slate-400 hover:text-white"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span className="text-xs">Settings</span>
        </Link>
      </div>
    </nav>
  );
}
