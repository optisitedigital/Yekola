export function render(container, exercise, context = {}) {
  if (!container || !exercise) return () => {};

  container.replaceChildren();

  const wrapper = document.createElement('div');
  wrapper.className = 'exercise-ballons';

  const header = document.createElement('div');
  header.className = 'exercise-prompt-row';

  const promptEl = document.createElement('p');
  promptEl.className = 'exercise-prompt';
  promptEl.textContent = String(exercise.prompt || 'Éclate les bons ballons !');
  header.appendChild(promptEl);

  if (typeof context.speak === 'function') {
    const audioBtn = document.createElement('button');
    audioBtn.type = 'button';
    audioBtn.className = 'btn-audio';
    audioBtn.setAttribute('aria-label', 'Écouter la consigne');
    audioBtn.textContent = '🔊';
    audioBtn.addEventListener('click', () => {
      context.speak(exercise.audio || exercise.audioText || exercise.prompt || '');
    });
    header.appendChild(audioBtn);
  }

  wrapper.appendChild(header);

  const stage = document.createElement('div');
  stage.className = 'ballons-stage';
  stage.style.display = 'flex';
  stage.style.flexWrap = 'wrap';
  stage.style.justifyContent = 'center';
  stage.style.alignItems = 'center';
  stage.style.gap = '16px';
  stage.style.padding = '16px 8px';
  stage.style.minHeight = '220px';

  const items = Array.isArray(exercise.items) ? exercise.items : [];
  const targets = Array.isArray(exercise.targets)
    ? exercise.targets.map((t) => String(t))
    : [String(exercise.target ?? exercise.answer ?? '')];

  const requiredHits = items.filter((item) => {
    const val = typeof item === 'object' && item !== null ? String(item.value ?? item.label ?? '') : String(item);
    return targets.includes(val);
  }).length || 1;

  let hits = 0;
  let locked = false;
  const timers = [];
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  items.forEach((rawItem, index) => {
    const label = typeof rawItem === 'object' && rawItem !== null
      ? String(rawItem.label ?? rawItem.value ?? '')
      : String(rawItem);
    const value = typeof rawItem === 'object' && rawItem !== null
      ? String(rawItem.value ?? rawItem.label ?? '')
      : String(rawItem);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'balloon-btn touch-target';
    btn.textContent = label;
    btn.style.minWidth = '76px';
    btn.style.minHeight = '84px';
    btn.style.padding = '12px 18px';
    btn.style.borderRadius = '50% 50% 46% 46%';
    btn.style.border = '3px solid #111111';
    btn.style.backgroundColor = '#FFFFFF';
    btn.style.color = '#B80000';
    btn.style.fontSize = '1.35rem';
    btn.style.fontWeight = '800';
    btn.style.cursor = 'pointer';
    btn.style.boxShadow = '0 6px 0 #111111';
    btn.style.transition = 'transform 180ms ease, opacity 200ms ease';
    btn.style.touchAction = 'manipulation';

    if (!reducedMotion) {
      const floatAnim = btn.animate(
        [
          { transform: 'translateY(0px)' },
          { transform: `translateY(${index % 2 === 0 ? -8 : 8}px)` },
          { transform: 'translateY(0px)' }
        ],
        {
          duration: 1800 + (index % 3) * 350,
          iterations: Infinity,
          easing: 'ease-in-out'
        }
      );
      btn._floatAnim = floatAnim;
    }

    btn.addEventListener('click', () => {
      if (locked || btn.disabled) return;

      if (targets.includes(value)) {
        btn.disabled = true;
        hits += 1;
        if (btn._floatAnim) btn._floatAnim.cancel();

        if (!reducedMotion) {
          btn.animate(
            [
              { transform: 'scale(1)', opacity: 1 },
              { transform: 'scale(1.28)', opacity: 0.7 },
              { transform: 'scale(0.2)', opacity: 0 }
            ],
            { duration: 240, easing: 'ease-out', fill: 'forwards' }
          );
        } else {
          btn.style.opacity = '0.25';
        }

        if (typeof context.playSound === 'function') {
          context.playSound('pop');
        }

        if (hits >= requiredHits) {
          locked = true;
          const t = window.setTimeout(() => {
            if (typeof context.onSuccess === 'function') {
              context.onSuccess();
            }
          }, 260);
          timers.push(t);
        }
      } else {
        if (!reducedMotion) {
          btn.animate(
            [
              { transform: 'translateX(0)' },
              { transform: 'translateX(-8px)' },
              { transform: 'translateX(8px)' },
              { transform: 'translateX(0)' }
            ],
            { duration: 280, easing: 'ease-in-out' }
          );
        }
        if (typeof context.playSound === 'function') {
          context.playSound('error');
        }
        if (typeof context.onMistake === 'function') {
          context.onMistake();
        }
      }
    });

    stage.appendChild(btn);
  });

  wrapper.appendChild(stage);
  container.appendChild(wrapper);

  return () => {
    timers.forEach((id) => window.clearTimeout(id));
    Array.from(stage.querySelectorAll('button')).forEach((b) => {
      if (b._floatAnim) b._floatAnim.cancel();
    });
  };
}

export default { render };
