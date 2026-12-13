import { HttpErrorResponse } from '@angular/common/http';

export function extractApiErrorMessage(
  error: HttpErrorResponse,
  fallback = 'An unexpected error occurred. Please try again.'
): string {
  if (error.status === 0) {
    return 'Unable to reach the server. Make sure the backend is running.';
  }

  if (typeof error.error === 'string') {
    try {
      const parsed = JSON.parse(error.error) as { message?: string };
      if (parsed.message) {
        return parsed.message;
      }
    } catch {
      // Ignore non-JSON string error bodies
    }
  }

  return (error.error as { message?: string } | null)?.message || fallback;
}
