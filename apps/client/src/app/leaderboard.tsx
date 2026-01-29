import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/avatar";
import { Badge } from "@/components/badge";
import { Trophy, TrendingUp, DollarSign } from "lucide-react";

export const Route = createFileRoute("/leaderboard")({
  component: LeaderboardPage,
});

function LeaderboardPage() {
  // Mock data - will be replaced with real data
  const topCreators = [
    { rank: 1, name: "Alice", avatar: "", bounties: 12, earnings: 5420 },
    { rank: 2, name: "Bob", avatar: "", bounties: 8, earnings: 3200 },
    { rank: 3, name: "Charlie", avatar: "", bounties: 6, earnings: 2100 },
  ];

  const topSubmitters = [
    { rank: 1, name: "David", avatar: "", submissions: 24, earnings: 4800 },
    { rank: 2, name: "Eve", avatar: "", submissions: 18, earnings: 3600 },
    { rank: 3, name: "Frank", avatar: "", submissions: 15, earnings: 2900 },
  ];

  return (
    <div className="min-h-screen p-4 pb-24">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-serif font-light text-white mb-2">Leaderboard</h1>
        <p className="text-sm text-slate-400">
          Top performers in the hdiop ecosystem
        </p>
      </div>

      {/* Top Bounty Creators */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" />
            Top Bounty Creators
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {topCreators.map((creator) => (
            <div
              key={creator.rank}
              className="flex items-center gap-3 p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
            >
              <div className="flex items-center gap-3 flex-1">
                <Badge
                  variant={creator.rank === 1 ? "default" : "secondary"}
                  className={creator.rank === 1 ? "bg-yellow-500/20 text-yellow-500 border-yellow-500/30" : ""}
                >
                  #{creator.rank}
                </Badge>
                <Avatar className="w-10 h-10">
                  <AvatarImage src={creator.avatar} />
                  <AvatarFallback className="bg-gradient-to-br from-cyan-500 to-blue-500 text-white">
                    {creator.name[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="text-white font-medium">{creator.name}</p>
                  <p className="text-xs text-slate-400">{creator.bounties} bounties</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-white font-semibold">${creator.earnings}</p>
                <p className="text-xs text-slate-400">total spent</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Top Submitters */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-500" />
            Top Submitters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {topSubmitters.map((submitter) => (
            <div
              key={submitter.rank}
              className="flex items-center gap-3 p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
            >
              <div className="flex items-center gap-3 flex-1">
                <Badge
                  variant={submitter.rank === 1 ? "default" : "secondary"}
                  className={submitter.rank === 1 ? "bg-cyan-500/20 text-cyan-500 border-cyan-500/30" : ""}
                >
                  #{submitter.rank}
                </Badge>
                <Avatar className="w-10 h-10">
                  <AvatarImage src={submitter.avatar} />
                  <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-purple-500 text-white">
                    {submitter.name[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="text-white font-medium">{submitter.name}</p>
                  <p className="text-xs text-slate-400">{submitter.submissions} submissions</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-white font-semibold">${submitter.earnings}</p>
                <p className="text-xs text-slate-400">earned</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Stats Summary */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-green-500" />
            Platform Stats
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-2xl font-semibold text-white">$0</p>
              <p className="text-xs text-slate-400">Total Distributed</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-white">0</p>
              <p className="text-xs text-slate-400">Total Bounties</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
