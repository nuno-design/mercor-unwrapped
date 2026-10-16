// Use a native share sheet where available, with clipboard fallback on desktop.
export async function shareContent(data) {
  if (navigator.share) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
    }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(data.url || data.text);
    return 'copied';
  }
  throw new Error('Sharing is not available in this browser.');
}
