<script lang="ts">
  import { onMount } from 'svelte';
  import { startLab, type Metrics } from '$lib/lab';

  let desktop = $state(false);
  let file = $state<File>();
  let canvas: HTMLCanvasElement;
  let volume = $state(0.7);
  let metrics = $state<Metrics>();
  let session = $state.raw<ReturnType<typeof startLab>>();
  let message = $state('');
  const ivf = $derived(/\.ivf$/i.test(file?.name ?? ''));

  function stop() {
    session?.stop();
    session = undefined;
    message = '';
  }

  onMount(() => {
    const media = matchMedia('(min-width: 900px) and (pointer: fine) and (hover: hover)');
    function check() {
      desktop = media.matches;
      if (!desktop) {
        stop();
        file = undefined;
        metrics = undefined;
      }
    }
    check();
    media.addEventListener('change', check);
    return () => {
      media.removeEventListener('change', check);
      stop();
    };
  });

  function play() {
    if (!file || !desktop || session) return;
    metrics = undefined;
    message = '';
    session = startLab(file, canvas, volume, data => metrics = data, error => {
      session = undefined;
      message = error || 'Playback complete.';
    });
  }
</script>

<svelte:head><title>Media lab · Afterglow</title></svelte:head>
<h1>Media lab</h1>
{#if desktop}
  <p class="mt-3">Choose a file you have permission to use. Processing stays in this tab.</p>
  <div class="mt-8 grid grid-cols-[1fr_300px] items-start gap-6">
    <canvas bind:this={canvas} width="640" height="360" aria-label="Local video frames"></canvas>
    <section class="notice space-y-5">
      <label class="block">Local video
        <input type="file" accept="video/mp4,video/webm,.ivf" class="mt-3 w-full text-sm file:cursor-pointer file:rounded-lg file:bg-zinc-700 file:p-3 file:mr-2"
          onchange={event => {
            stop();
            file = event.currentTarget.files?.[0];
            metrics = undefined;
            canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
          }}/>
      </label>
      <p class="text-sm">{ivf ? 'VP8 IVF · WebCodecs · Silent' : 'MP4 / WebM · Browser sync + Web Audio'}</p>
      {#if !ivf}
        <label class="block">Gain · {Math.round(volume * 100)}%
          <input class="block w-full mt-2 accent-orange-400" type="range" min="0" max="1" step="0.01"
            bind:value={volume} oninput={event => session?.setVolume(event.currentTarget.valueAsNumber)}/>
        </label>
      {/if}
      <button class="primary w-full" disabled={!file} onclick={() => session ? stop() : play()}>
        {session ? 'Stop' : 'Play'}
      </button>
      <p role="status">{message}</p>
      <dl class="grid grid-cols-2 gap-3 text-sm tabular-nums">
        <dt>Resolution</dt><dd>{metrics?.size ?? '—'}</dd>
        <dt>Frames</dt><dd>{metrics?.frames ?? 0}</dd>
        <dt>Average FPS</dt><dd>{metrics?.fps.toFixed(1) ?? '—'}</dd>
        <dt>Frame offset</dt><dd>{metrics?.offset == null ? '—' : metrics.offset.toFixed(1) + ' ms'}</dd>
      </dl>
    </section>
  </div>
  <p class="mt-6 text-sm">Frame offset compares the displayed frame timestamp with the media clock. It does not measure speaker latency.</p>
{:else}
  <p class="notice mt-6">Use a desktop browser with a mouse or trackpad and a window at least 900 pixels wide.</p>
{/if}

<style>
  canvas { width: 100%; max-height: 70vh; object-fit: contain; background: black; border-radius: 16px; }
  dd { text-align: right; color: var(--accent); }
</style>
