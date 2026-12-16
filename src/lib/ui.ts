import { Mod } from "./types";

export function escapeHtml(unsafe: string): string {
  if (!unsafe) return "";
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function formatCompactCount(num: number = 0): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(num);
}

export function createModCardElement(mod: Mod): HTMLAnchorElement {
  const card = document.createElement("a");
  card.href = `#/mod/${mod.id}`;
  card.className =
    "group relative block aspect-video bg-(--fw-surface) rounded-lg overflow-hidden border border-(--fw-border) hover-border-fw-accent focus:outline-none focus-fw-accent transition-colors";

  const plays = mod.plays || 0;
  const likes = mod.likes || 0;
  const favorites = mod.favorites || 0;

  const mediaHtml = mod.coverImageUrl
    ? `<img src="${escapeHtml(mod.coverImageUrl)}" alt="${escapeHtml(mod.title)}" loading="lazy" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 group-focus:scale-105" />`
    : `<div class="w-full h-full bg-(--fw-surface) flex flex-col items-center justify-center p-4 text-center select-none">
        <img src="/assets/logo.png" alt="" class="w-10 h-10 object-contain opacity-80 mb-2" />
        <span class="font-display font-extrabold text-sm tracking-wider uppercase text-zinc-400 line-clamp-1">${escapeHtml(mod.title)}</span>
      </div>`;

  card.innerHTML = `
    ${mediaHtml}
    <div class="absolute inset-0 bg-(--fw-bg)/85 opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-200 p-3.5 flex flex-col justify-between">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <h3 class="font-bold text-white text-sm sm:text-base leading-snug line-clamp-2">${escapeHtml(mod.title)}</h3>
          <p class="text-xs text-zinc-300 mt-0.5 truncate">by <span class="text-fw-accent font-semibold">${escapeHtml(mod.uploaderName || "Unknown")}</span></p>
        </div>
        ${
          mod.verified === false
            ? `<span class="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">Unverified</span>`
            : ""
        }
      </div>

      <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#342c61] text-xs font-semibold text-zinc-200 tabular-nums">
        <div class="flex items-center gap-3">
          <span class="flex items-center gap-1" title="Plays">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" class="text-fw-accent"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            ${formatCompactCount(plays)}
          </span>
          <span class="flex items-center gap-1" title="Likes">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-emerald-400"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
            ${formatCompactCount(likes)}
          </span>
          <span class="flex items-center gap-1" title="Favorites">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" class="text-amber-400"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            ${formatCompactCount(favorites)}
          </span>
        </div>
        <span class="text-[11px] font-bold uppercase tracking-wider text-fw-accent">Play &rarr;</span>
      </div>
    </div>
  `;

  return card;
}
