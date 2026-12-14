import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { RESUME_DATA } from './data/portfolioData.js';
import { SceneManager } from './world/SceneManager.js';
import { initAICopilot } from './ai/copilot.js';
import { initOrb3D } from './ai/orb3d.js';

gsap.registerPlugin(ScrollTrigger);

function renderPortfolioSections() {
  const metricsGrid = document.getElementById('metrics-grid');
  if (metricsGrid) {
    metricsGrid.innerHTML = RESUME_DATA.metrics
      .map(
        (m, i) => `
      <article class="metric-card glass-panel gs-reveal" style="--stagger: ${i};">
        <div class="metric-orbit-badge" aria-hidden="true">
          <svg viewBox="0 0 48 48" class="metric-ring-svg">
            <circle class="ring-track" cx="24" cy="24" r="19"></circle>
            <circle class="ring-arc" cx="24" cy="24" r="19" style="--pct: ${m.pct};"></circle>
          </svg>
        </div>
        <div class="metric-value">${m.value}${m.unit ? ` <span class="metric-unit">${m.unit}</span>` : ''}</div>
        <h3 class="metric-label">${m.label}</h3>
        <p class="metric-desc">${m.desc}</p>
      </article>`
      )
      .join('');
  }

  const timelineList = document.getElementById('timeline-list');
  if (timelineList) {
    timelineList.innerHTML = RESUME_DATA.experience
      .map(
        (exp) => `
      <article class="timeline-card glass-panel gs-reveal">
        <div class="timeline-meta">
          <span>${exp.date}</span>
          <span>${exp.location}</span>
        </div>
        <h3 class="timeline-role">${exp.role}</h3>
        <p class="timeline-org">${exp.org}</p>
        <ul class="bullets-list">
          ${exp.bullets.map((b) => `<li>${b}</li>`).join('')}
        </ul>
        <div class="tag-row">
          ${exp.tags.map((t) => `<span class="tech-tag">${t}</span>`).join('')}
        </div>
      </article>`
      )
      .join('');
  }

  const projectsGrid = document.getElementById('projects-grid');
  if (projectsGrid) {
    projectsGrid.innerHTML = RESUME_DATA.projects
      .map(
        (proj, idx) => `
      <article class="project-card glass-panel gs-reveal" data-project-idx="${idx}">
        <div class="project-top-bar">
          <span class="project-year">${proj.year}</span>
          <span class="project-highlight">${proj.badge}</span>
        </div>
        <h3 class="project-title">${proj.title}</h3>
        <p class="project-summary">${proj.summary}</p>
        <ul class="bullets-list">
          ${proj.bullets.map((b) => `<li>${b}</li>`).join('')}
        </ul>
        <div class="tag-row">
          ${proj.tags.map((t) => `<span class="tech-tag">${t}</span>`).join('')}
        </div>
        <div class="project-actions">
          <button type="button" class="btn-inspect" data-project-modal="${proj.id}">
            Inspect Architecture &amp; Pipeline
          </button>
        </div>
      </article>`
      )
      .join('');
  }

  const appsShowcase = document.getElementById('apps-showcase');
  if (appsShowcase) {
    appsShowcase.innerHTML = RESUME_DATA.builtApps
      .map(
        (app, idx) => `
      <div class="app-fly-row ${app.side === 'left' ? 'is-left' : 'is-right'}">
        <article class="app-card glass-panel gs-reveal" data-app-idx="${idx}">
          <div class="app-card-head">
            <img src="${app.logo}" alt="${app.name} logo" class="app-logo-thumb" loading="lazy">
            <div>
              <span class="app-studio">${app.studio}</span>
              <h3 class="app-name">${app.name}</h3>
              <p class="app-tagline">${app.tagline}</p>
            </div>
          </div>
          <p class="project-summary">${app.blurb}</p>
          <ul class="bullets-list">
            ${app.features.map((f) => `<li>${f}</li>`).join('')}
          </ul>
          <div class="tag-row">
            ${app.tags.map((t) => `<span class="tech-tag">${t}</span>`).join('')}
          </div>
          <div class="project-actions">
            <button type="button" class="btn-inspect" data-app-modal="${app.id}">
              Inspect Showcase &amp; Features
            </button>
          </div>
        </article>
      </div>`
      )
      .join('');
  }

  const skillsMatrix = document.getElementById('skills-matrix');
  if (skillsMatrix) {
    skillsMatrix.innerHTML = RESUME_DATA.skillGroups
      .map(
        (g) => `
      <article class="skill-group glass-panel gs-reveal" data-group-filter="${g.filter}">
        <h3>${g.category}</h3>
        <div class="tag-row">
          ${g.items.map((item) => `<span class="tech-tag">${item}</span>`).join('')}
        </div>
      </article>`
      )
      .join('');
  }

  const credGrid = document.getElementById('credentials-grid');
  if (credGrid) {
    credGrid.innerHTML = `
      <article class="credential-card glass-panel gs-reveal">
        <span class="credential-tag">EDUCATION</span>
        <h3>${RESUME_DATA.education.school}</h3>
        <p class="credential-sub">${RESUME_DATA.education.degree}</p>
        <p class="credential-meta">${RESUME_DATA.education.location} &middot; ${RESUME_DATA.education.period}</p>
      </article>
      <article class="credential-card glass-panel gs-reveal">
        <span class="credential-tag">ACHIEVEMENTS &amp; LEADERSHIP</span>
        <ul class="bullets-list">
          ${RESUME_DATA.achievements.map((a) => `<li>${a}</li>`).join('')}
        </ul>
      </article>
      <article class="credential-card glass-panel gs-reveal">
        <span class="credential-tag">CERTIFICATIONS</span>
        <h4 class="cert-subheading">Completed</h4>
        <ul class="bullets-list">
          ${RESUME_DATA.certifications.completed.map((c) => `<li>${c}</li>`).join('')}
        </ul>
        <h4 class="cert-subheading">In Progress</h4>
        <ul class="bullets-list">
          ${RESUME_DATA.certifications.inProgress.map((c) => `<li>${c}</li>`).join('')}
        </ul>
      </article>`;
  }
}

function initNavbar(lenis) {
  const header = document.getElementById('site-header');
  const inner = header?.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  if (!header || !inner || !menu) return;

  let lastWideWidth = 0;

  const measureLayout = () => {
    const headerWidth = header.clientWidth;
    const isWide = header.classList.contains('is-wide');
    if (!isWide && headerWidth <= lastWideWidth && lastWideWidth > 0) return;

    let wasOpen = false;
    try {
      wasOpen = menu.matches(':popover-open');
    } catch {
      wasOpen = false;
    }

    header.classList.add('is-measuring', 'is-wide');
    menu.removeAttribute('popover');

    const fits = inner.scrollWidth <= inner.clientWidth;
    if (fits) {
      lastWideWidth = 0;
    } else {
      lastWideWidth = headerWidth;
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      if (wasOpen && typeof menu.showPopover === 'function') {
        try {
          menu.showPopover();
        } catch {
          // Ignore
        }
      }
    }
    requestAnimationFrame(() => header.classList.remove('is-measuring'));
  };

  const ro = new ResizeObserver(measureLayout);
  ro.observe(header);
  ro.observe(menu);
  measureLayout();

  // Smooth fly-to-section on nav/rail clicks
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(targetEl, { duration: 1.45 });
      } else {
        targetEl.scrollIntoView({ behavior: 'smooth' });
      }
      if (!header.classList.contains('is-wide') && typeof menu.hidePopover === 'function') {
        try {
          menu.hidePopover();
        } catch {
          // Ignore
        }
      }
    });
  });

  window.addEventListener(
    'scroll',
    () => header.classList.toggle('is-scrolled', window.scrollY > 24),
    { passive: true }
  );
}

function initProjectDialog() {
  const dialog = document.getElementById('project-dialog');
  const eyebrowEl = document.getElementById('dialog-eyebrow');
  const titleEl = document.getElementById('dialog-title');
  const bodyEl = document.getElementById('dialog-body');
  const closeBtn = document.getElementById('dialog-close');
  if (!dialog || !eyebrowEl || !titleEl || !bodyEl || !closeBtn) return;

  const openProject = (id) => {
    const data = RESUME_DATA.projects.find((p) => p.id === id);
    if (!data) return;

    eyebrowEl.textContent = data.year;
    titleEl.textContent = data.title;
    bodyEl.innerHTML = '';

    const p = document.createElement('p');
    p.textContent = data.summary;
    p.style.color = '#ded8f5';
    bodyEl.appendChild(p);

    const flow = document.createElement('div');
    flow.className = 'pipeline-flow';
    data.stages.forEach((st) => {
      const node = document.createElement('div');
      node.className = 'pipeline-node';
      node.innerHTML = `<span class="pipeline-step">${st.step}</span><span class="pipeline-name">${st.name}</span>`;
      flow.appendChild(node);
    });
    bodyEl.appendChild(flow);

    const ul = document.createElement('ul');
    ul.className = 'bullets-list';
    data.bullets.forEach((b) => {
      const li = document.createElement('li');
      li.textContent = b;
      ul.appendChild(li);
    });
    bodyEl.appendChild(ul);

    const metricsRow = document.createElement('div');
    metricsRow.className = 'dialog-metrics-row';
    data.metrics.forEach((m) => {
      const pill = document.createElement('span');
      pill.className = 'dialog-metric-pill';
      pill.textContent = m;
      metricsRow.appendChild(pill);
    });
    bodyEl.appendChild(metricsRow);

    dialog.showModal();
  };

  const openApp = (id) => {
    const app = RESUME_DATA.builtApps.find((a) => a.id === id);
    if (!app) return;

    eyebrowEl.textContent = app.studio;
    titleEl.textContent = `${app.name} — ${app.tagline}`;
    bodyEl.innerHTML = '';

    if (app.banner) {
      const img = document.createElement('img');
      img.src = app.banner;
      img.alt = `${app.name} showcase banner`;
      img.className = 'dialog-banner-img';
      bodyEl.appendChild(img);
    }

    const p = document.createElement('p');
    p.textContent = app.blurb;
    p.style.color = '#ded8f5';
    bodyEl.appendChild(p);

    const ul = document.createElement('ul');
    ul.className = 'bullets-list';
    app.features.forEach((f) => {
      const li = document.createElement('li');
      li.textContent = f;
      ul.appendChild(li);
    });
    bodyEl.appendChild(ul);

    const tagsRow = document.createElement('div');
    tagsRow.className = 'dialog-metrics-row';
    app.tags.forEach((t) => {
      const pill = document.createElement('span');
      pill.className = 'dialog-metric-pill';
      pill.textContent = t;
      tagsRow.appendChild(pill);
    });
    bodyEl.appendChild(tagsRow);

    dialog.showModal();
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-project-modal]');
    if (btn) openProject(btn.getAttribute('data-project-modal'));
    const appBtn = e.target.closest('[data-app-modal]');
    if (appBtn) openApp(appBtn.getAttribute('data-app-modal'));
  });

  closeBtn.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
}

function initCopyButtons() {
  const announcer = document.getElementById('live-announcer');
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const val = btn.getAttribute('data-copy');
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        const orig = btn.textContent;
        btn.textContent = 'Copied';
        if (announcer) announcer.textContent = `Copied ${val} to clipboard.`;
        setTimeout(() => {
          btn.textContent = orig;
        }, 1800);
      } catch {
        if (announcer) announcer.textContent = `Copy failed. Value is ${val}.`;
      }
    });
  });
}

function initSkillLabelsOverlay(scene) {
  const container = document.getElementById('skill-3d-labels');
  if (!container) return;

  const tagEls = RESUME_DATA.skillNodes.map((n) => {
    const el = document.createElement('span');
    el.className = 'skill-node-tag';
    el.textContent = n.label;
    el.dataset.cat = n.cat;
    container.appendChild(el);
    return el;
  });

  let activeCat = 'all';

  const updateLabels = (scrollProgress) => {
    const inSkillsZone = scrollProgress >= 0.64 && scrollProgress <= 0.84;
    container.classList.toggle('is-visible', inSkillsZone);
    if (!inSkillsZone) return;

    const projected = scene.getSkillScreenLabels();
    projected.forEach((p, idx) => {
      const el = tagEls[idx];
      if (!el) return;
      const matches = activeCat === 'all' || p.cat === activeCat;
      if (!p.visible) {
        el.style.opacity = '0';
        return;
      }
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -140%)`;
      el.style.opacity = matches ? '0.92' : '0.18';
      el.style.borderColor = matches ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255, 255, 255, 0.12)';
    });
  };

  scene.onFrame = updateLabels;

  document.querySelectorAll('[data-skill-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('[data-skill-filter]').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      activeCat = chip.getAttribute('data-skill-filter') || 'all';
      scene.setSkillFilter(activeCat);
      updateLabels(scene.scrollSmooth);
    });
  });
}

function initMagneticCursor() {
  const orb = document.getElementById('cursor-orb');
  if (!orb || !window.matchMedia('(hover: hover)').matches) return;
  let tx = -100;
  let ty = -100;
  let cx = -100;
  let cy = -100;

  window.addEventListener(
    'pointermove',
    (e) => {
      tx = e.clientX;
      ty = e.clientY;
    },
    { passive: true }
  );

  const follow = () => {
    cx += (tx - cx) * 0.16;
    cy += (ty - cy) * 0.16;
    orb.style.transform = `translate3d(${cx - 14}px, ${cy - 14}px, 0)`;
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);
}

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderPortfolioSections();

  const canvas = document.getElementById('webgl-world');
  const scene = new SceneManager(canvas, { prefersReducedMotion });
  const orb = initOrb3D(document.getElementById('orb-canvas'), { prefersReducedMotion });

  let lenis = null;
  if (!prefersReducedMotion) {
    lenis = new Lenis({
      duration: 1.35,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  // Master 3D Camera Fly-Through ScrollTrigger
  const progressBar = document.getElementById('scroll-progress-bar');
  const dialFill = document.getElementById('scroll-dial-fill');
  const dialText = document.getElementById('scroll-dial-text');
  const depthReadout = document.getElementById('depth-readout');
  const DIAL_CIRC = 150.8;

  const updateHUD = (p) => {
    if (progressBar) progressBar.style.transform = `scaleX(${p})`;
    if (dialFill) dialFill.style.strokeDashoffset = (DIAL_CIRC * (1 - p)).toFixed(2);
    if (dialText) dialText.textContent = p > 0.96 ? 'TOP' : `${Math.round(p * 100)}%`;
    if (depthReadout) {
      const zMeters = 11.8 - p * 182.8;
      depthReadout.textContent = `Z: ${zMeters >= 0 ? '+' : ''}${zMeters.toFixed(1)}m`;
    }
  };

  ScrollTrigger.create({
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      scene.setScrollProgress(self.progress, self.getVelocity());
      updateHUD(self.progress);
    },
  });

  // Per-zone active nav & waypoint tracking
  const sections = document.querySelectorAll('main .fly-section');
  const navLinks = document.querySelectorAll('.site-menu .nav-link');
  const railDots = document.querySelectorAll('.flight-rail .rail-dot');

  sections.forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec,
      start: 'top center',
      end: 'bottom center',
      onToggle: ({ isActive }) => {
        if (!isActive) return;
        const id = sec.getAttribute('id');
        const idx = sec.getAttribute('data-zone-idx');
        navLinks.forEach((link) => {
          const match = link.getAttribute('href') === `#${id}`;
          link.classList.toggle('target-current', match);
          link.setAttribute('aria-current', match ? 'true' : 'false');
        });
        railDots.forEach((dot) => {
          dot.classList.toggle('is-active', dot.getAttribute('data-zone') === idx);
        });
      },
    });
  });

  // Kinetic GSAP section card entrances
  if (!prefersReducedMotion) {
    document.querySelectorAll('.gs-reveal').forEach((el) => {
      gsap.from(el, {
        y: 34,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 86%',
          once: true,
        },
      });
    });
  }

  // Spotlight 3D Project Monoliths & Built App Logos on Card Hover
  document.querySelectorAll('.project-card').forEach((card) => {
    const idx = Number(card.getAttribute('data-project-idx'));
    card.addEventListener('pointerenter', () => scene.focusProject(idx));
    card.addEventListener('pointerleave', () => scene.focusProject(-1));
  });
  document.querySelectorAll('.app-card').forEach((card) => {
    const idx = Number(card.getAttribute('data-app-idx'));
    card.addEventListener('pointerenter', () => scene.focusApp(idx));
    card.addEventListener('pointerleave', () => scene.focusApp(-1));
  });

  // Dial back-to-top
  document.getElementById('scroll-dial')?.addEventListener('click', () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.6 });
    else window.scrollTo({ top: 0, behavior: 'auto' });
  });

  // Pause / Resume 3D Toggle
  const motionToggle = document.getElementById('motion-toggle');
  const motionLabel = document.getElementById('motion-toggle-label');
  let motionPaused = prefersReducedMotion;

  const syncMotion = () => {
    document.body.classList.toggle('motion-paused', motionPaused);
    if (motionLabel) motionLabel.textContent = motionPaused ? '3D PAUSED' : '3D LIVE';
    motionToggle?.setAttribute('aria-label', motionPaused ? 'Resume 3D camera and animations' : 'Pause 3D camera and animations');
  };
  syncMotion();

  motionToggle?.addEventListener('click', () => {
    motionPaused = !motionPaused;
    scene.setPaused(motionPaused);
    orb.setPaused(motionPaused);
    syncMotion();
  });

  initNavbar(lenis);
  initSkillLabelsOverlay(scene);
  initProjectDialog();
  initCopyButtons();
  initMagneticCursor();
  initAICopilot({ scene, lenis, orb });
  updateHUD(0);
});
