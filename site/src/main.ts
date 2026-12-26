import "./style.css";

declare global {
  interface Window {
    AsciinemaPlayer?: {
      create: (src: string, el: HTMLElement, options: Record<string, unknown>) => void;
    };
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const player = document.getElementById("player");
  if (!player || !window.AsciinemaPlayer) return;
  window.AsciinemaPlayer.create("/evidence/testnet-demo-20261223.cast", player, {
    autoplay: false,
    loop: false,
    speed: 1,
    poster: "npt:0:19",
    preload: true,
    theme: "asciinema",
    fit: "width",
  });
});
