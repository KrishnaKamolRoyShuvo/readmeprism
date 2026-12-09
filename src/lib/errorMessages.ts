export type FriendlyErrorContext = 'github' | 'cv' | 'ai' | 'export' | 'media';

export interface FriendlyError {
  title: string;
  message: string;
  canRetry: boolean;
}

/**
 * Translates raw network, API, or browser exceptions into clear, empathetic,
 * non-technical messages with explicit retry guidance.
 */
export function formatFriendlyError(
  err: unknown,
  context: FriendlyErrorContext
): FriendlyError {
  const rawName = err instanceof Error ? err.name : '';
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  const lower = rawMsg.toLowerCase();

  // 1. Offline / Network unreachable
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('load failed') ||
    (rawName === 'TypeError' && lower.includes('fetch'))
  ) {
    return {
      title: 'Connection unavailable',
      message:
        'Unable to reach the server right now. Check your internet connection and try again.',
      canRetry: true,
    };
  }

  // 2. Request timeout / AbortError
  if (rawName === 'AbortError' || lower.includes('timed out') || lower.includes('aborted')) {
    return {
      title: 'Request timed out',
      message: 'The server took too long to respond. Please try again in a moment.',
      canRetry: true,
    };
  }

  // 3. Rate limit (GitHub or AI)
  if (lower.includes('429') || lower.includes('rate limit') || lower.includes('too many')) {
    return {
      title: 'Temporarily rate-limited',
      message:
        context === 'github'
          ? 'GitHub lookup limit reached for this minute. Wait a moment and try again.'
          : 'Too many requests in a short time. Wait a moment and try again.',
      canRetry: true,
    };
  }

  // 4. GitHub 404 / invalid username
  if (
    context === 'github' &&
    (lower.includes('not found') || lower.includes('404') || lower.includes('invalid github'))
  ) {
    return {
      title: 'GitHub profile not found',
      message:
        'We could not find that GitHub username. Double-check the spelling and try again.',
      canRetry: false,
    };
  }

  // 5. Upstream Worker / 5xx server error (never leak raw status codes or secret names)
  if (
    lower.includes('worker') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('500') ||
    lower.includes('gemini') ||
    lower.includes('api returned status')
  ) {
    return {
      title: 'Service reconnecting',
      message:
        'Our sync service is temporarily reconnecting. Please try again in a few seconds.',
      canRetry: true,
    };
  }

  // 6. Context-specific safe messages
  if (context === 'cv') {
    if (
      lower.includes('password-protected') ||
      lower.includes('scanned image') ||
      lower.includes('10 mb') ||
      lower.includes('please upload') ||
      lower.includes('valid pdf')
    ) {
      return {
        title: 'Could not read resume',
        message: rawMsg,
        canRetry: false,
      };
    }
    return {
      title: 'Could not process resume',
      message:
        'We had trouble reading that file. Try exporting a fresh PDF, DOCX, TXT, or MD resume and upload again.',
      canRetry: true,
    };
  }

  if (context === 'export') {
    return {
      title: 'Export interrupted',
      message:
        'Could not finish packaging your ZIP file. Try removing oversized media or exporting again.',
      canRetry: true,
    };
  }

  if (context === 'media') {
    if (lower.includes('exceeds') || lower.includes('unsupported file')) {
      return {
        title: 'Media not accepted',
        message: rawMsg,
        canRetry: false,
      };
    }
    return {
      title: 'Media upload failed',
      message: 'Could not save that image or GIF locally. Try a smaller PNG, JPG, WEBP, or GIF.',
      canRetry: true,
    };
  }

  return {
    title: 'Something went wrong',
    message: 'Unable to complete that request right now. Please try again.',
    canRetry: true,
  };
}
