/* The visit count at the bottom right. A browser counts once a day; the day
   of its last visit is remembered in the browser itself, nothing about the
   visitor is sent. The server is likes/worker.js: GET reads and POST counts,
   both answer {"total": n, "today": n}. Without an answer nothing is shown. */
(function () {
  "use strict";

  const line = document.querySelector(".visits");
  if (!line) return;
  const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "/api/visits" : line.dataset.api;
  if (!API) return;

  const tr = (text, ...args) => (window.I18n ? window.I18n.t(text, ...args) : text.replace(/\{(\d)\}/g, (m, i) => args[i]));
  const today = new Date().toDateString();
  let before = null;
  try { before = localStorage.getItem("visit"); } catch (e) { /* private mode */ }
  // automated browsers read the number but are not visitors
  const fresh = before !== today && !navigator.webdriver;

  fetch(API, { method: fresh ? "POST" : "GET" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((data) => {
    if (!Number.isFinite(data.total) || !Number.isFinite(data.today)) return;
    if (fresh) try { localStorage.setItem("visit", today); } catch (e) { /* private mode */ }

    const show = (total) => {
      const [head, tail] = tr("{0} visits · {1} today", "\u0000", data.today.toLocaleString("en-US")).split("\u0000");
      const number = document.createElement("b");
      number.textContent = total.toLocaleString("en-US");
      line.replaceChildren(head, number, tail);
      return number;
    };
    document.addEventListener("langchange", () => show(data.total));
    line.hidden = false;

    // the visitor sees the counter go up by one: that one is them
    const calm = !document.documentElement.classList.contains("fx");
    if (!fresh || calm || !line.animate) { show(data.total); return; }
    show(data.total - 1);
    new IntersectionObserver((entries, watch) => {
      if (!entries[0].isIntersecting) return;
      watch.disconnect();
      setTimeout(() => {
        show(data.total).animate([{ transform: "translateY(-0.9em)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,1.6,.4,1)" });
      }, 900);
    }, { threshold: 1 }).observe(line);
  }).catch(() => { /* no server: nothing to show */ });
})();
