// Only expose controls that have a working dialog. The portfolio itself is static.
const lab = document.querySelector('#lab');
const ziggy = document.querySelector('#ziggy');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const bench = document.querySelector('#bench');
const status = document.querySelector('#lab-status');

const tools = lab.querySelector('.tools');
const controls = lab.querySelector('.view-controls');
const buttons = [...tools.querySelectorAll('button')];
const previews = [...lab.querySelectorAll('#lab-preview article')];
let scene;

function shortcuts() {
  scene?.dispose();
  scene = null;
  bench.replaceChildren();
  lab.classList.remove('exploring');
  controls.hidden = tools.hidden = true;
  previews.forEach(item => { item.hidden = false; });
  status.textContent = 'Choose a project or talk to Ziggy.';
}

function preview(index) {
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  previews.forEach((item, i) => { item.hidden = i !== index; });
  scene.focus(index);
}

buttons.forEach((button, index) => {
  button.addEventListener('click', () => preview(index));
  button.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    const next = (index + step + buttons.length) % buttons.length;
    buttons[next].focus();
    preview(next);
  });
});

function moveCamera(action) {
  if (!scene) return;
  if (action === 'reset') preview(-1);
  else scene.move(action);
}

controls.addEventListener('click', event => moveCamera(event.target.closest('button')?.dataset.view));
lab.addEventListener('keydown', event => {
  if (!scene || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
  const action = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    '+': 'in', '=': 'in', '-': 'out', Home: 'reset'
  }[event.key];
  if (!action) return;
  event.preventDefault();
  moveCamera(action);
});

async function showBench() {
  if (motion.matches) return shortcuts();
  if (scene) return;
  try {
    const { buildBench } = await import('./lab.js');
    if (motion.matches || !lab.open || scene) return;
    controls.hidden = tools.hidden = false;
    lab.classList.add('exploring');
    previews.forEach(item => { item.hidden = true; });
    status.textContent = matchMedia('(pointer: coarse)').matches
      ? 'Drag to rotate · Pinch to zoom · Tap to inspect'
      : 'Drag to rotate · Scroll to zoom · Click to inspect';
    scene = buildBench(bench, buttons, preview, shortcuts);
    preview(-1);
  } catch {
    shortcuts();
  }
}

lab.addEventListener('close', shortcuts);

if (typeof lab.showModal === 'function') {
  for (const button of document.querySelectorAll('[data-dialog]')) {
    button.hidden = false;
    button.addEventListener('click', () => {
      if (button.dataset.dialog === 'lab') {
        lab.showModal();
        showBench();
      } else {
        ziggy.showModal();
      }
    });
  }
  motion.addEventListener('change', () => {
    if (motion.matches) shortcuts();
    else if (lab.open) showBench();
  });
}

// The same project notes ground both the instant answers and the optional model.
const profile = [
  {
    question: 'How did you build ASL Vision?',
    match: /\basl\b|vision|landmark|mediapipe|pytorch|sign language|camera|fingerspell/i,
    answer: 'Jack uses MediaPipe to track landmarks in camera frames. ASL Vision recognizes individual letters, builds up spelled text, and uses a PyTorch Conformer for a limited set of words. It can’t replace an interpreter.',
    label: 'See the ASL Vision pipeline', url: '/work/asl-vision/'
  },
  {
    question: 'How does J & S Auditing work?',
    match: /audit|receipt|textract|\bios\b|\bcsv\b|steven|j\s*(&|and)\s*s/i,
    answer: 'Jack and Steven Yoc built J & S Auditing for iOS. AWS Textract identifies fields like the merchant, tax, and total on a receipt. The app exports them as a CSV for spreadsheet use.',
    label: 'Walk through a sample receipt', url: '/work/js-auditing/'
  },
  {
    question: 'What did you automate at PrepareRI?',
    match: /prepare|slack|python|sharepoint|power bi|challenge|leaderboard|excel|bot/i,
    answer: 'At Skills for Rhode Island’s Future, Jack built a Python bot that scored PrepareRI challenges using Excel data on SharePoint and posted standings in Slack. The same data supported Power BI reporting.',
    label: 'Explore PrepareRI', url: '/work/prepareri/'
  },
  {
    match: /resume|\bcv\b|experience/i,
    answer: 'Jack builds iOS apps and computer vision prototypes. He also develops data tools at Skills for Rhode Island’s Future.',
    label: 'View Resume (PDF)', url: '/resume'
  },
  {
    match: /contact|hire|email|hiring|meet|reach/i,
    answer: 'Jack is looking for software engineering roles. Email Jack@Jgcks.com or use the scheduling link in Contact.',
    label: 'Contact Jack', url: '/#contact'
  },
  {
    match: /college|education|stud(y|ies)|degree|about jack|who is/i,
    answer: 'Jack studies computer science and artificial intelligence at Rhode Island College, with a minor in cybersecurity.',
    label: 'About Jack', url: '/#about'
  }
];
const general = {
  answer: 'I can walk you through Jack’s work in computer vision, iOS development, or data automation. Try a question above, or ask about his resume or contact details.',
  label: 'See selected work', url: '/#work'
};
const answer = document.querySelector('#answer');
const modelButton = document.querySelector('#load-model');
const modelStatus = document.querySelector('#model-status');
let model;
let busy = false;
let latest = 0;

function reply(topic, text = topic.answer) {
  const link = document.createElement('a');
  link.href = topic.url;
  link.textContent = topic.label + ' →';
  link.addEventListener('click', () => {
    ziggy.close();
    if (lab.open) lab.close();
  });
  answer.replaceChildren(text, link);
  answer.scrollIntoView({ block: 'nearest' });
}

for (const topic of profile.filter(topic => topic.question)) {
  const button = document.createElement('button');
  button.textContent = topic.question;
  button.addEventListener('click', () => {
    latest++;
    reply(topic);
  });
  document.querySelector('#questions').append(button);
}

modelButton.addEventListener('click', async () => {
  modelButton.disabled = true;
  modelStatus.textContent = 'Checking for WebGPU…';
  try {
    if (!await navigator.gpu?.requestAdapter()) throw new Error('No GPU adapter');
    const { CreateMLCEngine } = await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm');
    model = await CreateMLCEngine('Qwen2.5-0.5B-Instruct-q4f32_1-MLC', {
      initProgressCallback: ({ text }) => { modelStatus.textContent = text; }
    });
    modelButton.hidden = true;
    modelStatus.textContent = 'Local AI ready. Check generated answers against the linked work.';
  } catch {
    modelStatus.textContent = 'Local AI unavailable. You can still ask questions and use the project links.';
    modelButton.disabled = false;
  }
});

document.querySelector('#ask').addEventListener('submit', async event => {
  event.preventDefault();
  const input = event.target.elements.question;
  const question = input.value.trim();
  if (!question) return;
  input.value = '';
  const plain = question.normalize('NFD').replace(/\p{M}/gu, '');
  const topic = profile.find(item => item.match.test(plain)) || general;
  const id = ++latest;
  reply(topic);
  if (!model || busy) return;
  busy = true;
  try {
    const result = await model.chat.completions.create({
      messages: [
        { role: 'system', content: 'You are Ziggy, Jack Doyle’s portfolio guide. Answer only from these notes in at most three sentences. If unknown say so. Do not invent results, dates, links or credentials.\n' + profile.map(item => item.answer).join('\n') },
        { role: 'user', content: question }
      ],
      max_tokens: 120,
      temperature: 0.2
    });
    const response = result.choices[0].message.content.trim();
    if (id === latest && response) reply(topic, 'Local AI · ' + response);
  } catch {
    modelStatus.textContent = 'Couldn’t generate an answer. Showing portfolio notes instead.';
  } finally {
    busy = false;
  }
});
