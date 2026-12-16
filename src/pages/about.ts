export function renderAbout(container: HTMLElement) {
  container.innerHTML = `
    <div class="max-w-5xl mx-auto px-4 sm:px-6 py-10 w-full space-y-8">
      <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 sm:p-8">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div class="max-w-2xl">
            <div class="flex items-center gap-2 mb-3">
              <img src="/assets/logo.png" alt="" class="w-5 h-5 object-contain" />
              <span class="text-[11px] font-bold uppercase tracking-widest text-fw-accent">HTML5 Rhythm Portal</span>
            </div>
            <h1 class="font-display text-3xl sm:text-4xl font-extrabold text-white uppercase tracking-tight mb-3">
              About Funkin' Web
            </h1>
            <p class="text-sm sm:text-base text-zinc-300 leading-relaxed">
              Funkin' Web is an open browser arcade built for Friday Night Funkin' players and mod creators. Inspired by classic web game portals like KBH Games, Snokido, and Gamaverse, every playable release runs directly inside your browser with zero installers required.
            </p>
          </div>
          <div class="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <a href="#/" class="px-5 py-2.5 rounded-md bg-fw-gradient text-white text-sm font-bold text-center transition-all">
              Browse Mods
            </a>
            <a href="#/upload" class="px-5 py-2.5 rounded-md bg-(--fw-surface-2) hover:bg-[#251f49] border border-[#342c61] text-zinc-200 text-sm font-bold text-center transition-colors">
              Submit a Mod
            </a>
          </div>
        </div>
      </section>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
        <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 class="text-base font-bold text-white uppercase tracking-wide mb-2">Instant Browser Play</h2>
            <p class="text-sm text-zinc-400 leading-relaxed mb-4">
              Every mod page launches directly inside a widescreen theater frame with fullscreen mode, optional offline HTML downloads, and one-click about:blank cloaking.
            </p>
          </div>
          <div class="bg-(--fw-well) border border-(--fw-border) rounded-md p-3 text-xs font-mono text-zinc-300 space-y-1.5">
            <div class="flex justify-between"><span class="text-zinc-500">Notes:</span> <span>Arrows / WASD / DFJK</span></div>
            <div class="flex justify-between"><span class="text-zinc-500">Confirm:</span> <span>Enter / Space</span></div>
            <div class="flex justify-between"><span class="text-zinc-500">Volume:</span> <span>+ / - / 0</span></div>
          </div>
        </section>

        <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 class="text-base font-bold text-white uppercase tracking-wide mb-2">Creator Publishing</h2>
            <p class="text-sm text-zinc-400 leading-relaxed mb-4">
              Upload HTML5 web builds or external embeds alongside cover art, up to four screenshots, Markdown release notes, and custom page backgrounds.
            </p>
          </div>
          <div class="bg-(--fw-well) border border-(--fw-border) rounded-md p-3 text-xs text-zinc-400 space-y-1.5">
            <div><span class="text-emerald-400 font-bold">Verified:</span> Reviewed &amp; featured in the main catalog.</div>
            <div><span class="text-amber-400 font-bold">Unverified:</span> Newly uploaded builds awaiting staff review.</div>
          </div>
        </section>

        <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 class="text-base font-bold text-white uppercase tracking-wide mb-2">Customization &amp; Privacy</h2>
            <p class="text-sm text-zinc-400 leading-relaxed mb-4">
              Personalize your accent palette without distorting game visuals, configure quick Tab Cloaks, or launch the entire portal inside stealth containers from Settings.
            </p>
          </div>
          <a href="#/settings" class="inline-block text-xs font-bold text-fw-accent hover:text-white uppercase tracking-wider transition-colors">
            Open Settings &rarr;
          </a>
        </section>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section class="lg:col-span-8 bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 space-y-4">
          <h2 class="text-lg font-bold text-white">Origin &amp; Legacy</h2>
          <p class="text-sm text-zinc-300 leading-relaxed">
            This project originally began as a tribute to <strong class="text-white">pizzashowerman</strong> on itch.io—whose archived browser ports introduced countless players to Friday Night Funkin' mods directly on the web. After his account was removed, Funkin' Web grew from a simple preservation archive into a full community-driven portal where anyone can play, rate, comment, and publish their own HTML5 ports.
          </p>
          <div class="bg-(--fw-surface) border border-(--fw-border) rounded-md p-4 text-xs text-zinc-400 leading-relaxed">
            <strong class="text-zinc-200 uppercase tracking-wider block mb-1">Disclaimer</strong>
            Funkin' Web is an independent community project by DominumNetwork and is not affiliated with pizzashowerman or the original Friday Night Funkin' team. All mod rights remain with their respective creators.
          </div>
        </section>

        <section class="lg:col-span-4 bg-(--fw-surface) border border-(--fw-border) rounded-lg p-6 flex flex-col justify-between space-y-4">
          <div>
            <h2 class="text-lg font-bold text-white mb-2">Community</h2>
            <p class="text-sm text-zinc-400 leading-relaxed">
              Need help converting a mod to HTML5, reporting an issue, or requesting manual verification?
            </p>
          </div>
          <div class="space-y-2.5">
            <a href="https://dsc.gg/dominum" target="_blank" rel="noopener noreferrer" class="block w-full text-center px-4 py-2.5 rounded-md bg-fw-gradient text-white text-sm font-bold transition-all">
              Join Discord Community
            </a>
            <a href="#/contact" class="block w-full text-center px-4 py-2.5 rounded-md bg-(--fw-surface-2) hover:bg-[#251f49] border border-[#342c61] text-zinc-200 text-sm font-bold transition-colors">
              Contact Staff
            </a>
          </div>
        </section>
      </div>
    </div>
  `;
}
