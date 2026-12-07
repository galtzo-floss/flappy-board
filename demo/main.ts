import { mount } from "svelte";
import "../src/lib/themes/neon.css";
import "../src/lib/themes/neutral.css";
import "../src/lib/themes/palmyra.css";
import Demo from "./Demo.svelte";
import "./palmyra-sample.css";

mount(Demo, { target: document.getElementById("app")! });
