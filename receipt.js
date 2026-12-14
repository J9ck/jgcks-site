const steps = document.querySelector('#steps');
const buttons = [...steps.children];
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const progress = document.querySelector('#progress');
let current = 0;

function show(index) {
  current = index;
  buttons.forEach((button, i) => {
    const stage = document.getElementById(button.getAttribute('aria-controls'));
    stage.hidden = i !== current;
    button.setAttribute('aria-current', i === current ? 'step' : 'false');
  });
  previous.disabled = index === 0;
  next.textContent = index === buttons.length - 1 ? 'Restart' : 'Next →';
  progress.textContent = 'Step ' + (index + 1) + ' of ' + buttons.length;
}

buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
next.addEventListener('click', () => show((current + 1) % buttons.length));
previous.addEventListener('click', () => {
  show(current - 1);
  if (previous.disabled) next.focus();
});

const download = document.querySelector('#download');
const csv = document.querySelector('#csv code').textContent;
download.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv + '\n');
download.hidden = false;
show(0);
steps.hidden = false;
document.querySelector('.controls').hidden = false;

// Make the whole poster a play target, then hand playback to the native controls.
const video = document.querySelector('#receipt-video');
const play = document.querySelector('#play-demo');
video.controls = false;
play.hidden = false;
play.addEventListener('click', () => {
  play.hidden = true;
  video.controls = true;
  video.focus({preventScroll: true});
  video.play().catch(() => {
    const fallback = document.querySelector('#demo-fallback');
    fallback.hidden = false;
    if (document.activeElement === video) fallback.focus();
  });
});
