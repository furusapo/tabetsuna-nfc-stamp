'use strict';

const card = document.querySelector('#stamp-card');
const controls = card.querySelector('.controls');
const replay = document.querySelector('#replay');
const mute = document.querySelector('#mute');
const soundState = document.querySelector('#sound-state');
const hint = document.querySelector('#sound-hint');
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const tapHint = '画面をタップすると音が鳴るよ';
let audioContext;
let currentChime;
let soundRequest = 0;
let muted = false;
let waitingForTap = false;

function showHint(message) {
  waitingForTap = message === tapHint;
  hint.textContent = message;
}

function stopChime() {
  if (!currentChime) return;
  const now = audioContext.currentTime;
  currentChime.gain.setTargetAtTime(0, now, 0.009);
  currentChime = undefined;
}

function chime(context) {
  stopChime();
  const start = context.currentTime + 0.012;
  const output = context.createGain();
  output.gain.value = 0.8;
  output.connect(context.destination);
  currentChime = output;

  const notes = [
    { hz: 659.25, delay: 0, duration: 0.21, volume: 0.048 },
    { hz: 880.00, delay: 0.115, duration: 0.25, volume: 0.053 },
    { hz: 1174.66, delay: 0.25, duration: 0.39, volume: 0.056 }
  ];
  for (const [index, note] of notes.entries()) {
    const at = start + note.delay;
    const end = at + note.duration;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = index === 1 ? 'triangle' : 'sine';
    oscillator.frequency.value = note.hz;
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(note.volume, at + 0.021);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(envelope);
    envelope.connect(output);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
      if (index === notes.length - 1) {
        output.disconnect();
        if (currentChime === output) currentChime = undefined;
      }
    };
    oscillator.start(at);
    oscillator.stop(end);
  }
}

async function playSound(userTapped = false) {
  if (muted || !AudioContextClass) return;
  const request = ++soundRequest;
  try {
    audioContext ??= new AudioContextClass();
    if (audioContext.state !== 'running') {
      showHint(tapHint);
      if (!userTapped) return;
      await audioContext.resume();
    }
    if (request !== soundRequest || muted) return;
    if (audioContext.state === 'running') {
      showHint('');
      chime(audioContext);
    }
  } catch {
    if (request === soundRequest && !muted) showHint('音が鳴らなくてもスタンプは楽しめるよ');
  }
}

function animateStamp() {
  card.classList.remove('is-stamping');
  // Read layout to restart the CSS animations, including on quick consecutive taps.
  void card.offsetWidth;
  card.classList.add('is-stamping');
}

function notifyStamp(source) {
  card.dispatchEvent(new CustomEvent('stamp:pressed', {
    bubbles: true,
    detail: { source }
  }));
}

function pressStamp(source) {
  animateStamp();
  void playSound(source === 'replay');
  notifyStamp(source);
}

replay.addEventListener('click', () => pressStamp('replay'));

mute.addEventListener('click', () => {
  muted = !muted;
  mute.setAttribute('aria-pressed', String(muted));
  soundState.textContent = muted ? '音なし' : '音あり';
  if (muted) {
    ++soundRequest;
    stopChime();
    showHint('');
  } else {
    void playSound(true);
  }
});

document.addEventListener('click', event => {
  if (!waitingForTap) return;
  const button = event.target.closest('button');
  if (!button || button === card.querySelector('#character')) void playSound(true);
});

window.addEventListener('pageshow', event => {
  if (event.persisted && card.dataset.stampMode !== 'manual') pressStamp('page');
});

if (!AudioContextClass) {
  mute.disabled = true;
  soundState.textContent = '音なし';
}

controls.hidden = false;
if (card.dataset.stampMode) {
  card.addEventListener('tabetsuna:stamp-completed', () => {
    animateStamp();
    void playSound();
  });
}
if (card.dataset.stampMode !== 'manual') pressStamp('page');
