import { pageEnter, launchConfetti, animateMascot } from '../core/motion.js';

const EXERCISE_MODULES = {
  qcm: () => import('./exercises/qcm.js'),
  glisser: () => import('./exercises/glisser.js'),
  trace: () => import('./exercises/trace.js'),
  mot: () => import('./exercises/mot.js'),
  memoire: () => import('./exercises/memoire.js'),
  ecoute: () => import('./exercises/ecoute.js'),
  compter: () => import('./exercises/compter.js'),
  ballons: () => import('./exercises/ballons.js'),
  droite: () => import('./exercises/droite.js'),
  monnaie: () => import('./exercises/monnaie.js')
};

function sanitizeType(type) {
  const clean = String(type || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(EXERCISE_MODULES, clean) ? clean : null;
}

function computeStars(mistakes, total) {
  if (total <= 0) return 1;
  const ratio = mistakes / total;
  if (mistakes === 0 || ratio <= 0.15) return 3;
  if (ratio <= 0.45) return 2;
  return 1;
}

export class GameEngine {
  constructor(options = {}) {
    this.container = options.container || options.conteneur || null;
    this.mascotEl = options.mascotEl || options.mascotte || null;
    this.progressEl = options.progressEl || options.progression || null;
    this.livesEl = options.livesEl || options.vies || null;
    this.speak = typeof options.speak === 'function'
      ? options.speak
      : (typeof options.parler === 'function' ? options.parler : null);
    this.playSound = typeof options.playSound === 'function'
      ? options.playSound
      : (typeof options.jouerSon === 'function' ? options.jouerSon : null);
    this.onLevelComplete = typeof options.onLevelComplete === 'function'
      ? options.onLevelComplete
      : (typeof options.onTermine === 'function' ? options.onTermine : null);
    this.onExit = typeof options.onExit === 'function'
      ? options.onExit
      : (typeof options.onQuitter === 'function' ? options.onQuitter : null);

    this.level = null;
    this.exercises = [];
    this.currentIndex = 0;
    this.mistakes = 0;
    this.softLives = 5;
    this.cleanupExercise = null;
    this.destroyed = false;
  }

  async start(levelData) {
    const data = levelData || this.level;
    const list = data && Array.isArray(data.exercises)
      ? data.exercises
      : (data && Array.isArray(data.exercices) ? data.exercices : []);

    if (!this.container || !data || !list.length) {
      throw new Error('Niveau invalide ou vide');
    }

    this.destroyed = false;
    this.level = data;
    this.exercises = list.slice(0, 20);
    this.currentIndex = 0;
    this.mistakes = 0;
    this.softLives = Number.isInteger(data.lives) && data.lives > 0 ? data.lives : 5;

    this.updateHud();
    await this.renderCurrent();
  }

  updateHud() {
    const total = this.exercises.length || 1;
    const current = Math.min(this.currentIndex + 1, total);

    if (this.progressEl) {
      const pct = Math.round((this.currentIndex / total) * 100);
      this.progressEl.style.width = `${pct}%`;
      this.progressEl.setAttribute('aria-valuenow', String(current));
      this.progressEl.setAttribute('aria-valuemax', String(total));
    }

    if (this.livesEl) {
      this.livesEl.textContent = '❤️'.repeat(Math.max(1, this.softLives));
    }
  }

  async renderCurrent() {
    if (this.destroyed || !this.container) return;

    if (typeof this.cleanupExercise === 'function') {
      this.cleanupExercise();
      this.cleanupExercise = null;
    }

    if (this.currentIndex >= this.exercises.length) {
      this.finishLevel();
      return;
    }

    this.updateHud();

    const exercise = this.exercises[this.currentIndex];
    const type = sanitizeType(exercise && exercise.type);
    if (!type) {
      this.currentIndex += 1;
      await this.renderCurrent();
      return;
    }

    this.container.replaceChildren();

    const stage = document.createElement('div');
    stage.className = 'engine-stage';
    this.container.appendChild(stage);

    const mod = await EXERCISE_MODULES[type]();
    if (this.destroyed) return;

    const renderFn = mod.render
      || (mod.default && mod.default.render)
      || mod.mount
      || (mod.default && mod.default.mount)
      || mod.monter
      || (mod.default && mod.default.monter);

    if (typeof renderFn !== 'function') {
      this.currentIndex += 1;
      await this.renderCurrent();
      return;
    }

    if (this.mascotEl) {
      animateMascot(this.mascotEl, 'idle');
    }

    const cleanup = renderFn(stage, exercise, {
      speak: this.speak,
      parler: this.speak,
      playSound: this.playSound,
      jouerSon: this.playSound,
      level: this.level,
      niveau: this.level,
      index: this.currentIndex,
      total: this.exercises.length,
      onSuccess: () => this.handleSuccess(),
      onReussite: () => this.handleSuccess(),
      onMistake: () => this.handleMistake(),
      onErreur: () => this.handleMistake()
    });

    this.cleanupExercise = typeof cleanup === 'function' ? cleanup : null;
    pageEnter(stage);
  }

  handleSuccess() {
    if (this.destroyed) return;

    if (this.mascotEl) {
      animateMascot(this.mascotEl, 'happy');
    }
    if (typeof this.playSound === 'function') {
      this.playSound('success');
    }
    launchConfetti(document.body, 18);

    this.currentIndex += 1;
    window.setTimeout(() => {
      if (!this.destroyed) {
        this.renderCurrent();
      }
    }, 480);
  }

  handleMistake() {
    if (this.destroyed) return;
    this.mistakes += 1;
    if (this.softLives > 1) {
      this.softLives -= 1;
    }
    this.updateHud();

    if (this.mascotEl) {
      animateMascot(this.mascotEl, 'encourage');
    }
  }

  finishLevel() {
    if (this.destroyed || !this.container) return;

    if (this.progressEl) {
      this.progressEl.style.width = '100%';
    }

    const total = this.exercises.length;
    const stars = computeStars(this.mistakes, total);
    const xpEarned = stars * 25 + (this.level && (this.level.isBoss || this.level.boss) ? 50 : 0);

    if (this.mascotEl) {
      animateMascot(this.mascotEl, 'happy');
    }
    if (typeof this.playSound === 'function') {
      this.playSound('level_complete');
    }
    launchConfetti(document.body, 40);

    this.container.replaceChildren();

    const summary = document.createElement('div');
    summary.className = 'level-complete-card';

    const title = document.createElement('h2');
    title.className = 'level-complete-title';
    title.textContent = this.level && (this.level.isBoss || this.level.boss)
      ? 'Bravo ! Boss réussi !'
      : 'Niveau terminé !';

    const starsEl = document.createElement('div');
    starsEl.className = 'level-complete-stars';
    starsEl.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);

    const xpEl = document.createElement('p');
    xpEl.className = 'level-complete-xp';
    xpEl.textContent = `+${xpEarned} XP`;

    const actions = document.createElement('div');
    actions.className = 'level-complete-actions';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'btn-white touch-target';
    replayBtn.textContent = 'Rejouer';
    replayBtn.addEventListener('click', () => {
      this.start(this.level);
    });

    const continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className = 'btn-white touch-target';
    continueBtn.textContent = 'Continuer';
    continueBtn.addEventListener('click', () => {
      if (this.onExit) this.onExit({ stars, xpEarned });
    });

    actions.appendChild(replayBtn);
    actions.appendChild(continueBtn);

    summary.appendChild(title);
    summary.appendChild(starsEl);
    summary.appendChild(xpEl);
    summary.appendChild(actions);

    this.container.appendChild(summary);
    pageEnter(summary);

    if (this.onLevelComplete) {
      this.onLevelComplete({
        levelId: this.level && this.level.id ? String(this.level.id) : '',
        block: this.level && (this.level.block || this.level.bloc) ? String(this.level.block || this.level.bloc) : '',
        stars,
        etoiles: stars,
        xpEarned,
        xp: xpEarned,
        mistakes: this.mistakes,
        erreurs: this.mistakes
      });
    }
  }

  destroy() {
    this.destroyed = true;
    if (typeof this.cleanupExercise === 'function') {
      this.cleanupExercise();
      this.cleanupExercise = null;
    }
  }

  detruire() {
    this.destroy();
  }
}

export function createGameEngine(options) {
  return new GameEngine(options);
}

export function creerPartie(options = {}, maybeLevel = null, maybeCallbacks = {}) {
  if (options instanceof HTMLElement) {
    const engine = new GameEngine({ container: options, ...maybeCallbacks });
    if (maybeLevel) {
      engine.start(maybeLevel);
    }
    return engine;
  }
  const engine = new GameEngine(options);
  const initialLevel = options.niveau || options.level || maybeLevel;
  if (initialLevel) {
    engine.start(initialLevel);
  }
  return engine;
}
