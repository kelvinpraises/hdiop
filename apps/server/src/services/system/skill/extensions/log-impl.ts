/**
 * Log Extension for Skills
 *
 * Allows skills to attach UI visualizations to agent logs via RPC.
 */

export class LogExtension {
  constructor(
    private rpcUrl: string,
    private portfolioId: number,
    private bountyActionId: number | null,
  ) {}

  /**
   * Attach a UI visualization to the current agent execution
   *
   * @param params.type - Attachment type (currently only 'ui')
   * @param params.title - Title shown on pill in chat
   * @param params.summary - Optional preview text
   * @param params.url - Relative path to UI file in skill
   * @param params.data - Data passed to UI (max 10KB)
   */
  async attach(params: {
    type: "ui";
    title: string;
    summary?: string;
    url: string;
    data: Record<string, any>;
  }): Promise<void> {
    // Validate data size
    const dataSize = JSON.stringify(params.data).length;
    if (dataSize > 10240) {
      throw new Error(`Attachment data exceeds 10KB limit (${dataSize} bytes)`);
    }

    const response = await fetch(`${this.rpcUrl}/logAttachment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        portfolioId: this.portfolioId,
        bountyActionId: this.bountyActionId,
        type: params.type,
        title: params.title,
        summary: params.summary ?? null,
        url: params.url,
        data: params.data,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Log attachment RPC failed: ${error.message}`);
    }
  }
}
