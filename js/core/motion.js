const reducedMotionQuery = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

export function reduit() {
  return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
}

export function prefersReducedMotion() {
  return reduit();
}

function getGsap() {
  return typeof window !== 'undefined' && window.gsap ? window.gsap : null;
}

export function initMotion(root = document) {
  const loader = root.querySelector('#loader, [data-loader]');
  if (loader) {
    playLoader(loader);
  }
  const reveals = root.querySelectorAll('[data-stagger], .stagger-item');
  if (reveals.length) {
    staggerIn(reveals);
  }
  return initParallax(root);
}

export function compter(el, cible, dureeMs = 700) {
  if (!el) return;
  const end = Number(cible) || 0;
  if (reduit()) {
    el.textContent = String(end);
    return;
  }
  const start = Number(String(el.textContent || '0').replace(/[^\d.-]/g, '')) || 0;
  const startTime = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - startTime) / Math.max(150, dureeMs));
    const eased = 1 - Math.pow(1 - t, 3);
    const val = Math.round(start + (end - start) * eased);
    el.textContent = String(val);
    if (t < 1) window.requestAnimationFrame(step);
  };
  window.requestAnimationFrame(step);
}

export function confettis(container = document.body, count = 28) {
  launchConfetti(container, count);
}

export function playLoader(loaderEl, onComplete) {
  if (!loaderEl) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  const finish = () => {
    loaderEl.setAttribute('aria-hidden', 'true');
    loaderEl.style.pointerEvents = 'none';
    loaderEl.style.display = 'none';
    if (typeof onComplete === 'function') onComplete();
  };

  if (reduit()) {
    finish();
    return;
  }

  const gsap = getGsap();
  const logo = loaderEl.querySelector('[data-loader-logo], img, svg');
  const gear = loaderEl.querySelector('[data-loader-gear]');
  const letterY = loaderEl.querySelector('[data-loader-y]');

  if (gsap) {
    const tl = gsap.timeline({ onComplete: finish });
    if (logo) {
      tl.fromTo(logo, { scale: 0.72, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.7)' });
    }
    if (gear) {
      tl.to(gear, { rotation: 360, duration: 0.9, ease: 'power2.inOut', transformOrigin: '50% 50%' }, '<0.1');
    }
    if (letterY) {
      tl.fromTo(letterY, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2)' }, '<0.25');
    }
    tl.to(loaderEl, { opacity: 0, scale: 1.03, duration: 0.35, ease: 'power2.in' }, '+=0.15');
    return;
  }

  loaderEl.animate(
    [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.03)' }],
    { duration: 450, easing: 'ease-in', fill: 'forwards' }
  ).onfinish = finish;
}

export function pageEnter(el) {
  if (!el) return;
  if (reduit()) {
    el.style.opacity = '1';
    el.style.transform = 'none';
    return;
  }
  const gsap = getGsap();
  if (gsap) {
    gsap.fromTo(el, { opacity: 0, y: 18, scale: 0.985 }, { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: 'power2.out', clearProps: 'transform' });
    return;
  }
  el.animate(
    [{ opacity: 0, transform: 'translateY(16px) scale(0.985)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
    { duration: 320, easing: 'ease-out', fill: 'forwards' }
  );
}

export function pageLeave(el, onComplete) {
  if (!el || reduit()) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  const gsap = getGsap();
  if (gsap) {
    gsap.to(el, {
      opacity: 0,
      y: -12,
      duration: 0.22,
      ease: 'power2.in',
      onComplete: () => {
        if (typeof onComplete === 'function') onComplete();
      }
    });
    return;
  }
  el.animate(
    [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-12px)' }],
    { duration: 200, easing: 'ease-in', fill: 'forwards' }
  ).onfinish = () => {
    if (typeof onComplete === 'function') onComplete();
  };
}

export function staggerIn(targets, options = {}) {
  const list = typeof targets === 'string' ? Array.from(document.querySelectorAll(targets)) : Array.from(targets || []);
  if (!list.length) return;

  if (reduit()) {
    list.forEach((item) => {
      item.style.opacity = '1';
      item.style.transform = 'none';
    });
    return;
  }

  const delay = Number.isFinite(options.delay) ? options.delay : 0;
  const stagger = Number.isFinite(options.stagger) ? options.stagger : 0.06;
  const y = Number.isFinite(options.y) ? options.y : 20;
  const gsap = getGsap();

  if (gsap) {
    gsap.fromTo(
      list,
      { opacity: 0, y, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.42, delay, stagger, ease: 'back.out(1.3)', clearProps: 'transform' }
    );
    return;
  }

  list.forEach((item, idx) => {
    item.animate(
      [{ opacity: 0, transform: `translateY(${y}px) scale(0.96)` }, { opacity: 1, transform: 'translateY(0) scale(1)' }],
      { duration: 340, delay: (delay + idx * stagger) * 1000, easing: 'ease-out', fill: 'forwards' }
    );
  });
}

export function popIn(el) {
  if (!el) return;
  if (reduit()) {
    el.style.opacity = '1';
    el.style.transform = 'none';
    return;
  }
  const gsap = getGsap();
  if (gsap) {
    gsap.fromTo(el, { scale: 0.82, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.36, ease: 'back.out(1.8)', clearProps: 'transform' });
    return;
  }
  el.animate(
    [{ opacity: 0, transform: 'scale(0.84)' }, { opacity: 1, transform: 'scale(1)' }],
    { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
  );
}

export function bounceButton(el) {
  if (!el || reduit()) return;
  const gsap = getGsap();
  if (gsap) {
    gsap.fromTo(el, { scale: 0.92 }, { scale: 1, duration: 0.28, ease: 'elastic.out(1, 0.5)', clearProps: 'transform' });
    return;
  }
  el.animate(
    [{ transform: 'scale(0.92)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }],
    { duration: 240, easing: 'ease-out' }
  );
}

export function shakeError(el) {
  if (!el || reduit()) return;
  const gsap = getGsap();
  if (gsap) {
    gsap.fromTo(
      el,
      { x: 0 },
      { keyframes: [{ x: -10 }, { x: 10 }, { x: -7 }, { x: 7 }, { x: -3 }, { x: 0 }], duration: 0.38, ease: 'power1.inOut', clearProps: 'transform' }
    );
    return;
  }
  el.animate(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-9px)' },
      { transform: 'translateX(9px)' },
      { transform: 'translateX(-6px)' },
      { transform: 'translateX(6px)' },
      { transform: 'translateX(0)' }
    ],
    { duration: 360, easing: 'ease-in-out' }
  );
}

export function flipCard(el) {
  if (!el || reduit()) return;
  const gsap = getGsap();
  if (gsap) {
    gsap.fromTo(el, { rotateY: -90, opacity: 0.4 }, { rotateY: 0, opacity: 1, duration: 0.45, ease: 'back.out(1.4)', clearProps: 'transform' });
    return;
  }
  el.animate(
    [{ opacity: 0.4, transform: 'scaleX(0.2)' }, { opacity: 1, transform: 'scaleX(1)' }],
    { duration: 350, easing: 'ease-out' }
  );
}

export function launchConfetti(container = document.body, count = 28) {
  if (!container || reduit()) return;

  const colors = ['#FF0000', '#FFFFFF', '#FFD700', '#25D56E', '#111111'];
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.position = 'fixed';
  layer.style.inset = '0';
  layer.style.pointerEvents = 'none';
  layer.style.overflow = 'hidden';
  layer.style.zIndex = '9999';
  container.appendChild(layer);

  const safeCount = Math.min(Math.max(Number(count) || 24, 8), 48);
  const gsap = getGsap();

  for (let i = 0; i < safeCount; i += 1) {
    const piece = document.createElement('span');
    const size = 8 + Math.floor(Math.random() * 8);
    const startX = 10 + Math.random() * 80;
    const driftX = (Math.random() - 0.5) * 180;
    const fallY = window.innerHeight * (0.45 + Math.random() * 0.45);
    const rot = (Math.random() - 0.5) * 540;

    piece.style.position = 'absolute';
    piece.style.left = `${startX}vw`;
    piece.style.top = '-16px';
    piece.style.width = `${size}px`;
    piece.style.height = `${size}px`;
    piece.style.borderRadius = i % 3 === 0 ? '50%' : '3px';
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.willChange = 'transform, opacity';
    layer.appendChild(piece);

    if (gsap) {
      gsap.to(piece, {
        x: driftX,
        y: fallY,
        rotation: rot,
        opacity: 0,
        duration: 1.1 + Math.random() * 0.6,
        ease: 'power2.out'
      });
    } else {
      piece.animate(
        [
          { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${driftX}px, ${fallY}px, 0) rotate(${rot}deg)`, opacity: 0 }
        ],
        { duration: 1300, easing: 'ease-out', fill: 'forwards' }
      );
    }
  }

  window.setTimeout(() => {
    if (layer.parentNode) layer.parentNode.removeChild(layer);
  }, 1900);
}

export function animateMascot(mascotEl, mood = 'idle') {
  if (!mascotEl) return;
  mascotEl.dataset.mood = mood;
  if (reduit()) return;

  const gsap = getGsap();
  if (gsap) {
    gsap.killTweensOf(mascotEl);
    if (mood === 'happy') {
      gsap.fromTo(mascotEl, { y: 0, scale: 1 }, { y: -14, scale: 1.08, duration: 0.24, yoyo: true, repeat: 3, ease: 'power1.out', clearProps: 'transform' });
      return;
    }
    if (mood === 'sad') {
      gsap.fromTo(mascotEl, { rotation: 0 }, { keyframes: [{ rotation: -6 }, { rotation: 6 }, { rotation: 0 }], duration: 0.45, ease: 'power1.inOut', clearProps: 'transform' });
      return;
    }
    if (mood === 'encourage') {
      gsap.fromTo(mascotEl, { scale: 0.96 }, { scale: 1.05, duration: 0.3, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform' });
      return;
    }
    gsap.to(mascotEl, { y: -5, duration: 1.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    return;
  }

  if (mood === 'happy') {
    mascotEl.animate(
      [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-12px) scale(1.06)' }, { transform: 'translateY(0) scale(1)' }],
      { duration: 480, iterations: 2 }
    );
  } else if (mood === 'sad') {
    mascotEl.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0deg)' }],
      { duration: 400 }
    );
  }
}

export function initParallax(root = document) {
  if (reduit()) return () => {};
  const elements = Array.from(root.querySelectorAll('[data-parallax]'));
  if (!elements.length) return () => {};

  let ticking = false;
  const update = () => {
    ticking = false;
    const scrollY = window.scrollY || 0;
    elements.forEach((el) => {
      const speed = Number(el.dataset.parallax) || 0.12;
      const offset = Math.max(-40, Math.min(40, scrollY * speed));
      el.style.transform = `translate3d(0, ${offset}px, 0)`;
    });
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  return () => window.removeEventListener('scroll', onScroll);
}
