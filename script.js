/* =========================================================
   Myth or Molecule? — shared script for every page
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  /* ---------- Mobile nav toggle ---------- */
  const toggle = document.querySelector(".nav-toggle");
  const links = document.getElementById("nav-links");

  if (toggle && links) {
    const setOpen = (open) => {
      links.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    // Close the menu after tapping a link (e.g. "Supplements" jumps on the same page)
    links.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => setOpen(false))
    );

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
  }

  /* ---------- Supplement pages: highlight the current section in the jump bar ---------- */
  const jumpLinks = document.querySelectorAll(".jump a[href^='#']");
  if (jumpLinks.length) {
    const sections = [...jumpLinks]
      .map((a) => ({ link: a, el: document.getElementById(a.getAttribute("href").slice(1)) }))
      .filter((s) => s.el);
    let current = null;

    const update = () => {
      // active = last section whose top has passed just under the sticky bars;
      // at the very bottom of the page, the last section wins
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let active = null;
      sections.forEach((s) => {
        if (s.el.getBoundingClientRect().top <= 140) active = s;
      });
      if (atBottom) active = sections[sections.length - 1];
      if (active === current) return;
      current = active;
      jumpLinks.forEach((a) => a.classList.remove("active"));
      if (active) {
        active.link.classList.add("active");
        // keep the active chip visible in the sideways-scrolling bar (phones)
        const bar = active.link.closest("ul");
        bar.scrollTo({ left: active.link.offsetLeft - (bar.clientWidth - active.link.offsetWidth) / 2, behavior: "smooth" });
      }
    };

    let ticking = false;
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { update(); ticking = false; });
    }, { passive: true });
    update();
  }

  /* ---------- Amino acid demo (BCAAs page) ----------
     Markup: .aa-demo > .aa-modes button[data-mode="bcaa|complete"], .aa-tile (add .bcaa to the 3 BCAAs), .aa-status */
  document.querySelectorAll(".aa-demo").forEach((demo) => {
    const buttons = demo.querySelectorAll(".aa-modes button");
    const tiles = demo.querySelectorAll(".aa-tile");
    const status = demo.querySelector(".aa-status");

    const show = (mode) => {
      let on = 0;
      tiles.forEach((t) => {
        const lit = mode === "complete" || t.classList.contains("bcaa");
        t.classList.toggle("on", lit);
        if (lit) on++;
      });
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
      const done = on === tiles.length;
      status.classList.toggle("complete", done);
      status.innerHTML = `<span class="aa-count">${on} / ${tiles.length}</span>` +
        (done ? status.dataset.complete : status.dataset.missing);
    };

    buttons.forEach((b) => b.addEventListener("click", () => show(b.dataset.mode)));
    show("bcaa");
  });

  /* ---------- Picker / tabs ----------
     Markup: .picker > .picker-tabs[role=tablist] > button[role=tab][data-panel="id"], and .picker-panel[role=tabpanel][id] */
  document.querySelectorAll(".picker").forEach((picker) => {
    const tabs = [...picker.querySelectorAll(".picker-tabs button")];
    const select = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.dataset.panel);
        if (panel) panel.hidden = !on;
      });
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        const next = tabs[(i + step + tabs.length) % tabs.length];
        next.focus();
        select(next);
      });
    });
    select(tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0]);
  });

  /* ---------- Blend guessing game (Proprietary Blends page) ----------
     Markup: .blend-game > input[type=range], .guess-out, button.reveal-btn, .reveal-panel[hidden] with .your-guess */
  document.querySelectorAll(".blend-game").forEach((game) => {
    const range = game.querySelector('input[type="range"]');
    const out = game.querySelector(".guess-out");
    const btn = game.querySelector(".reveal-btn");
    const panel = game.querySelector(".reveal-panel");
    const yours = game.querySelector(".your-guess");
    const fmt = (n) => Number(n).toLocaleString("en-US") + " mg";

    const sync = () => { out.textContent = fmt(range.value); };
    range.addEventListener("input", sync);
    sync();

    btn.addEventListener("click", () => {
      yours.textContent = fmt(range.value);
      panel.hidden = false;
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    range.addEventListener("change", () => {
      if (!panel.hidden) yours.textContent = fmt(range.value);
    });
  });

  /* ---------- Quiz (pages/quiz.html) ----------
     Questions live in <script type="application/json" id="quiz-data"> on the quiz page. */
  const quiz = document.querySelector(".quiz");
  const quizData = document.getElementById("quiz-data");
  if (quiz && quizData) {
    const questions = JSON.parse(quizData.textContent);
    const $ = (sel) => quiz.querySelector(sel);
    const els = {
      play: $(".quiz-play"), end: $(".quiz-end"),
      count: $(".quiz-count"), running: $(".quiz-running"), bar: $(".quiz-bar span"),
      topic: $(".quiz-topic"), claim: $(".quiz-claim"),
      buttons: quiz.querySelectorAll(".quiz-choices button"),
      feedback: $(".quiz-feedback"), result: $(".quiz-result"), answer: $(".quiz-answer"),
      explain: $(".quiz-explain"), link: $(".quiz-link"), next: $(".quiz-next"),
      score: $(".quiz-score"), endTitle: $(".quiz-end-title"), endText: $(".quiz-end-text"),
      recap: $(".quiz-recap"), restart: $(".quiz-restart"),
    };
    const label = { myth: "Myth", molecule: "Molecule" };
    let i = 0, score = 0, picks = [];

    const show = (focus = true) => {
      const q = questions[i];
      els.count.textContent = `Claim ${i + 1} of ${questions.length}`;
      els.running.textContent = `Score: ${score}`;
      els.bar.style.width = `${(i / questions.length) * 100}%`;
      els.topic.textContent = q.topic;
      els.claim.textContent = `“${q.claim}”`;
      els.buttons.forEach((b) => { b.disabled = false; b.className = ""; });
      els.feedback.hidden = true;
      if (focus) els.claim.focus();
    };

    const answer = (choice) => {
      const q = questions[i];
      const right = choice === q.answer;
      if (right) score++;
      picks.push(right);
      els.buttons.forEach((b) => {
        b.disabled = true;
        if (b.dataset.choice === q.answer) b.classList.add("is-right");
        else if (b.dataset.choice === choice) b.classList.add("is-wrong");
      });
      els.result.textContent = right ? "Correct!" : "Not quite";
      els.result.className = "quiz-result " + (right ? "right" : "wrong");
      els.answer.innerHTML = `The answer is <strong>${label[q.answer]}</strong>.`;
      els.explain.innerHTML = q.explain;
      els.link.href = q.page;
      els.link.textContent = `Read the full ${q.topic} page →`;
      els.next.textContent = i === questions.length - 1 ? "See my score" : "Next claim";
      els.running.textContent = `Score: ${score}`;
      els.bar.style.width = `${((i + 1) / questions.length) * 100}%`;
      els.feedback.hidden = false;
      els.next.focus();
    };

    const finish = () => {
      els.play.hidden = true;
      els.end.hidden = false;
      els.score.textContent = `${score}/${questions.length}`;
      const tier = score === questions.length ? 0 : score >= 4 ? 1 : score >= 2 ? 2 : 3;
      els.endTitle.textContent = ["Perfect score!", "Nice work!", "Getting there", "Time to read up"][tier];
      els.endText.textContent = [
        "You can spot a myth from a molecule. Your wallet thanks you.",
        "You've got a good eye. Check the ones you missed below.",
        "The gym talk got you on a few. Tap a claim below to see the science.",
        "No shame. That's what TikTok wants you to believe. Tap a claim below to see what really happens.",
      ][tier];
      els.recap.innerHTML = questions.map((q, n) =>
        `<li><a href="${q.page}">${q.topic}</a><span class="mark ${picks[n] ? "right" : "wrong"}">${picks[n] ? "✓ Right" : "✗ Missed"}</span></li>`
      ).join("");
      els.score.focus();
    };

    els.buttons.forEach((b) => b.addEventListener("click", () => answer(b.dataset.choice)));
    els.next.addEventListener("click", () => {
      i++;
      if (i < questions.length) show(); else finish();
    });
    els.restart.addEventListener("click", () => {
      i = 0; score = 0; picks = [];
      els.end.hidden = true;
      els.play.hidden = false;
      show();
    });

    quiz.hidden = false;
    show(false);
  }

  /* ---------- Before You Buy checklist ----------
     Ticks are remembered in this browser only (localStorage), and the page works without it. */
  const buyList = document.querySelector(".buy-list");
  if (buyList) {
    const KEY = "mom-checklist";
    const boxes = [...buyList.querySelectorAll('input[type="checkbox"]')];
    const count = document.querySelector(".check-count");
    const bar = document.querySelector(".check-progress .quiz-bar span");
    const ready = document.querySelector(".ready");
    const reset = document.querySelector(".check-reset");

    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }

    const update = () => {
      const done = boxes.filter((b) => b.checked).length;
      boxes.forEach((b) => b.closest(".buy-item").classList.toggle("done", b.checked));
      count.textContent = `${done} / ${boxes.length} checked`;
      bar.style.width = `${(done / boxes.length) * 100}%`;
      ready.hidden = done !== boxes.length;
      try {
        localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(boxes.map((b) => [b.id, b.checked]))));
      } catch (e) { /* storage blocked: ticks just won't be remembered */ }
    };

    boxes.forEach((b) => {
      b.checked = !!saved[b.id];
      b.addEventListener("change", update);
    });
    if (reset) reset.addEventListener("click", () => { boxes.forEach((b) => (b.checked = false)); update(); });
    update();
  }

  /* ---------- RCSB Mol* 3D viewer ----------
     Markup: figure.molviewer[data-pdb] > .molviewer-stage[id] > button.mol-load
     The viewer library is large, so it's only downloaded when a reader taps the button. */
  const MOLSTAR = "https://cdn.jsdelivr.net/npm/@rcsb/rcsb-molstar@2.14.7/build/dist/viewer/";
  let molstarReady = null;
  const loadMolstar = () => {
    if (molstarReady) return molstarReady;
    molstarReady = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = MOLSTAR + "rcsb-molstar.css";
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = MOLSTAR + "rcsb-molstar.js";
      js.onload = () => resolve(window.rcsbMolstar);
      js.onerror = reject;
      document.head.appendChild(js);
    });
    return molstarReady;
  };
  document.querySelectorAll(".molviewer").forEach((fig) => {
    const stage = fig.querySelector(".molviewer-stage");
    const btn = fig.querySelector(".mol-load");
    if (!stage || !btn) return;
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = "Loading\u2026";
      try {
        const lib = await loadMolstar();
        stage.innerHTML = "";
        stage.classList.add("loaded");
        const viewer = new lib.Viewer(stage.id, {
          layoutShowControls: false,
          layoutShowSequence: false,
          layoutShowLog: false,
          showImportControls: false,
          showSessionControls: false,
          viewportShowExpand: true,
        });
        await viewer.loadPdbId(fig.dataset.pdb.toLowerCase());
      } catch (e) {
        stage.classList.remove("loaded");
        stage.innerHTML = '<p class="mol-hint">The 3D viewer couldn\'t load. Use the RCSB link below instead.</p>';
      }
    });
  });

  /* ---------- Fade cards in as they scroll into view ---------- */
  const targets = document.querySelectorAll(".card, .step, .tool, .stat, .reaction, .evidence-card, .verdict-card, .compare, .chart-card, .helix-figure, .picker");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    targets.forEach((el) => {
      el.classList.add("reveal");
      io.observe(el);
    });
  }
});
