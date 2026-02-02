import { useEffect, useRef, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";

export interface AuditLogMessage {
  id: number;
  type: string;
  content: Record<string, any>;
  confidenceScore: number | null;
  isInternal: boolean;
  createdAt: string;
}

interface UseBountyStreamResult {
  logs: AuditLogMessage[];
  isConnected: boolean;
  error: string | null;
}

export function useBountyStream(bountyActionId: number | null): UseBountyStreamResult {
  const [logs, setLogs] = useState<AuditLogMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const { getAccessToken } = usePrivy();

  useEffect(() => {
    if (!bountyActionId) {
      return;
    }

    let isMounted = true;

    const connect = async () => {
      try {
        const token = await getAccessToken();
        if (!token || !isMounted) return;

        const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:4848";
        const url = `${apiUrl}/events/bounties/${bountyActionId}?token=${encodeURIComponent(token)}`;

        const eventSource = new EventSource(url);
        eventSourceRef.current = eventSource;

        eventSource.onopen = () => {
          if (isMounted) {
            setIsConnected(true);
            setError(null);
          }
        };

        eventSource.onmessage = (event) => {
          if (!isMounted) return;

          try {
            const message = JSON.parse(event.data);

            // Only handle real-time audit logs, not initial batch
            if (message.type === "audit-log") {
              setLogs((prev) => {
                // Deduplicate by ID
                if (prev.some((log) => log.id === message.data.id)) {
                  return prev;
                }
                return [...prev, message.data];
              });
            }
          } catch (err) {
            console.error("[SSE] Error parsing message:", err);
          }
        };

        eventSource.onerror = () => {
          if (isMounted) {
            setIsConnected(false);
            setError("Connection error. Retrying...");
          }
        };
      } catch (err) {
        console.error("[SSE] Error connecting:", err);
        if (isMounted) {
          setError("Failed to connect");
        }
      }
    };

    connect();

    return () => {
      isMounted = false;
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [bountyActionId, getAccessToken]);

  return { logs, isConnected, error };
}

