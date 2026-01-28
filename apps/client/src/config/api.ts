/**
 * API configuration for the hdiop client
 */

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

/**
 * Get the full API endpoint URL
 */
export function getApiUrl(path: string = ""): string {
  return `${API_URL}${path}`;
}
