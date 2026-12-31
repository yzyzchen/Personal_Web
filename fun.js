/* The buttons that start something. Until a visitor has tried one it carries
   a light running round its edge; under the pointer it leans that way, and a
   press sets off a burst of goal markers. Styling is in style.css (.fun). */
(function () {
  "use strict";
  const lively = document.documentElement.classList.contains("fx");
  const buttons = document.querySelectorAll(".fun");

  function burst(el, x, y) {
    const cs = getComputedStyle(el), colors = ["--goal", "--goal-ink", "--ink"].map((n) => cs.getPropertyValue(n).trim());
    for (let i = 0; i < 16; i++) {
      const bit = document.createElement("i"), a = (i / 16) * Math.PI * 2 + Math.random() * 0.4, d = 34 + Math.random() * 46, s = 4 + Math.random() * 5;
      bit.className = "fun-bit";
      bit.style.cssText = `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;background:${colors[i % 3]}`;
      document.body.append(bit);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      bit.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${90 + Math.random() * 180}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx * 1.15}px, ${dy * 1.15 + 26}px) rotate(300deg) scale(0.2)`, opacity: 0 },
      ], { duration: 620 + Math.random() * 260, easing: "cubic-bezier(.15,.8,.35,1)" }).onfinish = () => bit.remove();
    }
  }

  buttons.forEach((el) => {
    el.addEventListener("click", (e) => {
      el.classList.add("is-tried");
      if (!lively || !el.animate) return;
      const r = el.getBoundingClientRect(), keyed = !e.clientX && !e.clientY;
      burst(el, keyed ? r.left + r.width / 2 : e.clientX, keyed ? r.top + r.height / 2 : e.clientY);
    });
    if (!lively) return;
    el.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--tx", (((e.clientX - r.left) / r.width - 0.5) * 7).toFixed(1) + "px");
      el.style.setProperty("--ty", (((e.clientY - r.top) / r.height - 0.5) * 6).toFixed(1) + "px");
    });
    el.addEventListener("pointerleave", () => { el.style.removeProperty("--tx"); el.style.removeProperty("--ty"); });
  });

  // the light only runs while its button is on screen
  if (lively && window.IntersectionObserver) {
    const seen = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle("is-near", en.isIntersecting)), { threshold: 0.6 });
    buttons.forEach((el) => seen.observe(el));
  }
})();
