<script lang="ts">
  import { FlappyBoard } from "../src/lib/index.js";
  import { groups, oauth2Stats } from "./data.js";

  // ?static stops rotation in the interactive boards, for screenshot tests.
  const still =
    typeof location !== "undefined" &&
    new URLSearchParams(location.search).has("static");
  const interval = still ? 0 : 4000;

  type Scheme = "auto" | "light" | "dark";
  let scheme = $state<Scheme>("auto");
  $effect(() => {
    if (scheme === "auto") delete document.documentElement.dataset.colorScheme;
    else document.documentElement.dataset.colorScheme = scheme;
  });

  const themes = [
    { name: "neutral, light", theme: "neutral", scheme: "light" },
    { name: "neutral, dark", theme: "neutral", scheme: "dark" },
    { name: "neon", theme: "neon", scheme: "dark" },
    { name: "palmyra, light", theme: "palmyra", scheme: "light" },
    { name: "palmyra, dark", theme: "palmyra", scheme: "dark" },
  ] as const;

  const palmyraRows = ["Letter to LDS", "Statistics", "Open records"].map(
    (value) => ({ label: "Palmyra", value }),
  );
</script>

<header class="demo">
  <h1>flappy-board</h1>
  <p>
    A themeable split-flap board for Svelte 5, with a
    <code>&lt;flappy-board&gt;</code> custom element for everything else.
    <a href="https://github.com/galtzo-floss/flappy-board">GitHub</a> ·
    <a href="https://www.npmjs.com/package/flappy-board">npm</a> ·
    <a href="#animated-svg">Animated SVG demo</a>
  </p>
  <fieldset class="scheme">
    <legend>Page color scheme</legend>
    {#each ["auto", "light", "dark"] as const as option (option)}
      <label>
        <input type="radio" name="scheme" value={option} bind:group={scheme} />
        {option}
      </label>
    {/each}
  </fieldset>
</header>

<main class="demo">
  <section id="full" aria-labelledby="full-title">
    <h2 id="full-title">Full</h2>
    <p>Homepage board with switchable groups. Hover or focus to pause.</p>
    <FlappyBoard
      class="flappy-theme-neutral"
      {groups}
      {interval}
      rowsPerPage={6}
      label="Peter Boling's gems by downloads"
    />
  </section>

  <section id="compact" aria-labelledby="compact-title">
    <h2 id="compact-title">Compact</h2>
    <p>One row for a docs header. It never grows past one line.</p>
    <FlappyBoard
      class="flappy-theme-neutral"
      variant="compact"
      rows={oauth2Stats}
      {interval}
      label="oauth2 stats"
    />
  </section>

  <section id="themes" aria-labelledby="themes-title">
    <h2 id="themes-title">Themes</h2>
    <div class="themes">
      {#each themes as t (t.name)}
        <div
          class="swatch"
          class:palmyra-sample={t.theme === "palmyra"}
          class:dark={t.theme === "palmyra" && t.scheme === "dark"}
          data-color-scheme={t.scheme}
        >
          <h3>{t.name}</h3>
          {#if t.theme === "palmyra"}
            <FlappyBoard
              class="flappy-theme-palmyra"
              variant="compact"
              rows={palmyraRows}
              layout="stacked"
              valueAlign="start"
              {interval}
              label="Palmyra"
            />
          {:else}
            <FlappyBoard
              class="flappy-theme-{t.theme}"
              {groups}
              {interval}
              rowsPerPage={4}
              labelWidth={11}
              controls={false}
              label="Gems, {t.name} theme"
            />
          {/if}
        </div>
      {/each}
    </div>
  </section>

  <section id="reduced-motion" aria-labelledby="reduced-title">
    <h2 id="reduced-title">Reduced motion</h2>
    <p>
      Forced on here with <code>reducedMotion</code>. The board starts still and
      Next changes it without the flap animation. By default the board follows
      your system setting.
    </p>
    <FlappyBoard
      class="flappy-theme-neutral"
      {groups}
      {interval}
      rowsPerPage={3}
      reducedMotion
      label="Gems, reduced motion"
    />
  </section>
</main>

<style>
  .scheme {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    border: 0;
    padding: 0;
    margin: 0;
  }
  .scheme legend {
    float: left;
    margin-right: 0.5rem;
  }
  .themes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
    gap: 1rem;
  }
  .swatch {
    padding: 1rem;
    border-radius: 0.75rem;
    background: var(--page-bg);
    color: var(--page-fg);
  }
</style>
