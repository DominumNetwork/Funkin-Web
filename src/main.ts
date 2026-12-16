import { initSecretTheme } from "./lib/secret";
import "./index.css";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  getMultiFactorResolver,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  RecaptchaVerifier,
  sendEmailVerification,
} from "firebase/auth";
import { auth, loginWithGoogle, logout } from "./lib/firebase";
import { supabase, supabasePublic } from "./lib/supabase";
import { renderHome } from "./pages/home";
import { renderAbout } from "./pages/about";
import { renderMod } from "./pages/mod";
import { renderUpload } from "./pages/upload";
import { renderProfile } from "./pages/profile";
import { renderAdmin } from "./pages/admin";
import { renderGeneralComments } from "./pages/generalComments";
import { renderSettings, initSavedCloak } from "./pages/settings";
import { renderContact } from "./pages/contact";
import { UserProfile } from "./lib/types";
import { escapeHtml } from "./lib/ui";
import { initAntiCheat } from "./lib/anticheat";

const DEMO_ADMIN_STORAGE_KEY = "fw_demo_admin_active";

export const DEMO_ADMIN_USER = {
  uid: "example-admin",
  email: "admin@funkinweb.demo",
  displayName: "Example Admin",
  emailVerified: true,
  photoURL: "",
  isDemoAdmin: true,
  reload: async () => {},
  getIdToken: async () => null,
};

export const DEMO_ADMIN_PROFILE: UserProfile = {
  userId: "example-admin",
  username: "Example Admin",
  avatarUrl: "",
  aboutMe:
    "Built-in example administrator account with full Admin Panel access.",
  roles: ["owner"],
  permissions: [
    "admin",
    "warn_users",
    "timeout_users",
    "ban_users",
    "verify_mods",
    "auto_verify",
    "edit_mods",
    "delete_mods",
    "manage_roles",
    "verify_users",
    "manage_contacts",
  ],
  status: "active",
  emailVerified: true,
  role: "owner",
  createdAt: new Date().toISOString(),
};

export let allRoles: any[] = [];

initAntiCheat();
initSavedCloak();
initRolesListener();

export let currentUser: any =
  localStorage.getItem(DEMO_ADMIN_STORAGE_KEY) === "1"
    ? DEMO_ADMIN_USER
    : null;
export let currentProfile: UserProfile | null =
  localStorage.getItem(DEMO_ADMIN_STORAGE_KEY) === "1"
    ? { ...DEMO_ADMIN_PROFILE }
    : null;
let profileChannel: ReturnType<typeof supabase.channel> | null = null;

const navAuthContainer = document.getElementById("nav-auth-container")!;
const authModal = document.getElementById("auth-modal")!;
const btnCloseAuth = document.getElementById("close-auth-modal")!;
const btnGoogleLogin = document.getElementById("btn-google-login")!;
const btnMobileNav = document.getElementById("btn-mobile-nav");
const mobileNavDrawer = document.getElementById("mobile-nav-drawer");

const globalModal = document.getElementById("global-modal")!;
const globalModalContent = document.getElementById("global-modal-content")!;
const globalModalTitle = document.getElementById("global-modal-title")!;
const globalModalDesc = document.getElementById("global-modal-desc")!;
const globalModalInput = document.getElementById(
  "global-modal-input",
) as HTMLInputElement;
const btnGlobalModalCancel = document.getElementById(
  "btn-global-modal-cancel",
)!;
const btnGlobalModalOk = document.getElementById("btn-global-modal-ok")!;
const closeGlobalModal = document.getElementById("close-global-modal")!;

btnMobileNav?.addEventListener("click", () => {
  mobileNavDrawer?.classList.toggle("hidden");
});

export function showModal(
  title: string,
  message: string,
  onOk?: () => void,
  onCancel?: () => void,
  isHtml: boolean = false,
  customOkText?: string,
  maxWidthClass: string = "max-w-sm",
) {
  _showGlobalModal(
    title,
    message,
    false,
    () => {
      if (onOk) onOk();
    },
    onCancel,
    undefined,
    isHtml,
    customOkText,
    maxWidthClass,
  );
}

export function showPrompt(
  title: string,
  message: string,
  onOk: (value: string) => void,
  onCancel?: () => void,
  defaultValue?: string,
) {
  _showGlobalModal(title, message, true, onOk, onCancel, defaultValue);
}

function _showGlobalModal(
  title: string,
  message: string,
  showInput: boolean,
  onOk?: (val: string) => void,
  onCancel?: () => void,
  defaultValue?: string,
  isHtml: boolean = false,
  customOkText?: string,
  maxWidthClass: string = "max-w-sm",
) {
  globalModalContent.className = globalModalContent.className.replace(
    /max-w-[a-z0-9-]+/g,
    "",
  );
  globalModalContent.classList.add(maxWidthClass);

  globalModalTitle.textContent = title;
  if (isHtml) {
    globalModalDesc.innerHTML = message;
    globalModalDesc.classList.remove("whitespace-pre-wrap");
  } else {
    globalModalDesc.textContent = message;
    globalModalDesc.classList.add("whitespace-pre-wrap");
  }

  btnGlobalModalOk.textContent = customOkText || "OK";

  if (showInput) {
    globalModalInput.classList.remove("hidden");
    globalModalInput.value = defaultValue || "";
    setTimeout(() => globalModalInput.focus(), 100);
  } else {
    globalModalInput.classList.add("hidden");
  }

  if (onCancel) {
    btnGlobalModalCancel.classList.remove("hidden");
  } else {
    btnGlobalModalCancel.classList.add("hidden");
  }

  const cleanup = () => {
    globalModal.classList.add("opacity-0");
    globalModalContent.classList.add("scale-95");
    setTimeout(() => globalModal.classList.add("hidden"), 200);

    btnGlobalModalOk.removeEventListener("click", okHandler);
    btnGlobalModalCancel.removeEventListener("click", cancelHandler);
    closeGlobalModal.removeEventListener("click", cancelHandler);
    globalModalInput.removeEventListener("keydown", keyHandler);
  };

  const okHandler = () => {
    cleanup();
    if (onOk) onOk(globalModalInput.value);
  };

  const cancelHandler = () => {
    cleanup();
    if (onCancel) onCancel();
  };

  const keyHandler = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      okHandler();
    }
  };

  btnGlobalModalOk.addEventListener("click", okHandler);
  btnGlobalModalCancel.addEventListener("click", cancelHandler);
  closeGlobalModal.addEventListener("click", cancelHandler);
  globalModalInput.addEventListener("keydown", keyHandler);

  globalModal.classList.remove("hidden");
  void globalModal.offsetWidth;
  globalModal.classList.remove("opacity-0");
  globalModalContent.classList.remove("scale-95");
}

async function fetchRoles() {
  let { data, error } = await supabase.from("custom_roles").select("*");
  if (error && (error.code === "PGRST301" || /jwt/i.test(error.message))) {
    const fallback = await supabasePublic.from("custom_roles").select("*");
    data = fallback.data;
  }
  if (data) allRoles = data;
}

export function initRolesListener() {
  fetchRoles();
  supabase
    .channel("custom-roles-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "custom_roles" },
      () => {
        fetchRoles();
      },
    )
    .subscribe();
}

export function hasPermission(
  requiredPerm: string,
  targetProfile: UserProfile | null = currentProfile,
) {
  if (
    currentUser?.email === "dominumnetwork@gmail.com" ||
    currentUser?.isDemoAdmin
  ) {
    return true;
  }
  if (!targetProfile || !targetProfile.permissions) return false;
  if (targetProfile.permissions.includes("admin")) return true;
  return targetProfile.permissions.includes(requiredPerm);
}

export function openAuthModal() {
  authModal.classList.remove("hidden");
}

export function closeAuthModal() {
  authModal.classList.add("hidden");
}

btnCloseAuth.addEventListener("click", closeAuthModal);
let mfaResolver: any = null;
let mfaVerificationId: string = "";

let isSignUpMode = false;
const setAuthMode = (signup: boolean) => {
  isSignUpMode = signup;
  const title = document.getElementById("auth-modal-title")!;
  const desc = document.getElementById("auth-modal-desc")!;
  const actionBtn = document.getElementById("btn-email-action")!;
  const tabLogin = document.getElementById("tab-login")!;
  const tabSignup = document.getElementById("tab-signup")!;

  if (isSignUpMode) {
    title.textContent = "Create an Account";
    desc.textContent =
      "Sign up to Funkin' Web to upload mods and participate in the community.";
    actionBtn.textContent = "Sign Up";
    tabSignup.className =
      "flex-1 py-3 text-center text-sm font-bold text-fw-accent border-b-2 border-fw-accent transition-colors";
    tabLogin.className =
      "flex-1 py-3 text-center text-sm font-bold text-zinc-400 border-b-2 border-transparent hover:text-zinc-200 transition-colors";
  } else {
    title.textContent = "Log In";
    desc.textContent =
      "Sign in to Funkin' Web to upload, favorite, and comment.";
    actionBtn.textContent = "Log In";
    tabLogin.className =
      "flex-1 py-3 text-center text-sm font-bold text-fw-accent border-b-2 border-fw-accent transition-colors";
    tabSignup.className =
      "flex-1 py-3 text-center text-sm font-bold text-zinc-400 border-b-2 border-transparent hover:text-zinc-200 transition-colors";
  }
};

document
  .getElementById("tab-login")
  ?.addEventListener("click", () => setAuthMode(false));
document
  .getElementById("tab-signup")
  ?.addEventListener("click", () => setAuthMode(true));

document
  .getElementById("btn-email-action")
  ?.addEventListener("click", async () => {
    const emailInput = document.getElementById(
      "auth-email",
    ) as HTMLInputElement;
    const passwordInput = document.getElementById(
      "auth-password",
    ) as HTMLInputElement;
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
      showModal("Validation Error", "Please enter an email and password.");
      return;
    }

    try {
      const btn = document.getElementById("btn-email-action")!;
      btn.setAttribute("disabled", "true");
      btn.textContent = "Loading...";
      try {
        if (isSignUpMode) {
          const cred = await createUserWithEmailAndPassword(
            auth,
            email,
            password,
          );
          await sendEmailVerification(cred.user);
          showModal(
            "Verify Your Email",
            "To verify your account, check your inbox for a confirmation link. Didn't see it? Check your spam folder, or contact staff for manual verification.",
          );
        } else {
          await signInWithEmailAndPassword(auth, email, password);
        }
        closeAuthModal();
        emailInput.value = "";
        passwordInput.value = "";
      } catch (err: any) {
        if (err.code === "auth/multi-factor-auth-required") {
          const resolver = getMultiFactorResolver(auth, err);
          mfaResolver = resolver;
          const phoneFactor = resolver.hints.find(
            (h: any) => h.factorId === PhoneMultiFactorGenerator.FACTOR_ID,
          );
          if (!phoneFactor) {
            showModal(
              "MFA Required",
              "MFA required but no phone factor found.",
            );
            return;
          }

          const recaptchaVerifier = new RecaptchaVerifier(
            auth,
            "recaptcha-verifier-container",
            { size: "invisible" },
          );
          const phoneInfoOptions = {
            multiFactorHint: phoneFactor,
            session: resolver.session,
          };
          const phoneAuthProvider = new PhoneAuthProvider(auth);
          mfaVerificationId = await phoneAuthProvider.verifyPhoneNumber(
            phoneInfoOptions,
            recaptchaVerifier,
          );

          document
            .getElementById("email-auth-section")
            ?.classList.add("hidden");
          document.getElementById("btn-google-login")?.classList.add("hidden");
          document.getElementById("mfa-section")?.classList.remove("hidden");
        } else {
          console.error("Login/Signup Error:", err);
          let msg = err.message || "An error occurred.";
          if (
            err.code === "auth/invalid-credential" ||
            err.code === "auth/user-not-found" ||
            err.code === "auth/wrong-password"
          ) {
            msg = isSignUpMode
              ? "Error creating account. Ensure your password is at least 6 characters."
              : 'Invalid email or password. If you do not have an account, click "Sign Up" above.';
          } else if (err.code === "auth/weak-password") {
            msg = "Password should be at least 6 characters.";
          } else if (err.code === "auth/email-already-in-use") {
            msg = "An account already exists with this email.";
          } else if (err.code === "auth/invalid-email") {
            msg = "The email address is not valid.";
          } else if (err.code === "auth/operation-not-allowed") {
            msg =
              "Email/Password accounts are not enabled. Please have the admin enable them.";
          }
          showModal("Error", msg);
        }
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      const btn = document.getElementById("btn-email-action")!;
      btn.removeAttribute("disabled");
      btn.textContent = isSignUpMode ? "Sign Up" : "Log In";
    }
  });

document
  .getElementById("btn-mfa-verify")
  ?.addEventListener("click", async () => {
    const code = (
      document.getElementById("mfa-code") as HTMLInputElement
    ).value.trim();
    if (!code || !mfaResolver || !mfaVerificationId) return;

    try {
      const cred = PhoneAuthProvider.credential(mfaVerificationId, code);
      const multiFactorAssertion = PhoneMultiFactorGenerator.assertion(cred);
      await mfaResolver.resolveSignIn(multiFactorAssertion);
      closeAuthModal();
    } catch (err: any) {
      console.error(err);
      showModal("Error", "Invalid code!");
    }
  });

btnGoogleLogin.addEventListener("click", async () => {
  try {
    btnGoogleLogin.setAttribute("disabled", "true");
    await loginWithGoogle();
    closeAuthModal();
  } catch (err: any) {
    console.error(err);
    if (err?.code === "auth/popup-blocked") {
      showModal(
        "Login Blocked",
        "Login popup blocked! Please allow popups or open this app in a new tab.",
      );
    } else if (err?.code === "auth/unauthorized-domain") {
      showModal(
        "Error",
        "Google login is not authorized for this domain. Please use Email & Password instead.",
      );
    } else if (
      err?.code === "auth/cancelled-popup-request" ||
      err?.code === "auth/popup-closed-by-user"
    ) {
    } else {
      showModal("Error", "Login failed: " + (err.message || "Check console."));
    }
  } finally {
    btnGoogleLogin.removeAttribute("disabled");
  }
});

document.getElementById("btn-demo-admin-login")?.addEventListener("click", () => {
  localStorage.setItem(DEMO_ADMIN_STORAGE_KEY, "1");
  currentUser = DEMO_ADMIN_USER;
  currentProfile = { ...DEMO_ADMIN_PROFILE };
  closeAuthModal();
  updateNav();
  handleRoute();
});

function updateNav() {
  const hash = window.location.hash || "#/";
  const isAdminOrMod = currentProfile
    ? hasPermission("admin") ||
      hasPermission("warn_users") ||
      hasPermission("timeout_users") ||
      hasPermission("ban_users") ||
      hasPermission("verify_mods") ||
      hasPermission("edit_mods") ||
      hasPermission("delete_mods") ||
      hasPermission("manage_roles") ||
      hasPermission("manage_contacts") ||
      hasPermission("verify_users")
    : false;

  const isModsActive = hash === "#/" || hash === "#/mods" || hash.startsWith("#/mod/");
  const linkClass = (active: boolean) =>
    active
      ? "px-3 py-1.5 rounded-md bg-(--fw-surface-2) text-white font-semibold text-sm whitespace-nowrap transition-colors"
      : "px-3 py-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-(--fw-surface-2)/70 font-semibold text-sm whitespace-nowrap transition-colors";

  const navbarLinks = document.getElementById("navbar-links");
  if (navbarLinks) {
    navbarLinks.innerHTML = `
      <a href="#/" class="${linkClass(isModsActive)}">Mods</a>
      <a href="#/comments" class="${linkClass(hash === "#/comments")}">Comments</a>
      <a href="#/about" class="${linkClass(hash === "#/about")}">About</a>
      <a href="#/contact" class="${linkClass(hash === "#/contact")}">Contact</a>
      <a href="#/settings" class="${linkClass(hash === "#/settings")}">Settings</a>
      ${
        isAdminOrMod
          ? `<a href="#/admin" class="px-3 py-1.5 rounded-md ${hash === "#/admin" ? "bg-fw-gradient text-white" : "text-fw-accent hover:text-white hover:bg-(--fw-surface-2)"} font-bold text-sm whitespace-nowrap transition-colors">Admin</a>`
          : ""
      }
    `;
  }

  if (mobileNavDrawer) {
    const mobileItem = (href: string, label: string, active: boolean, accent = false) =>
      `<a href="${href}" class="mobile-nav-link block px-3 py-2 rounded-md text-sm font-semibold ${
        active
          ? "bg-(--fw-surface-2) text-white"
          : accent
            ? "text-fw-accent hover:bg-(--fw-surface-2)"
            : "text-zinc-300 hover:bg-(--fw-surface-2)/70 hover:text-white"
      }">${label}</a>`;

    mobileNavDrawer.innerHTML = `
      ${mobileItem("#/", "Mods", isModsActive)}
      ${mobileItem("#/comments", "Comments", hash === "#/comments")}
      ${mobileItem("#/about", "About", hash === "#/about")}
      ${mobileItem("#/contact", "Contact", hash === "#/contact")}
      ${mobileItem("#/settings", "Settings", hash === "#/settings")}
      ${currentUser ? mobileItem("#/upload", "Upload Mod", hash === "#/upload") : ""}
      ${isAdminOrMod ? mobileItem("#/admin", "Admin Panel", hash === "#/admin", true) : ""}
    `;
    mobileNavDrawer.querySelectorAll(".mobile-nav-link").forEach((el) => {
      el.addEventListener("click", () => {
        mobileNavDrawer.classList.add("hidden");
      });
    });
  }

  if (currentUser) {
    navAuthContainer.innerHTML = `
      <a href="#/upload" class="hidden sm:inline-flex items-center gap-1.5 bg-fw-gradient text-white px-3.5 py-1.5 rounded-md text-sm font-bold transition-all whitespace-nowrap shrink-0">
        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M20 20H4"/></svg>
        Upload
      </a>
      <a href="#/profile" class="flex items-center gap-2 bg-(--fw-surface-2) hover:bg-[#251f49] px-2.5 py-1 rounded-md border border-(--fw-border) hover-border-fw-accent transition-colors shrink-0">
        ${
          currentProfile?.avatarUrl
            ? `<img src="${escapeHtml(currentProfile.avatarUrl)}" alt="Avatar" class="w-6 h-6 rounded object-cover" />`
            : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-400"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>`
        }
        <span class="text-sm font-semibold text-zinc-200 hidden md:block max-w-[120px] truncate">
          ${escapeHtml(currentProfile?.username || "Profile")}
        </span>
      </a>
      <button id="btn-logout" class="text-zinc-400 hover:text-rose-400 p-2 rounded-md border border-transparent hover:border-(--fw-border) transition-colors shrink-0" title="Log out" aria-label="Log out">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
      </button>
    `;

    document.getElementById("btn-logout")?.addEventListener("click", () => {
      localStorage.removeItem(DEMO_ADMIN_STORAGE_KEY);
      if (currentUser?.isDemoAdmin) {
        currentUser = null;
        currentProfile = null;
        updateNav();
        handleRoute();
      } else {
        logout();
      }
    });
  } else {
    navAuthContainer.innerHTML = `
      <button id="btn-login" class="text-sm font-bold bg-fw-gradient text-white px-4 py-1.5 rounded-md transition-all whitespace-nowrap shrink-0">
        Log In
      </button>
    `;
    document
      .getElementById("btn-login")
      ?.addEventListener("click", openAuthModal);
  }
}

function handleProfileSnapshot(user: any, p: UserProfile | null) {
  if (p) {
    if (user.email === "dominumnetwork@gmail.com") {
      p.role = "owner";
    }
    if (
      p.status === "terminated" ||
      (p.status === "banned" && (p.banUntil || 0) > Date.now())
    ) {
      const reason = p.banReason ? ` Reason: ${p.banReason}` : "";
      const time =
        p.status === "banned"
          ? ` You are banned until ${new Date(p.banUntil!).toLocaleString()}.`
          : " Your account has been terminated.";
      showModal("Account Issue", `Uh oh. ${time}${reason}`);
      logout();
      return;
    }

    if (p.unreadWarning) {
      showModal(
        "Warning",
        `Warning (${p.warnings || 1}/5):\n${p.unreadWarning}`,
      );
      supabase
        .from("users")
        .update({ unreadWarning: null, updatedAt: new Date().toISOString() })
        .eq("userId", user.uid)
        .then(() => {});
    }

    if (p.unreadAlert) {
      showModal("Message from Staff", p.unreadAlert);
      supabase
        .from("users")
        .update({ unreadAlert: null, updatedAt: new Date().toISOString() })
        .eq("userId", user.uid)
        .then(() => {});
    }

    currentProfile = p;
  } else {
    currentProfile = null;
  }
  updateNav();
  handleRoute();
}

onAuthStateChanged(auth, async (user) => {
  if (profileChannel) {
    supabase.removeChannel(profileChannel);
    profileChannel = null;
  }

  if (!user && localStorage.getItem(DEMO_ADMIN_STORAGE_KEY) === "1") {
    currentUser = DEMO_ADMIN_USER;
    currentProfile = { ...DEMO_ADMIN_PROFILE };
    updateNav();
    handleRoute();
    return;
  }

  currentUser = user;

  if (user) {
    localStorage.removeItem(DEMO_ADMIN_STORAGE_KEY);
    try {
      let { data: existing, error: fetchErr } = await supabase
        .from("users")
        .select("*")
        .eq("userId", user.uid)
        .maybeSingle();

      const isJwtErr =
        fetchErr &&
        (fetchErr.code === "PGRST301" || /jwt/i.test(fetchErr.message));

      if (isJwtErr) {
        const fallback = await supabasePublic
          .from("users")
          .select("*")
          .eq("userId", user.uid)
          .maybeSingle();
        existing = fallback.data;
      }

      let loadedProfile = existing as UserProfile | null;

      if (!loadedProfile) {
        const now = new Date().toISOString();
        const newProfile: UserProfile = {
          userId: user.uid,
          username: user.displayName || "Anonymous User",
          avatarUrl: user.photoURL || "",
          status: "active",
          role: user.email === "dominumnetwork@gmail.com" ? "owner" : "member",
          emailVerified: user.emailVerified,
          createdAt: now,
          updatedAt: now,
        };
        if (!isJwtErr) {
          const { data: inserted } = await supabase
            .from("users")
            .insert(newProfile)
            .select("*")
            .maybeSingle();
          loadedProfile = (inserted as UserProfile | null) || newProfile;
        } else {
          loadedProfile = newProfile;
        }
      } else if (!isJwtErr && user.emailVerified && !loadedProfile.emailVerified) {
        await supabase
          .from("users")
          .update({ emailVerified: true, updatedAt: new Date().toISOString() })
          .eq("userId", user.uid);
        loadedProfile.emailVerified = true;
      }

      handleProfileSnapshot(user, loadedProfile);
    } catch (e) {
      console.error("Error loading/creating Supabase profile:", e);
      handleProfileSnapshot(user, {
        userId: user.uid,
        username: user.displayName || "Anonymous User",
        avatarUrl: user.photoURL || "",
        status: "active",
        role: user.email === "dominumnetwork@gmail.com" ? "owner" : "member",
        emailVerified: user.emailVerified,
        createdAt: new Date().toISOString(),
      });
    }

    profileChannel = supabase
      .channel(`user-profile-${user.uid}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "users",
          filter: `userId=eq.${user.uid}`,
        },
        (payload) => {
          handleProfileSnapshot(user, payload.new as UserProfile);
        },
      )
      .subscribe();
  } else {
    currentProfile = null;
    updateNav();
    handleRoute();
  }
});

export const appContainer = document.getElementById("app")!;

export let cleanupCurrentPage: (() => void) | null = null;

export function setCleanupCurrentPage(fn: (() => void) | null) {
  cleanupCurrentPage = fn;
}

export function handleRoute() {
  if (cleanupCurrentPage) {
    cleanupCurrentPage();
    cleanupCurrentPage = null;
  }

  mobileNavDrawer?.classList.add("hidden");
  updateNav();

  const hash = window.location.hash || "#/";

  appContainer.innerHTML = "";
  document.body.style.backgroundImage = "none";
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });

  if (hash === "#/" || hash === "#/mods") {
    renderHome(appContainer);
  } else if (hash === "#/about") {
    renderAbout(appContainer);
  } else if (hash === "#/comments") {
    renderGeneralComments(appContainer);
  } else if (hash === "#/admin") {
    renderAdmin(appContainer);
  } else if (hash === "#/upload") {
    renderUpload(appContainer);
  } else if (hash === "#/profile") {
    renderProfile(appContainer);
  } else if (hash === "#/contact") {
    renderContact(appContainer);
  } else if (hash === "#/settings") {
    renderSettings(appContainer);
  } else if (hash.startsWith("#/mod/")) {
    const id = hash.replace("#/mod/", "");
    renderMod(appContainer, id);
  } else {
    renderHome(appContainer);
  }
}

window.addEventListener("hashchange", handleRoute);

handleRoute();

initSecretTheme();
