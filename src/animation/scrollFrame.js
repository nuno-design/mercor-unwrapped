const subscribers = new Set();

// Run scroll-linked visuals immediately after Lenis updates the native scroll
// position, before the browser paints that same frame.
export function publishScrollFrame(time, scroll) {
  subscribers.forEach(callback => callback(time, scroll));
}

export function subscribeScrollFrame(callback) {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}
