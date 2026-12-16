import { auth } from "../lib/firebase";
import { supabase, uploadAssetToSupabase } from "../lib/supabase";
import { handleFirestoreError, OperationType } from "../lib/ErrorHandler";
import { escapeHtml } from "../lib/ui";
import { currentUser, currentProfile, showModal, openAuthModal } from "../main";
import {
  multiFactor,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  RecaptchaVerifier,
} from "firebase/auth";

export function renderProfile(container: HTMLElement) {
  if (!currentUser) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p class="text-zinc-400 text-sm">Log in to manage your profile and security settings.</p>
        <button id="btn-profile-login" class="px-5 py-2.5 rounded-md bg-fw-gradient text-white text-sm font-bold transition-all">Log In</button>
      </div>
    `;
    document.getElementById("btn-profile-login")?.addEventListener("click", openAuthModal);
    return;
  }

  const isDemo = Boolean(currentUser.isDemoAdmin);
  const mfaUser = isDemo ? null : multiFactor(currentUser);
  const isSmsEnrolled = mfaUser
    ? mfaUser.enrolledFactors.some(
        (f) => f.factorId === PhoneMultiFactorGenerator.FACTOR_ID,
      )
    : false;

  const username = currentProfile?.username || "";
  const avatarUrl = currentProfile?.avatarUrl || "";
  const aboutMe = currentProfile?.aboutMe || "";

  const presets = [
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Felix",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Aneka",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Liam",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Buddy",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Misty",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Smokey",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Tiger",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Cookie",
    "https://api.dicebear.com/7.x/pixel-art/svg?seed=Shadow",
  ];

  container.innerHTML = `
    <div class="max-w-3xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
      <div class="pb-5 border-b border-(--fw-border)">
        <h1 class="font-display text-3xl font-extrabold text-white uppercase tracking-tight">Profile</h1>
        <p class="text-sm text-zinc-400 mt-1">Manage your public identity, avatar, and account security.</p>
      </div>

      <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6">
        <div class="flex items-center gap-4 pb-6 mb-6 border-b border-(--fw-border)">
          <div id="profile-preview-container" class="shrink-0">
            ${
              avatarUrl
                ? `<img src="${escapeHtml(avatarUrl)}" id="profile-preview-img" alt="Preview" class="w-20 h-20 rounded-lg object-cover border border-[#342c61] bg-(--fw-well)" />`
                : `<div id="profile-preview-placeholder" class="w-20 h-20 rounded-lg bg-(--fw-surface-2) flex items-center justify-center border border-[#342c61]"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-400"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg></div>`
            }
          </div>
          <div class="min-w-0">
            <h2 class="text-lg font-bold text-white truncate">${escapeHtml(username || "Anonymous")}</h2>
            <p class="text-xs text-zinc-400 font-mono truncate">${escapeHtml(currentUser.email || "")}</p>
            <div class="mt-1.5 flex items-center gap-2 text-xs">
              ${
                currentUser.emailVerified || currentProfile?.emailVerified
                  ? `<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">Email Verified</span>`
                  : `<span class="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold">Email Unverified</span>`
              }
            </div>
          </div>
        </div>

        <div id="profile-error" class="hidden bg-rose-950/70 border border-rose-700 text-rose-200 p-3 rounded-md mb-4 text-sm"></div>
        <div id="profile-success" class="hidden bg-emerald-950/70 border border-emerald-700 text-emerald-200 p-3 rounded-md mb-4 text-sm">Profile updated successfully!</div>

        <form id="profile-form" class="space-y-5">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Username</label>
            <input type="text" name="username" value="${escapeHtml(username)}" required minlength="1" maxlength="50" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none" />
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">About Me <span class="font-normal text-zinc-500 normal-case ml-1">(Markdown supported)</span></label>
            <textarea name="aboutMe" rows="3" maxlength="1000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-sm text-white focus:outline-none placeholder-zinc-600" placeholder="Tell us about yourself...">${escapeHtml(aboutMe)}</textarea>
          </div>

          <div class="space-y-3">
            <label class="block text-xs font-bold uppercase tracking-wider text-zinc-400">Profile Picture</label>

            <div class="inline-flex w-full bg-(--fw-well) border border-(--fw-border) rounded-md p-1 gap-1">
              <button type="button" class="flex-1 py-1.5 text-xs font-bold rounded pfp-tab active bg-fw-gradient text-white" data-target="pfp-presets">Presets</button>
              <button type="button" class="flex-1 py-1.5 text-xs font-bold rounded pfp-tab text-zinc-400 hover:text-white" data-target="pfp-upload">Upload</button>
              <button type="button" class="flex-1 py-1.5 text-xs font-bold rounded pfp-tab text-zinc-400 hover:text-white" data-target="pfp-url">Image URL</button>
            </div>

            <div id="pfp-presets" class="pfp-section">
              <div class="grid grid-cols-5 sm:grid-cols-9 gap-2">
                ${presets
                  .map(
                    (p) => `
                  <button type="button" class="preset-btn w-full aspect-square rounded-md bg-(--fw-well) border-2 border-(--fw-border) hover-border-fw-accent transition-colors overflow-hidden" data-url="${p}">
                    <img src="${p}" alt="Preset avatar" class="w-full h-full object-cover" />
                  </button>
                `,
                  )
                  .join("")}
              </div>
            </div>

            <div id="pfp-upload" class="pfp-section hidden">
              <div class="border border-dashed border-[#342c61] bg-(--fw-well) rounded-md p-6 text-center hover-border-fw-accent transition-colors cursor-pointer relative" id="drop-zone">
                <input type="file" id="pfp-file-input" accept="image/*" class="absolute inset-0 opacity-0 cursor-pointer" />
                <div class="text-zinc-400 pointer-events-none">
                  <svg class="mx-auto h-7 w-7 mb-2 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                  <p class="text-xs font-semibold">Click or drop an image file</p>
                  <p class="text-[11px] text-zinc-500 mt-1">Max size: 2MB (Stored in Supabase Storage)</p>
                </div>
              </div>
            </div>

            <div id="pfp-url" class="pfp-section hidden">
              <input type="url" id="pfp-url-input" name="avatarUrl" value="${escapeHtml(avatarUrl)}" maxlength="1000" class="w-full bg-(--fw-well) border border-(--fw-border) focus-fw-accent rounded-md px-3 py-2 text-white text-sm focus:outline-none" placeholder="https://..." />
            </div>
          </div>

          <button id="profile-submit-btn" type="submit" class="w-full bg-fw-gradient text-white font-bold py-2.5 rounded-md text-sm transition-all disabled:opacity-50">
            Save Changes
          </button>
        </form>
      </section>

      <section class="bg-(--fw-surface) border border-(--fw-border) rounded-lg p-5 sm:p-6 space-y-5">
        <h2 class="text-lg font-bold text-white border-b border-(--fw-border) pb-3">Security</h2>

        <div class="flex items-center justify-between gap-4 p-4 bg-(--fw-well) border border-(--fw-border) rounded-md">
          <div>
            <p class="text-sm font-bold text-white">SMS Verification (MFA)</p>
            <p class="text-xs text-zinc-400 mt-0.5">Protect your account with a phone verification code at login.</p>
          </div>
          <div>
            ${
              isSmsEnrolled
                ? '<button id="btn-disable-sms" class="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-md transition-colors">Disable</button>'
                : '<button id="btn-enable-sms" class="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-md transition-colors">Enable</button>'
            }
          </div>
        </div>

        <div id="mfa-setup-container" class="hidden p-4 bg-(--fw-well) border border-(--fw-border) rounded-md space-y-3">
          <input type="text" id="mfa-phone-input" placeholder="+1234567890" class="w-full bg-(--fw-surface) border border-(--fw-border) focus-fw-accent py-2 px-3 text-sm focus:outline-none text-white rounded-md" />
          <button id="btn-send-mfa-code" class="w-full bg-fw-gradient text-white text-sm font-bold py-2 rounded-md transition-all">Send Verification Code</button>

          <div id="mfa-code-container" class="hidden pt-2 space-y-2 border-t border-(--fw-border)">
            <input type="text" id="mfa-code-input" placeholder="6-digit code" class="w-full bg-(--fw-surface) border border-(--fw-border) focus-fw-accent py-2 px-3 text-sm focus:outline-none text-white rounded-md" />
            <button id="btn-verify-mfa-code" class="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold py-2 rounded-md transition-colors">Verify &amp; Enable</button>
          </div>
          <div id="recaptcha-enroll-container"></div>
        </div>
      </section>
    </div>
  `;

  let mfaVerificationId = "";
  let selectedAvatar = avatarUrl;
  let pendingPfpFile: File | null = null;

  const updatePreview = (url: string) => {
    selectedAvatar = url;
    const previewContainer = document.getElementById("profile-preview-container");
    if (previewContainer) {
      previewContainer.innerHTML = `<img src="${escapeHtml(url)}" id="profile-preview-img" alt="Preview" class="w-20 h-20 rounded-lg object-cover border border-[#342c61] bg-(--fw-well)" />`;
    }
  };

  const tabs = document.querySelectorAll(".pfp-tab");
  const sections = document.querySelectorAll(".pfp-section");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-target");
      tabs.forEach((t) => {
        t.classList.remove("active", "bg-fw-gradient", "text-white");
        t.classList.add("text-zinc-400");
      });
      tab.classList.add("active", "bg-fw-gradient", "text-white");
      tab.classList.remove("text-zinc-400");

      sections.forEach((s) => s.classList.add("hidden"));
      document.getElementById(target!)?.classList.remove("hidden");
    });
  });

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const url = btn.getAttribute("data-url");
      if (url) {
        pendingPfpFile = null;
        updatePreview(url);
      }
    });
  });

  const urlInput = document.getElementById("pfp-url-input") as HTMLInputElement;
  urlInput?.addEventListener("input", () => {
    if (urlInput.value.trim()) {
      pendingPfpFile = null;
      updatePreview(urlInput.value.trim());
    }
  });

  const fileInput = document.getElementById("pfp-file-input") as HTMLInputElement;
  fileInput?.addEventListener("change", (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        showModal("Size Limit", "Please choose an image smaller than 2MB.");
        fileInput.value = "";
        return;
      }
      pendingPfpFile = file;
      const reader = new FileReader();
      reader.onload = (re) => {
        const dataUri = re.target?.result as string;
        updatePreview(dataUri);
      };
      reader.readAsDataURL(file);
    }
  });

  document.getElementById("btn-disable-sms")?.addEventListener("click", async () => {
    if (!mfaUser) return;
    showModal(
      "Disable SMS",
      "Are you sure you want to disable SMS Verification?",
      async () => {
        try {
          const factor = mfaUser.enrolledFactors.find(
            (f) => f.factorId === PhoneMultiFactorGenerator.FACTOR_ID,
          );
          if (factor) {
            await mfaUser.unenroll(factor);
            showModal("Success", "SMS Verification disabled.");
            renderProfile(container);
          }
        } catch (err: any) {
          showModal("Error", "Error disabling SMS: " + err.message);
        }
      },
      () => {},
    );
  });

  document.getElementById("btn-enable-sms")?.addEventListener("click", () => {
    if (!mfaUser) {
      showModal("Unavailable", "SMS MFA is not available for the built-in example account.");
      return;
    }
    document.getElementById("mfa-setup-container")?.classList.remove("hidden");
  });

  document.getElementById("btn-send-mfa-code")?.addEventListener("click", async () => {
    if (!mfaUser) return;
    const pInput = document.getElementById("mfa-phone-input") as HTMLInputElement;
    const phone = pInput.value.trim();
    if (!phone) {
      showModal("Validation Error", "Enter a phone number with country code (e.g. +1).");
      return;
    }
    try {
      const recaptchaVerifier = new RecaptchaVerifier(
        auth,
        "recaptcha-enroll-container",
        { size: "invisible" },
      );
      const multiFactorSession = await mfaUser.getSession();
      const phoneAuthProvider = new PhoneAuthProvider(auth);
      mfaVerificationId = await phoneAuthProvider.verifyPhoneNumber(
        { phoneNumber: phone, session: multiFactorSession },
        recaptchaVerifier,
      );
      document.getElementById("mfa-code-container")?.classList.remove("hidden");
    } catch (err: any) {
      showModal("Error", "Error sending code: " + err.message);
    }
  });

  document.getElementById("btn-verify-mfa-code")?.addEventListener("click", async () => {
    if (!mfaUser) return;
    const cInput = document.getElementById("mfa-code-input") as HTMLInputElement;
    const code = cInput.value.trim();
    if (!code || !mfaVerificationId) return;
    try {
      const cred = PhoneAuthProvider.credential(mfaVerificationId, code);
      const multiFactorAssertion = PhoneMultiFactorGenerator.assertion(cred);
      await mfaUser.enroll(multiFactorAssertion, "My Phone");
      showModal("Success", "SMS Verification enabled successfully!");
      renderProfile(container);
    } catch (err: any) {
      showModal("Error", "Verification failed: " + err.message);
    }
  });

  const form = document.getElementById("profile-form") as HTMLFormElement;
  const errorDiv = document.getElementById("profile-error") as HTMLDivElement;
  const successDiv = document.getElementById("profile-success") as HTMLDivElement;
  const submitBtn = document.getElementById("profile-submit-btn") as HTMLButtonElement;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    submitBtn.textContent = "Saving...";
    errorDiv.classList.add("hidden");
    successDiv.classList.add("hidden");

    const fd = new FormData(form);
    const newUsername = (fd.get("username") as string).trim();
    const newAboutMe = (fd.get("aboutMe") as string).trim();

    try {
      let newAvatar = selectedAvatar;
      if (pendingPfpFile) {
        submitBtn.textContent = "Uploading Avatar...";
        newAvatar = await uploadAssetToSupabase(
          pendingPfpFile,
          `avatars/${currentUser.uid}`,
        );
        pendingPfpFile = null;
        selectedAvatar = newAvatar;
      }

      submitBtn.textContent = "Saving...";
      const now = new Date().toISOString();

      const { data: existing } = await supabase
        .from("users")
        .select("userId")
        .eq("userId", currentUser.uid)
        .maybeSingle();

      if (!existing) {
        const { error } = await supabase.from("users").insert({
          userId: currentUser.uid,
          username: newUsername,
          avatarUrl: newAvatar,
          aboutMe: newAboutMe,
          status: "active",
          role: currentUser.email === "dominumnetwork@gmail.com" ? "owner" : "member",
          emailVerified: currentUser.emailVerified,
          createdAt: now,
          updatedAt: now,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("users")
          .update({
            username: newUsername,
            avatarUrl: newAvatar,
            aboutMe: newAboutMe,
            updatedAt: now,
          })
          .eq("userId", currentUser.uid);
        if (error) throw error;
      }

      if (currentProfile) {
        currentProfile.username = newUsername;
        currentProfile.avatarUrl = newAvatar;
        currentProfile.aboutMe = newAboutMe;
      }
      successDiv.classList.remove("hidden");
    } catch (err: any) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      } catch (wrappedErr) {
        if (wrappedErr instanceof Error) {
          let msg = wrappedErr.message;
          try {
            msg = JSON.parse(wrappedErr.message).error;
          } catch {}
          errorDiv.textContent = "Failed to update profile: " + msg;
          errorDiv.classList.remove("hidden");
        }
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Save Changes";
    }
  });
}
