// This function is serialized by chrome.scripting: keep all dependencies inside it.
export function inspectMedia(): boolean[] {
  try {
    const player = document.querySelector('#movie_player') as
      (Element & { getPlayerState?: () => number }) | null;
    if (typeof player?.getPlayerState === 'function') return [player.getPlayerState() === 1];
  } catch {
    /* Custom players can disappear during navigation. */
  }
  const state = navigator.mediaSession?.playbackState;
  return state === 'playing' ? [true] : state === 'paused' ? [false] : [];
}
