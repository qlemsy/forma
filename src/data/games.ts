import snake from "./games/snake.html?raw";
import memory from "./games/memory.html?raw";
import tictactoe from "./games/tictactoe.html?raw";
import clicker from "./games/clicker.html?raw";
import g2048 from "./games/g2048.html?raw";
import flappy from "./games/flappy.html?raw";
import breakout from "./games/breakout.html?raw";
import shooter from "./games/shooter.html?raw";
import aim from "./games/aim.html?raw";
import snakeCover from "../assets/games/snake.webp";
import memoryCover from "../assets/games/memory.webp";
import tictactoeCover from "../assets/games/tictactoe.webp";
import clickerCover from "../assets/games/clicker.webp";
import g2048Cover from "../assets/games/g2048.webp";
import flappyCover from "../assets/games/flappy.webp";
import breakoutCover from "../assets/games/breakout.webp";
import shooterCover from "../assets/games/shooter.webp";
import aimCover from "../assets/games/aim.webp";

export interface Game {
  id: string;
  title: string;
  desc: string;
  cover: string;
  tag: string;
  controls: string;
  colors: [string, string];
  html: string;
}

export const GAMES: Game[] = [
  { id: "snake", title: "Snake", desc: "Neon classic: smooth movement, particles and a growing tail.", tag: "Arcade", controls: "Arrows, WASD, swipe", colors: ["#22d3ee", "#0b1330"], cover: snakeCover, html: snake },
  { id: "g2048", title: "2048", desc: "Merge tiles to reach 2048. Glowing colors and smooth slides.", tag: "Puzzle", controls: "Arrows, WASD, swipe", colors: ["#818cf8", "#1e1b4b"], cover: g2048Cover, html: g2048 },
  { id: "flappy", title: "Birdie", desc: "Fly between the pipes: sunset, hills and parallax.", tag: "Arcade", controls: "Space, click, tap", colors: ["#38bdf8", "#fde68a"], cover: flappyCover, html: flappy },
  { id: "breakout", title: "Breakout", desc: "Smash neon bricks, catch the rebounds and clear levels.", tag: "Arcade", controls: "Mouse, touch, arrows", colors: ["#f43f5e", "#2a0a2a"], cover: breakoutCover, html: breakout },
  { id: "shooter", title: "Star Blaster", desc: "A space shooter: three enemy types, explosions and rising difficulty.", tag: "Action", controls: "Mouse, touch, arrows", colors: ["#a78bfa", "#0b0b2a"], cover: shooterCover, html: shooter },
  { id: "aim", title: "Aim Trainer", desc: "30 seconds, targets vanish faster every second. Build combos for more points.", tag: "Reflex", controls: "Mouse, tap", colors: ["#34d399", "#052e2b"], cover: aimCover, html: aim },
  { id: "memory", title: "Memory", desc: "Flip 3D cards and find the pairs in as few moves as possible.", tag: "Logic", controls: "Mouse, tap", colors: ["#8b5cf6", "#1e1b4b"], cover: memoryCover, html: memory },
  { id: "ttt", title: "Tic-tac-toe", desc: "Play against a bot: easy or unbeatable (minimax).", tag: "Board", controls: "Mouse, tap", colors: ["#f472b6", "#1e1b4b"], cover: tictactoeCover, html: tictactoe },
  { id: "clicker", title: "Space Clicker", desc: "Click the planet, buy farms and portals, and grow your income.", tag: "Clicker", controls: "Mouse, tap", colors: ["#f59e0b", "#3b1d6e"], cover: clickerCover, html: clicker },
];
