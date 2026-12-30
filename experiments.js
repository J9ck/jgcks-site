// A two-entry, fully associative cache. Most recently read goes on the left.
const cache = document.querySelector('#cache-demo');
const slots = cache.querySelectorAll('.slots span');
const result = cache.querySelector('output');
const hint = result.textContent;
let entries = [], hits = 0, reads = 0;
cache.addEventListener('click', event => {
  const address = event.target.dataset.address;
  if (address === undefined) return;
  if (address) {
    const hit = entries.includes(address);
    const evicted = !hit && entries.length === 2 ? entries.pop() : null;
    if (hit) hits++;
    reads++;
    entries = [address, ...entries.filter(item => item !== address)];
    result.textContent = address + (hit ? ' hit.' : ' miss.') + (evicted ? ' Evicted ' + evicted + '.' : '') +
      ' Cache holds ' + entries.join(' and ') + '. ' + hits + ' hits in ' + reads + ' reads.';
  } else {
    entries = [];
    reads = hits = 0;
    result.textContent = hint;
  }
  slots.forEach((slot, index) => { slot.textContent = entries[index] || '—'; });
});
cache.hidden = false;

// Small ASCII example. Display each one-byte token by its expansion, so
// the dictionary can be read directly from the groups on screen.
const pairs = document.querySelector('#pairs-demo');
const sample = 'BANANA BANDANA BANANA';
const merge = document.querySelector('#merge-pair');
let tokens;
function render(message) {
  pairs.querySelector('.tokens').replaceChildren(...tokens.map(token => {
    const chip = document.createElement('span');
    chip.textContent = token.replaceAll(' ', '␣');
    if (token.length > 1) chip.className = 'merged';
    return chip;
  }));
  const counts = new Map();
  for (let i = 0; i < tokens.length - 1; i++) {
    const key = tokens[i] + '/' + tokens[i+1];
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const best = [...counts].sort((a,b) => b[1] - a[1])[0];
  merge.disabled = !best || best[1] < 2;
  pairs.querySelector('output').textContent = tokens.length + ' of ' + sample.length + ' bytes. ' +
    message + (merge.disabled ? ' No repeated pairs left.' : '');
  merge.onclick = () => {
    const [left, right] = best[0].split('/');
    const next = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] === left && tokens[i+1] === right) {
        next.push(left + right);
        i++;
      } else next.push(tokens[i]);
    }
    tokens = next;
    render('Combined “' + left + '” and “' + right + '”.');
    if (merge.disabled) pairs.querySelector('#reset-pairs').focus({preventScroll: true});
  };
}
function reset() {
  tokens = [...sample];
  render('Each box is one token. ␣ marks a space.');
}
pairs.querySelector('#reset-pairs').addEventListener('click', reset);
reset();
pairs.hidden = false;
