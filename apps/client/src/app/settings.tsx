import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { usePrivy } from "@privy-io/react-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/card";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { Label } from "@/components/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/avatar";
import { Bell, Trash2, LogOut, User } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { user, logout } = usePrivy();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState({
    newSubmissions: true,
    winnerSelected: true,
    paymentSent: true,
    lowFunds: true,
  });

  const handleLogout = async () => {
    await logout();
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen p-4 pb-24">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-serif font-light text-white mb-2">Settings</h1>
        <p className="text-sm text-slate-400">
          Manage your account and preferences
        </p>
      </div>

      {/* Profile Card */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <User className="w-5 h-5" />
            Profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Avatar className="w-16 h-16">
              <AvatarImage src={user?.farcaster?.pfp} />
              <AvatarFallback className="bg-gradient-to-br from-cyan-500 to-blue-500 text-white text-xl">
                {user?.farcaster?.displayName?.[0] || "A"}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-white font-medium text-lg">
                {user?.farcaster?.displayName || "Anonymous"}
              </p>
              <p className="text-slate-400 text-sm">
                @{user?.farcaster?.username || "anon"}
              </p>
              {user?.farcaster?.fid && (
                <p className="text-slate-500 text-xs mt-1">
                  FID: {user.farcaster.fid}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card className="bg-white/5 border-white/10 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Notifications
          </CardTitle>
          <CardDescription className="text-slate-400">
            Choose what updates you want to receive
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="new-submissions" className="text-slate-300">
              New Submissions
            </Label>
            <Switch
              id="new-submissions"
              checked={notifications.newSubmissions}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, newSubmissions: checked })
              }
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="winner-selected" className="text-slate-300">
              Winner Selected
            </Label>
            <Switch
              id="winner-selected"
              checked={notifications.winnerSelected}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, winnerSelected: checked })
              }
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="payment-sent" className="text-slate-300">
              Payment Sent
            </Label>
            <Switch
              id="payment-sent"
              checked={notifications.paymentSent}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, paymentSent: checked })
              }
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="low-funds" className="text-slate-300">
              Low Funds Alert
            </Label>
            <Switch
              id="low-funds"
              checked={notifications.lowFunds}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, lowFunds: checked })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="bg-red-500/5 border-red-500/20 backdrop-blur-sm mb-6">
        <CardHeader>
          <CardTitle className="text-red-400 flex items-center gap-2">
            <Trash2 className="w-5 h-5" />
            Danger Zone
          </CardTitle>
          <CardDescription className="text-red-300/60">
            Irreversible actions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button
            variant="outline"
            className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10"
          >
            Delete All Data
          </Button>
          <p className="text-xs text-slate-400">
            This will permanently delete your account, bounties, and all associated data.
          </p>
        </CardContent>
      </Card>

      {/* Logout */}
      <Button
        onClick={handleLogout}
        variant="outline"
        className="w-full border-white/20 text-white hover:bg-white/10 flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" />
        Logout
      </Button>
    </div>
  );
}
