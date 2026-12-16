const KEY = "fw_bk";
const WORD = "boykisser";

export function initSecretTheme() {
  const root = document.documentElement;
  root.classList.toggle("bk", localStorage.getItem(KEY) === "1");
  let typed = "";
  const feed = (text: string) => {
    typed = (typed + text.toLowerCase()).slice(-WORD.length);
    if (typed !== WORD) return;
    typed = "";
    localStorage.setItem(KEY, root.classList.toggle("bk") ? "1" : "0");
  };
  window.addEventListener("keydown", (e) => {
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) feed(e.key);
  }, true);
  window.addEventListener("input", (e) => {
    const { data } = e as InputEvent;
    if (data && data.length > 1) feed(data);
  }, true);
}
