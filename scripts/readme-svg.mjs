import { writeFile } from "node:fs/promises";
import { generateSvg } from "flappy-board/svg";

await writeFile(
  new URL("../docs/images/animated-board.svg", import.meta.url),
  generateSvg({
    label: "Flight 17",
    phrases: ["On time", "Boarding", "Departed"],
  }),
);
