import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";

const badWords = [
  'fuck', 'shit', 'bitch', 'asshole', 'cunt', 'dick', 'pussy', 'nigger', 'nigga', 'faggot', 'slut', 'whore'
];

const OWNER_EMAIL = "dominumnetwork@gmail.com";

function buildBadWordRegex(word: string) {
  const chars = word.split('');
  const regexParts = chars.map(c => {
    let variations = c;
    if (c === 'a') variations = 'a@4';
    if (c === 'e') variations = 'e3';
    if (c === 'i') variations = 'i1!';
    if (c === 'o') variations = 'o0';
    if (c === 's') variations = 's$5';
    if (c === 't') variations = 't7+';
    return `[${variations}][\\W_]*`;
  });
  return new RegExp(regexParts.join(''), 'gi');
}

const badWordRegexes = badWords.map(buildBadWordRegex);

export function filterText(text: string): string {
  let filtered = text;
  for (const regex of badWordRegexes) {
    filtered = filtered.replace(regex, (match) => '*'.repeat(match.length));
  }
  return filtered;
}

export function initAntiCheat() {
  let authReady = false;
  let isOwner = false;

  onAuthStateChanged(auth, (user) => {
    authReady = true;
    isOwner = (user?.email || "").toLowerCase() === OWNER_EMAIL;
  });

  const detectDevTools = () => {
    if (!authReady || isOwner) return;
    if ((auth.currentUser?.email || "").toLowerCase() === OWNER_EMAIL) return;

    const before = new Date().getTime();

    debugger;
    const after = new Date().getTime();
    if (after - before > 100) {
      document.body.innerHTML = `<div class="flex items-center justify-center h-screen bg-(--fw-bg) text-white p-8 text-center flex-col">
        <h1 class="text-4xl font-black mb-4 text-rose-500">Uh oh, Something went wrong</h1>
        <p class="text-lg text-zinc-400 max-w-2xl">If you were trying to access the page using the browser console or userscript, please don't. I worked hard on this site. Disable your userscript or close the console. Thank you!</p>
      </div>`;
      document.body.className = '';
      window.location.hash = '';
    }
  };

  setInterval(detectDevTools, 1000);
}
