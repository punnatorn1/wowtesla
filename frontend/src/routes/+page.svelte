<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import Topics from '$lib/Topics.svelte';
  import { discoveryUrl, getResults, type Results } from '$lib/search';

  const query = $derived(page.url.searchParams.get('q')?.trim() ?? '');
  const token = $derived(page.url.searchParams.get('page'));
  let input = $state('');
  let results = $state<Results>();
  let failure = $state('');
  let attempt = $state(0);
  let searchBox: HTMLInputElement;
  const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

  $effect(() => {
    input = query;
    failure = '';
    results = undefined;
    if (!query) return;
    const controller = new AbortController();
    const signal = controller.signal;
    getResults(discoveryUrl(query, token), signal, attempt > 0)
      .then(data => { if (!signal.aborted) results = data; })
      .catch(error => { if (!signal.aborted) failure = error.message; });
    return () => controller.abort();
  });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!input.trim()) return searchBox.focus();
    if (query === input.trim() && !token) attempt++;
    else void goto(discoveryUrl(input));
  }

  function shortcut(event: KeyboardEvent) {
    if (event.key === '/' && document.activeElement !== searchBox && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      searchBox.focus();
    }
  }
</script>

<svelte:head><title>{query || 'Discover'} · Afterglow</title></svelte:head>
<svelte:window onkeydown={shortcut} />
<section class:hero={!query} class:compact={!!query}>
  {#if !query}
    <h1>What’s on<br/>your <em>horizon?</em></h1>
  {/if}
  <form role="search" onsubmit={submit}>
    <svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
    <input type="search" bind:this={searchBox} bind:value={input} placeholder="Search YouTube" aria-label="Search YouTube" maxlength="120" required />
    <kbd class="hidden sm:block">/</kbd>
    <button type="submit" class="primary" aria-label="Search">
      <span class="hidden sm:inline">Search</span>
      <svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
    </button>
  </form>
</section>
{#if !query}
  <Topics />
{:else}
  <h1 class="results-title">YouTube results for “{query}”</h1>
  {#if failure}
    <div class="notice" role="alert">
      <p>{failure}</p>
      <button onclick={() => attempt++}>Try again</button>
    </div>
  {:else if !results}
    <p role="status">Searching YouTube…</p>
    <div class="cards mt-5" aria-hidden="true">
      {#each Array(6) as _}<div class="poster motion-safe:animate-pulse"></div>{/each}
    </div>
  {:else}
    {#if !results.items.length}
      <p class="notice" role="status">No videos found. Try a different search.</p>
    {/if}
    <div class="cards">
      {#each results.items as video}
        <a class="result" href={'/watch/' + video.id}>
          <img class="poster" alt="" src={video.thumbnail} loading="lazy"/>
          <h2 class="line-clamp-2">{video.title}</h2>
          <p>{video.channel} · <time datetime={video.published}>{date.format(new Date(video.published))}</time></p>
        </a>
      {/each}
    </div>
    <nav class="mt-10 flex justify-center gap-4" aria-label="Result pages">
      {#if results.previous}<a class="button" href={discoveryUrl(query, results.previous)}>← Previous</a>{/if}
      {#if results.next}<a class="button" href={discoveryUrl(query, results.next)}>Next →</a>{/if}
    </nav>
  {/if}
{/if}
