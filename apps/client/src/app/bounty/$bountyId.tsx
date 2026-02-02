import { createFileRoute } from "@tanstack/react-router";
import {
  Brain,
  User,
  Clock,
  Send,
  Loader2,
  XCircle,
  DollarSign,
  FileText,
  Zap,
  Award,
  Ban,
  Calendar,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Card, CardContent } from "@/components/card";
import { Input } from "@/components/input";
import { Skeleton } from "@/components/skeleton";
import { BottomNav } from "@/components/bottom-nav";
import { useBountyStream, type AuditLogMessage } from "@/hooks/use-bounty-stream";
import { useBountyDetails, useAddUserFeedback, useAuditLogs } from "@/hooks/use-bounties";

export const Route = createFileRoute("/bounty/$bountyId")({
  component: BountyDetailPage,
});

interface OptimisticLog {
  id: number;
  type: string;
  content: any;
  confidenceScore: number | null;
  isInternal: boolean;
  createdAt: string;
  isOptimistic?: boolean;
  status?: "sending" | "failed";
}

function BountyDetailPage() {
  const { bountyId } = Route.useParams();
  const bountyActionId = parseInt(bountyId);
  const queryClient = useQueryClient();

  const [userInput, setUserInput] = useState("");
  const [optimisticLogs, setOptimisticLogs] = useState<OptimisticLog[]>([]);

  const { data: bounty, isLoading: bountyLoading, error: bountyError } = useBountyDetails(bountyActionId);
  const { data: initialLogs, isLoading: logsLoading, error: logsError } = useAuditLogs(bountyActionId, false);
  const addFeedback = useAddUserFeedback();
  const { logs: streamLogs, isConnected, error: streamError } = useBountyStream(bountyActionId);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Debug logging
  useEffect(() => {
    console.log("=== AUDIT LOGS DEBUG ===");
    console.log("Bounty ID:", bountyActionId);
    console.log("Initial logs:", initialLogs);
    console.log("Initial logs length:", initialLogs?.length);
    console.log("Logs loading:", logsLoading);
    console.log("Logs error:", logsError);
    
    if (logsError) {
      console.error("Logs error details:", logsError);
    }
    
    console.log("Stream logs:", streamLogs);
    console.log("Stream logs length:", streamLogs.length);
    console.log("Optimistic logs:", optimisticLogs);
    console.log("Optimistic logs length:", optimisticLogs.length);
  }, [bountyActionId, initialLogs, logsLoading, logsError, streamLogs, optimisticLogs]);

  // Merge initial logs with stream logs, avoiding duplicates
  const mergedLogs: OptimisticLog[] = [];
  const seenIds = new Set<number>();

  // Add initial logs
  if (initialLogs) {
    initialLogs.forEach((log) => {
      if (!seenIds.has(log.id)) {
        mergedLogs.push({
          id: log.id,
          type: log.type,
          content: log.content,
          confidenceScore: log.confidenceScore,
          isInternal: log.isInternal,
          createdAt: log.createdAt,
        });
        seenIds.add(log.id);
      }
    });
  }

  console.log("After adding initial logs, mergedLogs length:", mergedLogs.length);

  // Add stream logs (only new ones)
  streamLogs.forEach((log) => {
    if (!seenIds.has(log.id)) {
      mergedLogs.push({
        id: log.id,
        type: log.type,
        content: log.content,
        confidenceScore: log.confidenceScore,
        isInternal: log.isInternal,
        createdAt: log.createdAt,
      });
      seenIds.add(log.id);
    }
  });

  console.log("After adding stream logs, mergedLogs length:", mergedLogs.length);

  // Add optimistic logs
  optimisticLogs.forEach((log) => {
    mergedLogs.push(log);
  });

  console.log("After adding optimistic logs, mergedLogs length:", mergedLogs.length);

  // Sort by creation time
  const allLogs = mergedLogs.sort((a, b) => 
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  console.log("Final allLogs length:", allLogs.length);
  console.log("Final allLogs:", allLogs);

  const loading = bountyLoading || logsLoading;

  // Debug logging
  useEffect(() => {
    console.log("Bounty ID from params:", bountyId, "Parsed:", bountyActionId);
    console.log("Bounty data:", bounty);
    console.log("Bounty error:", bountyError);
  }, [bountyId, bountyActionId, bounty, bountyError]);

  // Scroll to bottom when new logs arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [allLogs]);

  // Invalidate bounty details when SSE events indicate status changes
  useEffect(() => {
    if (streamLogs.length === 0) return;

    const latestLog = streamLogs[streamLogs.length - 1];
    
    const statusChangeEvents = [
      "BOUNTY_CREATED",
      "BOUNTY_POSTED", 
      "BOUNTY_EXPIRED",
      "BOUNTY_CANCELLED",
      "WINNER_SELECTED",
      "PAYMENT_SENT"
    ];

    if (statusChangeEvents.includes(latestLog.type)) {
      console.log("SSE event detected, invalidating bounty details:", latestLog.type);
      queryClient.invalidateQueries({ queryKey: ["bounty", bountyActionId] });
      queryClient.invalidateQueries({ queryKey: ["bounties"] });
    }
  }, [streamLogs, bountyActionId, queryClient]);

  const handleSendMessage = async () => {
    if (!userInput.trim() || addFeedback.isPending) return;

    const message = userInput.trim();
    setUserInput("");

    // Create optimistic log entry
    const optimisticLog: OptimisticLog = {
      id: Date.now(), // Temporary ID
      type: "USER_FEEDBACK",
      content: { feedback: message },
      confidenceScore: null,
      isInternal: false,
      createdAt: new Date().toISOString(),
      isOptimistic: true,
      status: "sending",
    };

    setOptimisticLogs((prev) => [...prev, optimisticLog]);

    try {
      await addFeedback.mutateAsync({
        bountyActionId,
        feedback: message,
      });

      // Remove optimistic log after successful send (SSE will provide the real one)
      setOptimisticLogs((prev) => prev.filter((log) => log.id !== optimisticLog.id));
    } catch (err) {
      console.error("Failed to send feedback:", err);
      
      // Mark as failed
      setOptimisticLogs((prev) =>
        prev.map((log) =>
          log.id === optimisticLog.id ? { ...log, status: "failed" as const } : log
        )
      );
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-4">
        <Skeleton className="h-8 w-64" />
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Skeleton className="h-6 w-6 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!bounty) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-4 justify-center items-center">
        <p className="text-muted-foreground">Bounty not found</p>
        {bountyError && (
          <p className="text-sm text-red-500">Error: {bountyError.message}</p>
        )}
        <p className="text-xs text-slate-500">Bounty ID: {bountyActionId}</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col h-screen overflow-hidden">
        {/* Chat Area - Scrollable (includes header and messages) */}
        {/* Bottom padding = input height (76px) + bottom nav height (64px) = 140px */}
        <div ref={chatContainerRef} className="flex-1 overflow-y-auto" style={{ paddingBottom: '140px' }}>
          {/* Header - Scrolls with content */}
          <div className="flex items-center gap-4 p-4 border-b bg-background">
            <div className="flex-1">
              <h1 className="text-xl font-semibold">{bounty.title || "Untitled Bounty"}</h1>
              <p className="text-sm text-muted-foreground">
                {bounty.reward} {bounty.rewardAsset} • Deadline: {new Date(bounty.deadline).toLocaleDateString()}
              </p>
            </div>
            <Badge variant="outline" className="capitalize">
              {bounty.status.toLowerCase().replace("_", " ")}
            </Badge>
            {isConnected ? (
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                Live
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                Connecting...
              </Badge>
            )}
          </div>

          {/* Messages */}
          <div className="p-4 space-y-4">
            {allLogs.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    {isConnected ? "Waiting for agent to start..." : "Connecting..."}
                  </p>
                </div>
              </div>
            ) : (
              allLogs.map((log) => <AuditLogMessage key={log.id} log={log} />)
            )}

            {streamError && (
              <div className="text-center text-sm text-yellow-600 dark:text-yellow-400">
                {streamError}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area - Fixed at Bottom, above BottomNav */}
        {/* Height: 44px input + 16px padding top + 16px padding bottom = 76px */}
        <div className="fixed bottom-16 left-0 right-0 border-t bg-background p-4 z-40">
          <div className="flex items-end gap-3 max-w-md mx-auto">
            <div className="flex-1">
              <Input
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !addFeedback.isPending) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Send a message to the agent..."
                disabled={addFeedback.isPending}
                className="min-h-[44px]"
              />
            </div>
            <Button
              onClick={handleSendMessage}
              disabled={!userInput.trim() || addFeedback.isPending}
              size="default"
              className="h-[44px] px-4"
            >
              {addFeedback.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
      <BottomNav />
    </>
  );
}

function AuditLogMessage({ log }: { log: OptimisticLog }) {
  const isUser = log.type === "USER_FEEDBACK";

  const getLogConfig = () => {
    switch (log.type) {
      case "BOUNTY_CREATED":
        return {
          icon: <FileText className="h-4 w-4" />,
          label: "Bounty Created",
          color: "bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400",
          bubbleColor: "bg-blue-50 dark:bg-blue-950/50",
        };
      case "SKILL_ATTACHED":
        return {
          icon: <Zap className="h-4 w-4" />,
          label: "Skill Attached",
          color: "bg-purple-100 text-purple-600 dark:bg-purple-900/50 dark:text-purple-400",
          bubbleColor: "bg-purple-50 dark:bg-purple-950/50",
        };
      case "BOUNTY_POSTED":
        return {
          icon: <Send className="h-4 w-4" />,
          label: "Bounty Posted",
          color: "bg-green-100 text-green-600 dark:bg-green-900/50 dark:text-green-400",
          bubbleColor: "bg-green-50 dark:bg-green-950/50",
        };
      case "SUBMISSION_RECEIVED":
        return {
          icon: <FileText className="h-4 w-4" />,
          label: "Submission Received",
          color: "bg-cyan-100 text-cyan-600 dark:bg-cyan-900/50 dark:text-cyan-400",
          bubbleColor: "bg-cyan-50 dark:bg-cyan-950/50",
        };
      case "AI_EVALUATION":
        return {
          icon: <Brain className="h-4 w-4" />,
          label: "AI Evaluation",
          color: "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-400",
          bubbleColor: "bg-indigo-50 dark:bg-indigo-950/50",
        };
      case "WINNER_SELECTED":
        return {
          icon: <Award className="h-4 w-4" />,
          label: "Winner Selected",
          color: "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/50 dark:text-yellow-400",
          bubbleColor: "bg-yellow-50 dark:bg-yellow-950/50",
        };
      case "PAYMENT_SENT":
        return {
          icon: <DollarSign className="h-4 w-4" />,
          label: "Payment Sent",
          color: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400",
          bubbleColor: "bg-emerald-50 dark:bg-emerald-950/50",
        };
      case "USER_FEEDBACK":
        return {
          icon: <User className="h-4 w-4" />,
          label: "You",
          color: "bg-green-100 text-green-600 dark:bg-green-900/50 dark:text-green-400",
          bubbleColor: "bg-green-50 dark:bg-green-950/50",
        };
      case "AI_THOUGHT":
        return {
          icon: <Brain className="h-4 w-4" />,
          label: "Agent",
          color: "bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400",
          bubbleColor: "bg-blue-50 dark:bg-blue-950/50",
        };
      case "SKILL_UI_ATTACHMENT":
        return {
          icon: <Zap className="h-4 w-4" />,
          label: "Skill UI",
          color: "bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-400",
          bubbleColor: "bg-violet-50 dark:bg-violet-950/50",
        };
      case "BOUNTY_EXPIRED":
        return {
          icon: <Calendar className="h-4 w-4" />,
          label: "Bounty Expired",
          color: "bg-orange-100 text-orange-600 dark:bg-orange-900/50 dark:text-orange-400",
          bubbleColor: "bg-orange-50 dark:bg-orange-950/50",
        };
      case "BOUNTY_CANCELLED":
        return {
          icon: <Ban className="h-4 w-4" />,
          label: "Bounty Cancelled",
          color: "bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400",
          bubbleColor: "bg-red-50 dark:bg-red-950/50",
        };
      default:
        return {
          icon: <Clock className="h-4 w-4" />,
          label: log.type.replace(/_/g, " "),
          color: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
          bubbleColor: "bg-gray-50 dark:bg-gray-900/50",
        };
    }
  };

  const config = getLogConfig();

  const getMessage = () => {
    const content = log.content as any;
    
    switch (log.type) {
      case "AI_THOUGHT":
        return content.thought || "Agent is thinking...";
      case "USER_FEEDBACK":
        return content.feedback || "User sent feedback";
      case "BOUNTY_CREATED":
        return content.message || `Created bounty: ${content.title || "Untitled"}`;
      case "SKILL_ATTACHED":
        return content.message || `Attached skill: ${content.skillName || content.providerId || "Unknown"}`;
      case "BOUNTY_POSTED":
        return content.message || "Bounty posted to poidh";
      case "SUBMISSION_RECEIVED":
        return content.message || `New submission from ${content.submitter || "unknown"}`;
      case "AI_EVALUATION":
        return content.message || content.evaluation || "Evaluation complete";
      case "WINNER_SELECTED":
        return content.message || `Winner: ${content.winner || "unknown"}`;
      case "PAYMENT_SENT":
        return content.message || `Payment sent: ${content.amount || ""} ${content.asset || ""}`;
      case "BOUNTY_EXPIRED":
        return content.message || "Bounty has expired";
      case "BOUNTY_CANCELLED":
        return content.message || "Bounty was cancelled";
      case "SKILL_UI_ATTACHMENT":
        return content.message || "Skill UI attached";
      default:
        return content.message || JSON.stringify(content);
    }
  };

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      {/* Avatar */}
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${config.color}`}>
        {config.icon}
      </div>

      {/* Message Bubble */}
      <div className={`flex-1 max-w-[80%] ${isUser ? "text-right" : ""}`}>
        <div className={`inline-block rounded-lg px-4 py-3 ${config.bubbleColor} text-foreground`}>
          {/* Header with Pill Badge */}
          <div className={`flex items-center gap-2 mb-2 ${isUser ? "flex-row-reverse" : ""}`}>
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.color}`}>
              {config.icon}
              <span>{config.label}</span>
            </div>
            
            {log.confidenceScore && (
              <Badge variant="secondary" className="text-xs">
                {Math.round(log.confidenceScore * 100)}% confident
              </Badge>
            )}
            
            {log.isOptimistic && (
              <Badge variant="secondary" className="text-xs">
                {log.status === "failed" ? (
                  <span className="flex items-center gap-1 text-red-600">
                    <XCircle className="h-3 w-3" />
                    Failed
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Sending
                  </span>
                )}
              </Badge>
            )}
            
            <span className="text-xs opacity-60">
              {new Date(log.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>

          {/* Content */}
          <div className="text-sm leading-relaxed whitespace-pre-wrap">{getMessage()}</div>

          {/* Additional Details for Specific Log Types */}
          {renderLogDetails(log)}
        </div>
      </div>
    </div>
  );
}

function renderLogDetails(log: OptimisticLog) {
  const content = log.content as any;

  switch (log.type) {
    case "BOUNTY_POSTED":
      if (content.poidhUrl) {
        return (
          <div className="mt-3 pt-3 border-t border-border/20">
            <a
              href={content.poidhUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              View on poidh →
            </a>
          </div>
        );
      }
      break;

    case "AI_EVALUATION":
      if (content.score || content.reasoning) {
        return (
          <div className="mt-3 pt-3 border-t border-border/20 space-y-2">
            {content.score && (
              <div className="text-xs">
                <span className="font-medium">Score:</span> {content.score}
              </div>
            )}
            {content.reasoning && (
              <div className="text-xs">
                <span className="font-medium">Reasoning:</span> {content.reasoning}
              </div>
            )}
          </div>
        );
      }
      break;

    case "PAYMENT_SENT":
      if (content.txHash) {
        return (
          <div className="mt-3 pt-3 border-t border-border/20">
            <div className="text-xs">
              <span className="font-medium">Transaction:</span>{" "}
              <code className="text-xs bg-muted px-1 py-0.5 rounded">
                {content.txHash.slice(0, 10)}...{content.txHash.slice(-8)}
              </code>
            </div>
          </div>
        );
      }
      break;

    case "WINNER_SELECTED":
      if (content.winner || content.reason) {
        return (
          <div className="mt-3 pt-3 border-t border-border/20 space-y-2">
            {content.winner && (
              <div className="text-xs">
                <span className="font-medium">Winner:</span> {content.winner}
              </div>
            )}
            {content.reason && (
              <div className="text-xs">
                <span className="font-medium">Reason:</span> {content.reason}
              </div>
            )}
          </div>
        );
      }
      break;

    case "SKILL_ATTACHED":
      if (content.skillName || content.providerId) {
        return (
          <div className="mt-3 pt-3 border-t border-border/20">
            <div className="text-xs">
              <span className="font-medium">Skill:</span> {content.skillName || content.providerId}
            </div>
          </div>
        );
      }
      break;
  }

  return null;
}

