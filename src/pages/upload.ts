import { supabase, uploadAssetToSupabase } from "../lib/supabase";
import { handleFirestoreError, OperationType } from "../lib/ErrorHandler";
import { currentUser, currentProfile, hasPermission, openAuthModal } from "../main";

export function renderUpload(container: HTMLElement) {
  if (!currentUser || !currentProfile) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 class="font-display text-2xl font-extrabold text-white uppercase">Log In Required</h2>
        <p class="text-sm text-zinc-400">You must be logged in to publish mods to Funkin' Web.</p>
        <button id="btn-upload-login" class="px-5 py-2.5 rounded-md bg-fw-gradient text-white text-sm font-bold transition-all">Log In</button>
      </div>
    `;
    document.getElementById("btn-upload-login")?.addEventListener("click", openAuthModal);
    return;
  }

  container.innerHTML = `
    <div class="max-w-3xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
      <div class="pb-5 border-b border-(--fw-border)">
        <h1 class="font-display text-3xl font-extrabold text-white uppercase tracking-tight">Publish Mod</h1>
        <p class="text-sm text-zinc-400 mt-1">Upload an HTML5 browser build or external embed with screenshots and artwork.</p>
      </div>

      <div id="upload-error" class="hidden bg-rose-950/70 border border-rose-700 text-rose-200 p-3.5 rounded-md text-sm"></div>

      <form id="upload-form" class="space-y-6">
        <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-4">
          <h2 class="text-base font-bold text-white border-b border-(--fw-border) pb-2.5">1. Release Details</h2>
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Mod Title</label>
            <input type="text" name="title" required maxlength="100" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" placeholder="e.g. VS Whitty Full Week" />
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Description <span class="font-normal text-zinc-500 normal-case ml-1">(Markdown supported)</span></label>
            <textarea name="description" rows="4" maxlength="5000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" placeholder="Credits, song list, controls, and notes..."></textarea>
          </div>
        </section>

        <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-4">
          <h2 class="text-base font-bold text-white border-b border-(--fw-border) pb-2.5">2. Browser Build &amp; Download</h2>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">HTML5 File Upload (Optional, max 800KB)</label>
              <input type="file" id="htmlFileInput" accept=".html,.htm" class="w-full bg-(--fw-well) border border-(--fw-border) rounded-md px-3 py-2 text-xs text-zinc-300" />
              <label class="mt-2.5 flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" id="html-download-checkbox" class="w-4 h-4 rounded bg-(--fw-well) border-[#342c61] accent-violet-500" />
                <span class="text-xs font-semibold text-zinc-300">Allow users to download this HTML file</span>
              </label>
            </div>

            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Embed URL (Optional)</label>
              <input type="url" name="embedUrl" maxlength="1000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" placeholder="https://..." />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">External Download URL (Optional)</label>
            <input type="url" name="downloadUrl" maxlength="1000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" placeholder="Direct link to ZIP, GameBanana, or itch.io page" />
          </div>
        </section>

        <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-5">
          <h2 class="text-base font-bold text-white border-b border-(--fw-border) pb-2.5">3. Cover, Background &amp; Screenshots</h2>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Cover Art (Upload or URL)</label>
              <div id="cover-preview" class="aspect-video bg-(--fw-well) border border-(--fw-border) rounded-md mb-2.5 overflow-hidden flex items-center justify-center">
                <svg class="h-8 w-8 text-zinc-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              </div>
              <div class="space-y-2">
                <input type="file" id="cover-file" accept="image/*" class="w-full bg-(--fw-well) border border-(--fw-border) rounded-md px-3 py-1.5 text-xs text-zinc-300" />
                <input type="url" name="coverImageUrl" id="cover-url" maxlength="1000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-1.5 text-xs text-white focus:outline-none" placeholder="...or paste Cover Image URL" />
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Page Background (Optional)</label>
              <div id="bg-preview" class="aspect-video bg-(--fw-well) border border-(--fw-border) rounded-md mb-2.5 overflow-hidden flex items-center justify-center">
                <svg class="h-8 w-8 text-zinc-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              </div>
              <div class="space-y-2">
                <input type="file" id="bg-file" accept="image/*" class="w-full bg-(--fw-well) border border-(--fw-border) rounded-md px-3 py-1.5 text-xs text-zinc-300" />
                <input type="url" name="backgroundImageUrl" id="bg-url" maxlength="1000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-1.5 text-xs text-white focus:outline-none" placeholder="...or paste Background URL" />
              </div>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-2">
              <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400">Screenshots (Up to 4 — upload multiple or add one by one)</label>
              <button type="button" id="btn-clear-screenshots" class="hidden text-xs text-fw-accent hover:text-white font-bold">Clear Selected</button>
            </div>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3" id="screenshot-preview-container">
              <div class="aspect-video bg-(--fw-well) border border-dashed border-(--fw-border) rounded-md flex items-center justify-center text-zinc-600 text-xs font-mono">1</div>
              <div class="aspect-video bg-(--fw-well) border border-dashed border-(--fw-border) rounded-md flex items-center justify-center text-zinc-600 text-xs font-mono">2</div>
              <div class="aspect-video bg-(--fw-well) border border-dashed border-(--fw-border) rounded-md flex items-center justify-center text-zinc-600 text-xs font-mono">3</div>
              <div class="aspect-video bg-(--fw-well) border border-dashed border-(--fw-border) rounded-md flex items-center justify-center text-zinc-600 text-xs font-mono">4</div>
            </div>
            <div class="space-y-2">
              <input type="file" id="screenshots-file" accept="image/*" multiple class="w-full bg-(--fw-well) border border-(--fw-border) rounded-md px-3 py-2 text-xs text-zinc-300" />
              <input type="text" name="screenshotsString" id="screenshots-url" maxlength="5000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-xs text-white focus:outline-none" placeholder="...or paste comma-separated screenshot URLs" />
            </div>
          </div>
        </section>

        <button type="submit" id="submit-btn" class="w-full bg-fw-gradient text-white font-bold py-3.5 px-6 rounded-md text-base transition-all disabled:opacity-50">
          Publish Mod
        </button>
      </form>
    </div>
  `;

  const form = document.getElementById("upload-form") as HTMLFormElement;
  const errorDiv = document.getElementById("upload-error") as HTMLDivElement;
  const submitBtn = document.getElementById("submit-btn") as HTMLButtonElement;

  const coverFile = document.getElementById("cover-file") as HTMLInputElement;
  const bgFile = document.getElementById("bg-file") as HTMLInputElement;
  const coverUrlInput = document.getElementById("cover-url") as HTMLInputElement;
  const bgUrlInput = document.getElementById("bg-url") as HTMLInputElement;
  const coverPreview = document.getElementById("cover-preview") as HTMLDivElement;
  const bgPreview = document.getElementById("bg-preview") as HTMLDivElement;

  const screenshotsFile = document.getElementById("screenshots-file") as HTMLInputElement;
  const screenshotPreview = document.getElementById("screenshot-preview-container") as HTMLDivElement;
  const btnClearScreenshots = document.getElementById("btn-clear-screenshots") as HTMLButtonElement;

  const updatePreview = (previewEl: HTMLDivElement, url: string) => {
    previewEl.innerHTML = `<img src="${url}" class="w-full h-full object-cover" />`;
  };

  const fileToDataUri = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  coverUrlInput?.addEventListener("input", () => {
    if (coverUrlInput.value.trim()) updatePreview(coverPreview, coverUrlInput.value.trim());
  });

  bgUrlInput?.addEventListener("input", () => {
    if (bgUrlInput.value.trim()) updatePreview(bgPreview, bgUrlInput.value.trim());
  });

  coverFile?.addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) {
      const dataUri = await fileToDataUri(file);
      updatePreview(coverPreview, dataUri);
    }
  });

  bgFile?.addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) {
      const dataUri = await fileToDataUri(file);
      updatePreview(bgPreview, dataUri);
    }
  });

  let selectedScreenshotFiles: File[] = [];

  async function renderScreenshotPreviews() {
    screenshotPreview.innerHTML = "";
    btnClearScreenshots.classList.toggle("hidden", selectedScreenshotFiles.length === 0);

    for (let i = 0; i < 4; i++) {
      if (i < selectedScreenshotFiles.length) {
        const dataUri = await fileToDataUri(selectedScreenshotFiles[i]);
        const preview = document.createElement("div");
        preview.className = "aspect-video bg-(--fw-well) rounded-md overflow-hidden border border-[#342c61] relative";
        preview.innerHTML = `<img src="${dataUri}" class="w-full h-full object-cover" />`;
        screenshotPreview.appendChild(preview);
      } else {
        const empty = document.createElement("div");
        empty.className =
          "aspect-video bg-(--fw-well) border border-dashed border-(--fw-border) rounded-md flex items-center justify-center text-zinc-600 text-xs font-mono";
        empty.textContent = (i + 1).toString();
        screenshotPreview.appendChild(empty);
      }
    }
  }

  screenshotsFile?.addEventListener("change", async (e) => {
    const files = (e.target as HTMLInputElement).files;
    if (!files || files.length === 0) return;

    const incoming = Array.from(files);
    if (incoming.length > 1) {
      selectedScreenshotFiles = incoming.slice(0, 4);
    } else {
      selectedScreenshotFiles = [...selectedScreenshotFiles, ...incoming].slice(0, 4);
    }
    await renderScreenshotPreviews();
  });

  btnClearScreenshots?.addEventListener("click", async () => {
    selectedScreenshotFiles = [];
    screenshotsFile.value = "";
    await renderScreenshotPreviews();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser || !currentProfile) return;

    const isVerified = currentUser.emailVerified || currentProfile.emailVerified;
    if (!isVerified) {
      try {
        await currentUser.reload();
        if (currentUser.emailVerified) {
          await currentUser.getIdToken(true);
        }
      } catch {}

      if (!currentUser.emailVerified && !currentProfile.emailVerified) {
        errorDiv.textContent =
          "You must verify your email before uploading mods. Check your email for a verification link, or contact staff if you need manual verification.";
        errorDiv.classList.remove("hidden");
        submitBtn.disabled = false;
        submitBtn.textContent = "Publish Mod";
        return;
      }
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Preparing Upload...";
    errorDiv.classList.add("hidden");

    const fd = new FormData(form);
    const htmlFileInput = document.getElementById("htmlFileInput") as HTMLInputElement;
    let htmlCode = "";

    if (htmlFileInput?.files && htmlFileInput.files.length > 0) {
      const file = htmlFileInput.files[0];
      if (file.size > 800000) {
        errorDiv.textContent = "HTML file is too large! Max 800KB allowed.";
        errorDiv.classList.remove("hidden");
        submitBtn.disabled = false;
        submitBtn.textContent = "Publish Mod";
        return;
      }
      htmlCode = await file.text();
    }

    try {
      const newModId = crypto.randomUUID();
      submitBtn.textContent = "Uploading Assets...";

      let coverUrl = ((fd.get("coverImageUrl") as string) || "").trim();
      if (coverFile.files?.[0]) {
        coverUrl = await uploadAssetToSupabase(coverFile.files[0], `mods/${newModId}/cover`);
      }

      let bgUrl = ((fd.get("backgroundImageUrl") as string) || "").trim();
      if (bgFile.files?.[0]) {
        bgUrl = await uploadAssetToSupabase(bgFile.files[0], `mods/${newModId}/bg`);
      }

      const uploadedScreenshots: string[] = [];
      for (const file of selectedScreenshotFiles.slice(0, 4)) {
        const publicUrl = await uploadAssetToSupabase(file, `mods/${newModId}/screenshots`);
        uploadedScreenshots.push(publicUrl);
      }

      const urlScreenshots = ((fd.get("screenshotsString") as string) || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      const finalScreenshots = [...uploadedScreenshots, ...urlScreenshots].slice(0, 4);

      let finalDownloadUrl = ((fd.get("downloadUrl") as string) || "").trim();
      const htmlDownloadCheckbox = document.getElementById(
        "html-download-checkbox",
      ) as HTMLInputElement;
      if (htmlDownloadCheckbox && htmlDownloadCheckbox.checked && htmlCode) {
        finalDownloadUrl = "#HTML_DOWNLOAD";
      }

      submitBtn.textContent = "Publishing Mod...";
      const now = new Date().toISOString();

      const { error } = await supabase.from("mods").insert({
        id: newModId,
        title: ((fd.get("title") as string) || "").trim(),
        description: (fd.get("description") as string) || "",
        embedUrl: ((fd.get("embedUrl") as string) || "").trim(),
        htmlCode,
        downloadUrl: finalDownloadUrl,
        coverImageUrl: coverUrl,
        backgroundImageUrl: bgUrl,
        screenshots: finalScreenshots,
        uploaderId: currentUser.uid,
        uploaderName: currentProfile.username,
        verified: hasPermission("auto_verify"),
        favorites: 0,
        likes: 0,
        dislikes: 0,
        plays: 0,
        favoritedBy: [],
        likedBy: [],
        dislikedBy: [],
        createdAt: now,
        updatedAt: now,
      });

      if (error) throw error;

      window.location.hash = `#/mod/${newModId}`;
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, "mods");
      } catch (wrappedError) {
        if (wrappedError instanceof Error) {
          errorDiv.textContent =
            "Failed to upload mod. Check the console for details. Make sure all fields are valid.";
          errorDiv.classList.remove("hidden");
          console.error(wrappedError.message);
        }
      }
      submitBtn.disabled = false;
      submitBtn.textContent = "Publish Mod";
    }
  });
}
