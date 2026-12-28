<script lang="ts">
  import { page } from '$app/state';
  import '../app.css';

  let { children } = $props();
  const lab = $derived(page.url.pathname === '/lab');
</script>

<header class="shell flex items-center justify-between gap-3">
  <a href="/" class="brand flex items-center gap-2">
    <img src="/mark.svg" width="36" height="36" alt="" />Afterglow
  </a>
  <nav class="flex gap-1" aria-label="Main">
    <a href="/" aria-current={!lab ? 'page' : undefined}>
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5z"/></svg>
      Discover
    </a>
    <a href="/lab" aria-current={lab ? 'page' : undefined}>
      <svg viewBox="0 0 24 24"><path d="M8 3h8m-6 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8"/></svg>
      Media lab
    </a>
  </nav>
</header>
<main class="shell">{@render children()}</main>
<footer class="shell flex flex-wrap justify-between gap-3">
  <span>Afterglow</span>
  {#if lab}
    <span>Local files only</span>
  {:else}
    <a href="https://www.youtube.com/">Search and playback by YouTube ↗</a>
  {/if}
</footer>
