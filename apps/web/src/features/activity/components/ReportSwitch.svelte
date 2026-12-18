<script lang="ts">
  let {
    label,
    first,
    second,
    selectedSecond,
    onChange,
    compact = false,
  }: {
    label: string;
    first: string;
    second: string;
    selectedSecond: boolean;
    onChange: (second: boolean) => void;
    compact?: boolean;
  } = $props();
</script>

<div
  class="segments {compact ? 'md:w-56' : ''}"
  class:second={selectedSecond}
  role="group"
  aria-label={label}
>
  <button aria-pressed={!selectedSecond} onclick={() => onChange(false)}
    >{first}</button
  >
  <button aria-pressed={selectedSecond} onclick={() => onChange(true)}
    >{second}</button
  >
</div>

<style>
  .segments {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 3px;
    border-radius: 9px;
    background: color-mix(in srgb, var(--color-ink) 8%, var(--color-card));
  }
  .segments button {
    min-height: 36px;
    border-radius: 7px;
    font-size: 0.875rem;
    font-weight: 500;
  }
  @media (width < 744px) {
    .segments button {
      min-height: 2.375rem;
      position: relative;
    }
    .segments button::after {
      content: "";
      position: absolute;
      inset: -3px 0;
    }
  }
  .segments::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 3px auto 3px 3px;
    width: calc(50% - 3px);
    border-radius: 7px;
    background: var(--color-card);
    box-shadow: 0 1px 4px #0002;
  }
  .segments.second::before {
    transform: translateX(100%);
  }
  @media (prefers-reduced-motion: no-preference) {
    .segments::before {
      transition: transform 185ms cubic-bezier(0.22, 0.8, 0.26, 1);
    }
  }
  .segments button[aria-pressed="true"] {
    color: var(--color-steel);
    font-weight: 650;
  }
</style>
