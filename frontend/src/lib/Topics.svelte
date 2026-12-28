<script lang="ts">
  import { discoveryUrl } from './search';

  const topics = [
    ['Music', 'live music sessions', '#ff9c80'],
    ['Travel', 'cinematic travel films', '#7ddbc0'],
    ['Science', 'science documentaries', '#b7a0ff'],
    ['Gaming', 'indie games', '#f289b8'],
    ['Film', 'short films', '#ffc675'],
    ['Tech', 'technology reviews', '#88bcff']
  ];
</script>

<h2 class="mt-10 mb-5">Explore by topic</h2>
<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
  {#each topics as [label, query, color]}
    <a class="topic" href={discoveryUrl(query)} style:--tone={color}>
      <svg viewBox="0 0 120 92" aria-hidden="true">
        {#if label === 'Music'}
          <circle cx="60" cy="46" r="39" fill="currentColor" fill-opacity=".15"/>
          {#each [33,28,23,14,4] as r}<circle cx="60" cy="46" {r}/>{/each}
          <path d="m35 37 16-16m16 50 17-17" stroke-width="4"/>
        {:else if label === 'Travel'}
          <circle cx="83" cy="26" r="15" fill="currentColor"/>
          <path d="m7 75 39-59 27 43 14-17 27 33zm22-33 15 4 4-7 14 3m-1 33 12-16M15 82h87"/>
        {:else if label === 'Science'}
          <g transform="rotate(-26 60 46)">
            <circle cx="60" cy="46" r="33" fill="currentColor" fill-opacity=".18"/>
            <path d="M28 39C-43 58 162 58 92 39M28 44C-55 66 174 66 92 44M39 23h42M32 31h56m-50 39h44"/>
          </g>
          <path d="M13 17h12m-6-6v12m77 47h10m-5-5v10"/>
        {:else if label === 'Gaming'}
          <path fill="currentColor" fill-opacity=".16" d="M31 23Q49 19 60 26Q72 19 89 23C110 28 120 97 95 74L80 60H40L25 74C0 97 9 28 31 23Z"/>
          <path d="M28 42h20M38 32v20" stroke-width="5"/><circle cx="78" cy="46" r="4"/><circle cx="90" cy="37" r="4"/>
        {:else if label === 'Film'}
          <path d="M23 41h75v39H23zm0 0-4-15L92 7l4 15zm14-20 13 13m5-18 13 13m5-18 13 13M24 55h74M37 55l12-14m10 14 12-14m10 14 12-14"/>
        {:else}
          <rect x="34" y="20" width="52" height="52" rx="6"/>
          <rect x="46" y="32" width="28" height="28" rx="3" fill="currentColor" fill-opacity=".4"/>
          {#each [0,90,180,270] as angle}
            <path transform={'rotate(' + angle + ' 60 46)'} d="M42 8v12M54 8v12M66 8v12M78 8v12"/>
          {/each}
        {/if}
      </svg>
      <span class="flex justify-between items-center">{label}<span aria-hidden="true">↗</span></span>
    </a>
  {/each}
</div>

<style>
  .topic {
    border: 1px solid #ffffff10;
    background: linear-gradient(150deg, color-mix(in srgb, var(--tone) 23%, #15161b), #191a20);
    padding: 18px;
    border-radius: 16px;
    font-weight: 600;
  }
  .topic svg { color: var(--tone); width: 85%; height: 94px; margin: 6px auto 22px; stroke-width: 2; }
  .topic span span { color: var(--tone); }
  .topic:hover { border-color: var(--tone); }
</style>
