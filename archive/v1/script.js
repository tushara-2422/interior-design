/* Halden Studio — interactions
   Smooth scroll (Lenis), parallax, reveals, horizontal gallery, cursor. */

(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const lerp = (a, b, n) => a + (b - a) * n;
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isDesktop = () => window.innerWidth > 760;

  document.body.classList.add("is-loading");

  /* ---------- Preloader ---------- */
  const loader = $(".loader");
  const countEl = $("[data-count]");
  let count = 0;
  const tick = setInterval(() => {
    count = Math.min(100, count + Math.ceil(Math.random() * 9));
    countEl.textContent = count;
    if (count >= 100) {
      clearInterval(tick);
      setTimeout(finishLoading, 250);
    }
  }, 45);

  function finishLoading() {
    loader.classList.add("is-done");
    document.body.classList.remove("is-loading");
    setTimeout(() => {
      document.body.classList.add("is-ready");
      $(".nav").classList.add("is-in");
      $$(".hero .reveal").forEach((el, i) => setTimeout(() => el.classList.add("is-in"), 500 + i * 150));
    }, 350);
    setTimeout(() => loader.remove(), 1400);
  }

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9 });
  }

  $$("[data-scroll-to]").forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (!id || !id.startsWith("#")) return;
      const target = id === "#top" ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      document.body.classList.remove("menu-open");
      if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.6 });
      else window.scrollTo({ top: target === 0 ? 0 : target.offsetTop, behavior: "smooth" });
    });
  });

  /* ---------- Mobile menu ---------- */
  $(".nav__burger").addEventListener("click", () => document.body.classList.toggle("menu-open"));

  /* ---------- Split intro text into words ---------- */
  const wordsEl = $("[data-words]");
  if (wordsEl) {
    wordsEl.innerHTML = wordsEl.textContent
      .trim()
      .split(/\s+/)
      .map((w) => `<span class="w">${w}</span>`)
      .join(" ");
  }
  const words = $$(".intro__text .w");

  /* ---------- Reveal on view ---------- */
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    },
    { threshold: 0.18 }
  );
  $$(".reveal, .reveal-img").forEach((el) => {
    if (!el.closest(".hero")) io.observe(el);
  });

  /* ---------- Counters ---------- */
  const countIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const end = +el.dataset.counter;
        const start = performance.now();
        const dur = 1800;
        const step = (t) => {
          const p = clamp((t - start) / dur, 0, 1);
          const eased = 1 - Math.pow(1 - p, 4);
          el.textContent = Math.round(end * eased);
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        countIO.unobserve(el);
      });
    },
    { threshold: 0.6 }
  );
  $$("[data-counter]").forEach((el) => countIO.observe(el));

  /* ---------- Horizontal work gallery ---------- */
  const work = $(".work");
  const track = $(".work__track");
  const workBar = $(".work__progress i");
  let trackDistance = 0;

  function sizeWork() {
    if (!isDesktop()) {
      work.style.height = "";
      track.style.transform = "";
      return;
    }
    trackDistance = Math.max(0, track.scrollWidth - window.innerWidth);
    work.style.height = `${trackDistance + window.innerHeight}px`;
  }

  /* ---------- Services hover image ---------- */
  const float = $(".services__float");
  const floatImg = $("img", float);
  const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const floatPos = { x: mouse.x, y: mouse.y };

  window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  $$(".service").forEach((s) => {
    const pre = new Image();
    pre.src = s.dataset.img;
    s.addEventListener("mouseenter", () => {
      floatImg.src = s.dataset.img;
      float.classList.add("is-on");
    });
    s.addEventListener("mouseleave", () => float.classList.remove("is-on"));
  });

  /* ---------- Glass cursor on project cards ---------- */
  const cursor = $(".cursor");
  const cursorPos = { x: mouse.x, y: mouse.y };
  $$("[data-cursor]").forEach((el) => {
    el.addEventListener("mouseenter", () => isDesktop() && cursor.classList.add("is-active"));
    el.addEventListener("mouseleave", () => cursor.classList.remove("is-active"));
  });

  /* ---------- Process steps ---------- */
  const steps = $$(".step");
  const frames = $$(".process__frame img");
  const stepLabel = $("[data-step]");
  let activeStep = -1;

  function setStep(i) {
    if (i === activeStep) return;
    activeStep = i;
    steps.forEach((s, n) => s.classList.toggle("is-active", n === i));
    frames.forEach((f, n) => f.classList.toggle("is-active", n === i));
    stepLabel.textContent = String(i + 1).padStart(2, "0");
  }

  /* ---------- Nav colour + hide on scroll ---------- */
  const nav = $(".nav");
  const darkSections = $$(".hero, .work, .quote, .footer");
  let lastY = 0;

  /* ---------- Parallax targets ---------- */
  const parallax = $$("[data-parallax]");
  const parallaxImgs = $$("[data-parallax-img]");

  /* ---------- Main loop ---------- */
  function update() {
    const y = window.scrollY;
    const vh = window.innerHeight;

    // nav: hide when scrolling down, show when scrolling up
    if (document.body.classList.contains("is-ready")) {
      const goingDown = y > lastY + 2;
      const goingUp = y < lastY - 2;
      if (goingDown && y > vh * 0.6) nav.classList.add("is-hidden");
      else if (goingUp || y < 50) nav.classList.remove("is-hidden");
    }
    lastY = y;

    const navY = 44;
    const overDark = darkSections.some((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= navY && r.bottom >= navY;
    });
    nav.classList.toggle("on-light", !overDark);

    // parallax full-bleed media
    if (!reduced) {
      parallax.forEach((el) => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        el.style.transform = `translate3d(0, ${r.top * -parseFloat(el.dataset.parallax)}px, 0)`;
      });
      parallaxImgs.forEach((el) => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const center = r.top + r.height / 2 - vh / 2;
        el.style.transform = `translate3d(0, ${center * -parseFloat(el.dataset.parallaxImg)}px, 0)`;
      });
    }

    // intro words light up as you read
    if (words.length) {
      const r = wordsEl.getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
      const lit = Math.floor(p * words.length * 1.05);
      words.forEach((w, i) => w.classList.toggle("on", i < lit));
    }

    // horizontal work scroll
    if (isDesktop() && trackDistance > 0) {
      const r = work.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - vh), 0, 1);
      track.style.transform = `translate3d(${-p * trackDistance}px, 0, 0)`;
      workBar.style.transform = `scaleX(${p})`;
    }

    // process steps — whichever is closest to the middle of the screen
    let best = 0;
    let bestDist = Infinity;
    steps.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - vh / 2);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    setStep(best);

    // floating images follow the mouse with a little lag
    floatPos.x = lerp(floatPos.x, mouse.x, 0.12);
    floatPos.y = lerp(floatPos.y, mouse.y, 0.12);
    float.style.left = `${floatPos.x - 150}px`;
    float.style.top = `${floatPos.y - 190}px`;

    cursorPos.x = lerp(cursorPos.x, mouse.x, 0.2);
    cursorPos.y = lerp(cursorPos.y, mouse.y, 0.2);
    cursor.style.left = `${cursorPos.x}px`;
    cursor.style.top = `${cursorPos.y}px`;
  }

  function raf(t) {
    if (lenis) lenis.raf(t);
    update();
    requestAnimationFrame(raf);
  }

  window.addEventListener("resize", () => {
    sizeWork();
    if (lenis) lenis.resize();
  });
  window.addEventListener("load", () => {
    sizeWork();
    if (lenis) lenis.resize();
  });

  sizeWork();
  requestAnimationFrame(raf);
})();
