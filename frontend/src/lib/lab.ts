import { decodeIvf } from './ivf.ts';

export type Metrics = {
  frames: number;
  fps: number;
  offset: number | null;
  size: string;
};

export function startLab(file: File, canvas: HTMLCanvasElement, volume: number,
                         report: (metrics: Metrics) => void, finish: (error?: string) => void) {
  const controller = new AbortController();
  const { signal } = controller;
  const context = canvas.getContext('2d', { alpha: false });
  let gain: GainNode | undefined;
  let frames = 0;
  let started = 0;
  let lastReport = 0;
  let offset: number | null = null;

  function update(now: number) {
    if (!frames) return;
    report({
      frames, fps: (frames - 1) * 1000 / Math.max(1, now - started), offset,
      size: canvas.width + ' × ' + canvas.height
    });
    lastReport = now;
  }

  function draw(source: VideoFrame | HTMLVideoElement, width: number, height: number) {
    if (!context) throw new Error('Canvas is unavailable.');
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.drawImage(source, 0, 0, width, height);
    const now = performance.now();
    if (!frames++) started = now;
    if (frames === 1 || now - lastReport >= 250) update(now);
  }

  async function nativePlayback() {
    const video = document.createElement('video');
    if (!video.requestVideoFrameCallback || typeof AudioContext === 'undefined')
      throw new Error('This browser lacks video frame callbacks or Web Audio.');
    const audio = new AudioContext();
    const url = URL.createObjectURL(file);
    let callback = 0;
    try {
      video.src = url;
      gain = audio.createGain();
      gain.gain.value = volume;
      audio.createMediaElementSource(video).connect(gain).connect(audio.destination);
      await new Promise<void>((resolve, reject) => {
        function present(_: number, metadata: VideoFrameCallbackMetadata) {
          if (signal.aborted) return;
          try {
            offset = (metadata.mediaTime - video.currentTime) * 1000;
            draw(video, video.videoWidth, video.videoHeight);
            callback = video.requestVideoFrameCallback(present);
          } catch (error) {
            reject(error);
          }
        }
        callback = video.requestVideoFrameCallback(present);
        video.onended = () => frames ? resolve() : reject(new Error('No video frames were presented.'));
        video.onerror = () => reject(new Error('Cannot play this file. Try a supported MP4 or WebM.'));
        signal.addEventListener('abort', () => resolve(), { once: true });
        Promise.all([audio.resume(), video.play()]).catch(reject);
      });
    } finally {
      video.cancelVideoFrameCallback(callback);
      video.onended = null;
      video.onerror = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      await audio.close();
    }
  }

  const playback = /\.ivf$/i.test(file.name)
    ? decodeIvf(file, frame => draw(frame, frame.displayWidth, frame.displayHeight), signal)
    : nativePlayback();
  playback.then(() => {
    if (signal.aborted) return;
    update(performance.now());
    finish();
  }).catch(error => { if (!signal.aborted) finish(error.message); });

  return {
    stop: () => controller.abort(),
    setVolume(value: number) {
      if (gain) gain.gain.setTargetAtTime(value, gain.context.currentTime, 0.015);
    }
  };
}
