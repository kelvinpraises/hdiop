import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/card";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { ArrowLeft, Send, Loader2, ExternalLink, Bot, User } from "lucide-react";
import { useBountyDetails, useAuditLogs, useInterruptBounty } from "@/hooks";
import { toast } from "sonner";
import type { AuditLogType } from "@/lib/rpc-client";

export const Route = createFileRoute("/bounty/$bountyId")({
  component: BountyChatPage,
});

function BountyChatPage() {
  const { bountyId } = useParams({ from: "/bounty/$bountyId" });
  const bountyActionId = Number(bountyId);
  
  const { data: bounty, isLoading: bountyLoading } = useBountyDetails(bountyActionId);
  const { data: auditLogs, isLoading: logsLoading } = useAuditLogs(bountyActionId, false);
  const interruptBounty = useInterruptBounty();

  const [message, setMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [auditLogs]);

  const handleSendMessage = async () => {
    if (!message.trim()) return;

    try {
      await interruptBounty.mutateAsync({
        bountyActionId,
        instruction: message,
      });
      setMessage("");
      toast.success("Message sent to AI");
    } catch (error) {
      toast.error("Failed to send message");
      console.error(error);
    }
  };

  if (bountyLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (!bounty) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <p className="text-white text-lg mb-4">Bounty not found</p>
        <Link to="/dashboard">
          <Button>Back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-white/10 bg-black/50 backdrop-blur-sm sticky top-0 z-10">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-3">
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">Back to Dashboard</span>
        </Link>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-serif font-light text-white mb-1">{bounty.title}</h1>
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(bounty.status)}`}>
                {bounty.status}
              </span>
              <span className="text-xs text-slate-400">${bounty.reward}</span>
            </div>
          </div>
          {bounty.poidhUrl && (
            <a
              href={bounty.poidhUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
            >
              View on poidh
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {logsLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
          </div>
        ) : auditLogs && auditLogs.length > 0 ? (
          auditLogs.map((log) => (
            <ChatMessage key={log.id} log={log} />
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-12">
            <Bot className="w-12 h-12 text-slate-600 mb-3" />
            <p className="text-slate-400 text-sm">AI is thinking...</p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-white/10 bg-black/50 backdrop-blur-sm">
        <div className="flex gap-2">
          <Input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder="Give instructions to the AI..."
            className="bg-white/5 border-white/20 text-white placeholder:text-slate-500"
            disabled={interruptBounty.isPending}
          />
          <Button
            onClick={handleSendMessage}
            disabled={interruptBounty.isPending || !message.trim()}
            className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white border-0"
          >
            {interruptBounty.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ChatMessage({ log }: { log: { type: AuditLogType; content: Record<string, any>; createdAt: string } }) {
  const isUserMessage = log.type === "USER_FEEDBACK";
  
  return (
    <div className={`flex gap-3 ${isUserMessage ? "flex-row-reverse" : ""}`}>
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
        isUserMessage 
          ? "bg-gradient-to-br from-cyan-500 to-blue-500" 
          : "bg-gradient-to-br from-purple-500 to-pink-500"
      }`}>
        {isUserMessage ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-white" />}
      </div>
      
      <div className={`flex-1 ${isUserMessage ? "text-right" : ""}`}>
        <div className={`inline-block max-w-[85%] rounded-2xl p-3 ${
          isUserMessage
            ? "bg-gradient-to-br from-cyan-600/20 to-blue-600/20 border border-cyan-500/30"
            : "bg-white/5 border border-white/10"
        }`}>
          <div className="text-xs text-slate-400 mb-1">{getLogTypeLabel(log.type)}</div>
          <div className="text-white text-sm whitespace-pre-wrap">
            {formatLogContent(log.type, log.content)}
          </div>
        </div>
        <div className="text-xs text-slate-500 mt-1 px-2">
          {new Date(log.createdAt).toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}

function getLogTypeLabel(type: AuditLogType): string {
  const labels: Record<AuditLogType, string> = {
    BOUNTY_CREATED: "Bounty Created",
    SKILL_ATTACHED: "Skill Attached",
    BOUNTY_POSTED: "Posted to poidh",
    SUBMISSION_RECEIVED: "New Submission",
    AI_EVALUATION: "AI Evaluation",
    WINNER_SELECTED: "Winner Selected",
    PAYMENT_SENT: "Payment Sent",
    USER_FEEDBACK: "You",
    AI_THOUGHT: "AI Thinking",
    BOUNTY_EXPIRED: "Bounty Expired",
    BOUNTY_CANCELLED: "Bounty Cancelled",
  };
  return labels[type] || type;
}

function formatLogContent(type: AuditLogType, content: Record<string, any>): string {
  if (type === "USER_FEEDBACK") {
    return content.feedback || "";
  }

  if (type === "AI_THOUGHT") {
    return content.thought || content.reasoning || JSON.stringify(content, null, 2);
  }

  if (type === "BOUNTY_CREATED") {
    return `Created bounty: ${content.title || "Untitled"}\n${content.reasoning || ""}`;
  }

  if (type === "BOUNTY_POSTED") {
    return `Posted to poidh!\nURL: ${content.poidh_url || "N/A"}`;
  }

  if (type === "WINNER_SELECTED") {
    return `Selected winner!\nReasoning: ${content.reasoning || "N/A"}`;
  }

  // Default: pretty print JSON
  return JSON.stringify(content, null, 2);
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
