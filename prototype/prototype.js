'use strict';

(() => {
  const card = document.querySelector('#stamp-card');
  if (new URLSearchParams(location.search).get('nfc') === '1') {
    card.dataset.stampMode = 'nfc';
  }
  const character = document.querySelector('#character');
  const canvas = character.querySelector('canvas');
  const message = document.querySelector('#reaction');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const idleMessage = message.textContent;
  const messages = {
    tap: 'わっ！',
    joy: 'やったー！',
    stamp: 'ごちそうさま！',
    satisfied: 'おいしかったね！'
  };

  let player;
  let model;
  let queuedReaction;
  let idleTimer;
  let messageTimer;

  function fire(name) {
    model?.trigger(name)?.trigger();
  }

  function scheduleIdle() {
    clearTimeout(idleTimer);
    if (!model || reducedMotion.matches || document.hidden) return;
    idleTimer = setTimeout(() => {
      fire(Math.random() < 0.5 ? 'tilt' : 'wave');
      scheduleIdle();
    }, 6500 + Math.random() * 4500);
  }

  function react(name) {
    clearTimeout(messageTimer);
    message.textContent = messages[name];
    card.classList.toggle('is-complete', name === 'stamp');
    if (model && !reducedMotion.matches) fire(name);
    else if (!model) queuedReaction = name;
    messageTimer = setTimeout(() => {
      queuedReaction = undefined;
      message.textContent = idleMessage;
      card.classList.remove('is-complete');
    }, name === 'stamp' ? 3200 : 2000);
    scheduleIdle();
  }

  character.addEventListener('click', () => react('tap'));
  document.querySelectorAll('[data-reaction]').forEach(button => {
    button.addEventListener('click', () => react(button.dataset.reaction));
  });
  card.addEventListener('stamp:pressed', () => react('stamp'));
  card.addEventListener('tabetsuna:stamp-completed', () => react('stamp'));

  if (!window.rive) return;
  window.rive.RuntimeLoader.setWasmUrl('./runtime/rive.wasm');
  window.rive.RuntimeLoader.setWasmFallbackUrl('./runtime/rive_fallback.wasm');
  player = new window.rive.Rive({
    src: './tofu.riv',
    canvas,
    artboard: 'Tofu',
    stateMachines: 'Tofu reactions',
    autoBind: true,
    autoplay: true,
    shouldDisableRiveListeners: true,
    onLoad: () => {
      model = player.viewModelInstance;
      player.resizeDrawingSurfaceToCanvas(Math.min(devicePixelRatio || 1, 2));
      character.classList.add('is-ready');
      if (reducedMotion.matches) {
        player.pause();
      } else if (queuedReaction) {
        fire(queuedReaction);
      }
      queuedReaction = undefined;
      scheduleIdle();
    }
  });

  new ResizeObserver(() => {
    if (!model) return;
    player.resizeDrawingSurfaceToCanvas(Math.min(devicePixelRatio || 1, 2));
  }).observe(character);

  reducedMotion.addEventListener('change', () => {
    if (!model) return;
    if (reducedMotion.matches) {
      player.pause();
    } else {
      fire('rest');
      player.play();
    }
    scheduleIdle();
  });

  document.addEventListener('visibilitychange', scheduleIdle);
})();
