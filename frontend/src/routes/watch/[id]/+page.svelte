<script lang="ts">
  import { page } from '$app/state';
  import { mountPlayer } from '$lib/player';
  import { lastPage } from '$lib/search';

  const id = $derived(page.params.id ?? '');
  const valid = $derived(/^[a-zA-Z0-9_-]{11}$/.test(id));
  const recent = lastPage();
  const video = $derived(recent?.results.items.find(item => item.id === id));
  let container: HTMLDivElement;
  let status = $state('');

  $effect(() => {
    if (!valid) return;
    status = 'Loading YouTube player…';
    return mountPlayer(container, id, message => { status = message; });
  });
</script>

<svelte:head><title>{video?.title ?? 'Watch'} · Afterglow</title></svelte:head>
<a class="back inline-flex min-h-11 items-center" href={recent?.url ?? '/'}>
  ← {recent ? 'Back to results' : 'Discover'}
</a>
{#if valid}
  <div class="player" bind:this={container}></div>
  {#if status}<p class="mt-3" role="status">{status}</p>{/if}
  <h1 class="mt-6">{video?.title ?? 'YouTube video'}</h1>
  {#if video}<p class="mt-2">{video.channel}</p>{/if}
  <p class="mt-5 text-sm">In a vehicle, watch only while safely parked. Device and YouTube restrictions apply.</p>
{:else}
  <p role="alert">Invalid video ID.</p>
{/if}

<style>
  .player { width: 100%; min-width: 200px; min-height: 200px; aspect-ratio: 16/9; background: black; }
  .player :global(iframe) { display: block; width: 100%; height: 100%; min-height: 200px; }
</style>
