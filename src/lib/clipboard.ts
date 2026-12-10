export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* fall through to legacy textarea selection */
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const legacyExec = (document as unknown as { execCommand?: (cmd: string) => boolean }).execCommand;
    const copied = typeof legacyExec === 'function' ? legacyExec.call(document, 'copy') : false;
    document.body.removeChild(ta);
    return copied;
  } catch {
    return false;
  }
}
