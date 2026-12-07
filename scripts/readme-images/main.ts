import { mount, type ComponentProps } from "svelte";
import { FlappyBoard } from "../../src/lib/index.js";
import "../../src/lib/themes/neon.css";
import "../../src/lib/themes/neutral.css";
import { groups, oauth2Stats } from "../../demo/data.js";

type Props = ComponentProps<typeof FlappyBoard>;
type Shot = { scheme: "light" | "dark"; width: number; props: Props };

// Each shot is one board. scripts/readme-images.mjs captures them by name.
const shots: Record<string, Shot> = {
  hero: {
    scheme: "dark",
    width: 860,
    props: {
      groups,
      rowsPerPage: 6,
      interval: 1500,
      class: "flappy-theme-neutral",
    },
  },
  "theme-neutral-light": {
    scheme: "light",
    width: 860,
    props: {
      groups,
      rowsPerPage: 4,
      interval: 0,
      class: "flappy-theme-neutral",
    },
  },
  "theme-neutral-dark": {
    scheme: "dark",
    width: 860,
    props: {
      groups,
      rowsPerPage: 4,
      interval: 0,
      class: "flappy-theme-neutral",
    },
  },
  "theme-neon": {
    scheme: "dark",
    width: 860,
    props: {
      groups,
      rowsPerPage: 4,
      interval: 0,
      controls: false,
      class: "flappy-theme-neon",
    },
  },
  compact: {
    scheme: "light",
    width: 520,
    props: {
      rows: oauth2Stats,
      variant: "compact",
      interval: 0,
      class: "flappy-theme-neutral",
    },
  },
  "compact-narrow": {
    scheme: "light",
    width: 300,
    props: {
      rows: oauth2Stats,
      variant: "compact",
      interval: 0,
      class: "flappy-theme-neutral",
    },
  },
  narrow: {
    scheme: "dark",
    width: 375,
    props: {
      groups,
      rowsPerPage: 3,
      interval: 0,
      controls: false,
      class: "flappy-theme-neutral",
    },
  },
};

const name = new URLSearchParams(location.search).get("shot") ?? "hero";
const shot = shots[name];
if (!shot) throw new Error(`Unknown shot: ${name}`);
const target = document.getElementById("shot")!;
target.dataset.colorScheme = shot.scheme;
document.body.dataset.colorScheme = shot.scheme;
target.style.width = `${shot.width}px`;
mount(FlappyBoard, { target, props: shot.props });

// Read by scripts/readme-images.mjs.
Object.assign(window, { __shots: Object.keys(shots) });
document.body.dataset.ready = "true";
