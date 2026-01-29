import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/card";
import { Trophy, Users, Zap } from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";

export const Route = createFileRoute("/leaderboard")({
  component: LeaderboardPage,
});

function LeaderboardPage() {
  return (
    <div className="min-h-screen p-4 pb-24">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-serif font-light text-white mb-2">Leaderboard</h1>
        <p className="text-sm text-slate-400">
          Top performers in the hdiop ecosystem
        </p>
      </div>

      {/* Empty State */}
      <div className="flex flex-col items-center justify-center py-16">
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/20 to-orange-500/20 blur-3xl rounded-full" />
          <div className="relative bg-gradient-to-br from-yellow-500/10 to-orange-500/10 p-8 rounded-full border border-yellow-500/20">
            <Trophy className="w-16 h-16 text-yellow-400" />
          </div>
        </div>
        
        <h3 className="text-white font-medium text-xl mb-3">No Rankings Yet</h3>
        <p className="text-slate-400 text-sm text-center mb-8 max-w-sm px-4">
          The leaderboard is waiting for its first champions. Be among the pioneers and claim your spot at the top!
        </p>

        {/* Feature Cards */}
        <div className="w-full space-y-3 max-w-sm">
          <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
            <CardContent className="p-4 flex items-start gap-3">
              <div className="bg-cyan-500/10 p-2 rounded-lg border border-cyan-500/20">
                <Users className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <h4 className="text-white font-medium text-sm mb-1">Compete with Creators</h4>
                <p className="text-slate-400 text-xs">
                  See who's creating the most successful bounties
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
            <CardContent className="p-4 flex items-start gap-3">
              <div className="bg-purple-500/10 p-2 rounded-lg border border-purple-500/20">
                <Zap className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <h4 className="text-white font-medium text-sm mb-1">Track Top Earners</h4>
                <p className="text-slate-400 text-xs">
                  Watch the highest paid submissions rise to the top
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
