type Player = { destroy(): void };
type PlayerApi = {
  Player: new (target: HTMLElement, options: {
    videoId: string;
    width: string;
    height: string;
    playerVars: { origin: string; playsinline: number; autoplay: number };
    events: { onError: () => void; onReady: () => void };
  }) => Player;
};

declare global {
  interface Window {
    YT?: PlayerApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<PlayerApi> | undefined;

function loadApi(): Promise<PlayerApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (loading) return loading;
  loading = new Promise<PlayerApi>((resolve, reject) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      loading = undefined;
      delete window.onYouTubeIframeAPIReady;
      reject(new Error('YouTube player failed to load.'));
    }
    window.onYouTubeIframeAPIReady = () => {
      if (!window.YT?.Player) return fail();
      clearTimeout(timer);
      delete window.onYouTubeIframeAPIReady;
      resolve(window.YT);
    };
    script.onerror = fail;
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.append(script);
  });
  return loading;
}

export function mountPlayer(container: HTMLElement, id: string, status: (message: string) => void) {
  let disposed = false;
  let player: Player | undefined;
  const fail = () => {
    if (!disposed) status('YouTube playback is unavailable for this video or device.');
  };
  loadApi().then(api => {
    if (disposed) return;
    const target = document.createElement('div');
    container.replaceChildren(target);
    player = new api.Player(target, {
      videoId: id,
      width: '100%',
      height: '100%',
      playerVars: { origin: location.origin, playsinline: 1, autoplay: 0 },
      events: { onError: fail, onReady: () => { if (!disposed) status(''); } }
    });
  }).catch(fail);
  return () => {
    disposed = true;
    player?.destroy();
  };
}
