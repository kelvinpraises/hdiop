import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect } from "react";
import { Button } from "@/components/button";

export const Route = createFileRoute("/")({
  component: LoginPage,
});

function LoginPage() {
  const { ready, authenticated, login } = usePrivy();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && authenticated) {
      navigate({ to: "/dashboard" });
    }
  }, [ready, authenticated, navigate]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 text-white">
      {/* Logo/Title */}
      <div className="mb-12 text-center">
        <h1 className="text-6xl font-serif font-light tracking-tight mb-4 italic text-transparent bg-clip-text bg-gradient-to-r from-cyan-100 via-white to-indigo-200">
          hdiop
        </h1>
        <p className="text-lg text-blue-100/60 font-light">
          AI-powered bounty creation
        </p>
      </div>

      {/* Login Button */}
      <Button
        onClick={login}
        disabled={!ready}
        className="px-8 py-6 text-lg rounded-full bg-gradient-to-r from-[#0B1221] to-[#0f172a] border border-cyan-500/30 text-white font-medium hover:border-cyan-400/60 transition-all shadow-[0_0_25px_-8px_rgba(6,182,212,0.4)] hover:shadow-[0_0_35px_-5px_rgba(6,182,212,0.6)]"
      >
        {!ready ? "Loading..." : "Login with Farcaster"}
      </Button>

      {/* Info Text */}
      <p className="mt-8 text-sm text-slate-400 text-center max-w-xs">
        Connect your Farcaster account to create and manage AI-powered bounties
      </p>
    </div>
  );
}
