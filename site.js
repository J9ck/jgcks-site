// Only expose controls that have a working dialog. The portfolio itself is static.
const lab = document.querySelector('#lab');
const ziggy = document.querySelector('#ziggy');
const experiments = document.querySelector('#experiments');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const bench = document.querySelector('#bench');
const status = document.querySelector('#lab-status');
const tools = lab.querySelector('.tools');
const controls = lab.querySelector('.view-controls');
const buttons = [...tools.querySelectorAll('button')];
const previews = [...lab.querySelectorAll('#lab-preview article')];
const listView = lab.querySelector('#list-view');
const blueprint = lab.querySelector('#blueprint');
const stepper = lab.querySelector('.stepper');
const inspector = lab.querySelector('.inspector');
const activate = lab.querySelector('#activate');
const actions = ['Focus lens', 'Feed paper', 'Refresh chart', 'Move cursor',
  'Pulse heart', 'Press equals', 'Pulse speaker', 'Slide drive'];
let scene, active = -1, request = 0;

function shortcuts(unavailable = false) {
  request++;
  scene?.dispose();
  scene = null;
  bench.replaceChildren();
  lab.classList.remove('exploring', 'inspecting');
  controls.hidden = tools.hidden = stepper.hidden = activate.hidden = true;
  listView.hidden = unavailable;
  listView.textContent = '3D view';
  blueprint.setAttribute('aria-pressed', 'false');
  previews.forEach(item => { item.hidden = false; });
  inspector.style.removeProperty('--accent');
  lab.scrollTop = inspector.scrollTop = 0;
  status.textContent = unavailable ? '3D is unavailable. All projects are listed below.' : 'Choose a project or talk to Ziggy.';
}

function preview(index) {
  if (!scene) return;
  if (index < 0 && inspector.contains(document.activeElement)) buttons[active]?.focus();
  active = index;
  lab.classList.toggle('inspecting', active >= 0);
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  previews.forEach((item, i) => { item.hidden = i !== index; });
  stepper.hidden = index < 0;
  activate.hidden = index < 0 || motion.matches;
  if (index >= 0) {
    const color = getComputedStyle(buttons[index]).getPropertyValue('--accent').trim();
    inspector.style.setProperty('--accent', color);
    activate.textContent = actions[index];
    const title = previews[index].querySelector('h3').textContent;
    lab.querySelector('#instrument').textContent = (index + 1) + ' / ' + buttons.length + ' · ' + title;
    inspector.scrollTop = 0;
  }
  scene.focus(index);
}

const adjacent = (index, step) => (index + step + buttons.length) % buttons.length;
buttons.forEach((button, index) => {
  button.addEventListener('click', () => preview(index === active ? -1 : index));
  button.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = adjacent(index, event.key === 'ArrowLeft' ? -1 : 1);
    buttons[next].focus();
    preview(next);
  });
});
stepper.addEventListener('click', event => {
  const step = event.target.closest('button')?.dataset.step;
  if (step) preview(adjacent(active, Number(step)));
});
activate.addEventListener('click', () => scene?.activate());
blueprint.addEventListener('click', () => {
  const enabled = blueprint.getAttribute('aria-pressed') !== 'true';
  blueprint.setAttribute('aria-pressed', enabled);
  scene?.blueprint(enabled);
});

function moveCamera(action) {
  if (!scene || !action) return;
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
  const id = ++request;
  if (scene) return;
  try {
    const { buildBench } = await import('./lab.js');
    if (!lab.open || id !== request) return;
    controls.hidden = tools.hidden = listView.hidden = false;
    listView.textContent = 'List view';
    lab.classList.add('exploring');
    lab.scrollTop = 0;
    status.textContent = matchMedia('(pointer: coarse)').matches
      ? 'Drag to rotate · Pinch to zoom · Tap to inspect'
      : 'Drag to rotate · Scroll to zoom · Click to inspect';
    scene = buildBench(bench, buttons, preview, () => shortcuts(true), motion);
    preview(-1);
  } catch {
    shortcuts(true);
  }
}

listView.addEventListener('click', () => scene ? shortcuts() : showBench());
lab.addEventListener('close', () => {
  if (lab.open) return;
  shortcuts();
  if (location.hash === '#lab') history.replaceState(history.state, '', location.pathname + location.search);
});
lab.querySelector('a[href="#home-lab"]').addEventListener('click', () => lab.close());

if (typeof lab.showModal === 'function') {
  for (const button of document.querySelectorAll('[data-dialog]')) {
    button.hidden = false;
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => {
      if (button.dataset.dialog === 'lab') {
        lab.showModal();
        if (motion.matches) shortcuts();
        else showBench();
      } else if (button.dataset.dialog === 'experiments') {
        experiments.showModal();
        import('./experiments.js').catch(() => {}); // The project notes work on their own.
      } else {
        ziggy.showModal();
      }
    });
  }
  // A direct link can open the workbench without adding a history entry
  // every time someone uses the dialog on the homepage.
  function followLabLink() {
    if (location.hash === '#lab' && !lab.open) document.querySelector('.lab-button').click();
  }
  window.addEventListener('hashchange', followLabLink);
  followLabLink();
  motion.addEventListener('change', () => {
    if (!lab.open) return;
    // Respect the current view and selection when the system setting changes.
    if (scene) preview(active);
  });
}

// Render the optional text portrait once, only after an explicit request.
const photo = document.querySelector('.portrait img');
const ascii = document.querySelector('#ascii');
const art = document.createElement('canvas');
art.setAttribute('aria-hidden', 'true');
function drawPortrait() {
  const palette = ' .:-=+*#%@';
  const sample = document.createElement('canvas');
  sample.width = 144;
  sample.height = 100;
  const source = sample.getContext('2d');
  source.drawImage(photo, 0, 0, sample.width, sample.height);
  const pixels = source.getImageData(0, 0, sample.width, sample.height).data;
  art.width = sample.width * 10;
  art.height = sample.height * 14;
  const ctx = art.getContext('2d');
  ctx.fillStyle = '#100e0e';
  ctx.fillRect(0, 0, art.width, art.height);
  ctx.font = 'bold 15px monospace';
  for (let i = 0; i < pixels.length; i += 4) {
    const value = (pixels[i] * .4 + pixels[i+1] * .5 + pixels[i+2] * .1) / 255;
    ctx.fillStyle = value > .52 ? '#ffdeac' : value > .14 ? '#ff9359' : '#bc6639';
    ctx.fillText(palette[Math.min(9, Math.floor(Math.sqrt(value) * 11))], (i/4 % sample.width)*10, Math.floor(i/4/sample.width)*14 + 13);
  }
}
if (art.getContext('2d')) {
  const ready = () => { ascii.hidden = !photo.naturalWidth; };
  if (photo.complete) ready();
  else photo.addEventListener('load', ready, {once: true});
  ascii.addEventListener('click', () => {
    if (!art.isConnected) {
      drawPortrait();
      photo.closest('.photo').append(art);
      art.hidden = true;
    }
    art.hidden = !art.hidden;
    ascii.setAttribute('aria-pressed', String(!art.hidden));
  });
}

const copy = document.querySelector('#contact .copy');
if (navigator.clipboard?.writeText) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const feedback = document.querySelector('#copy-status');
    try {
      await navigator.clipboard.writeText('jack@jgcks.com');
      feedback.textContent = 'Email address copied.';
    } catch {
      feedback.textContent = 'Couldn’t copy automatically. Select the email address to copy it.';
    }
  });
}

// The same project notes ground both the instant answers and the optional model.
const profile = [
  {
    verifiedOnly: true,
    match: /github (achievements?|badges?)|pull shark|quickdraw|yolo/i,
    answer: 'Jack’s GitHub achievements include Pull Shark, Quickdraw and YOLO.',
    label: 'View GitHub achievements', url: 'https://github.com/J9ck?tab=achievements'
  },
  {
    verifiedOnly: true,
    match: /^(?!.*(?:skills\s*ri|skills for rhode island|prepare\s*ri|fellow|leaderboard|challenge|incentive|workforce|track|scoring|slack)).*(?:award|honou?r|scholarship|kentucky|colonel|dean.?s list|achievement)/i,
    answer: 'Jack received the Anchor Award at Rhode Island College in 2022 and a scholarship in 2023. He made the Dean’s List in fall 2025 and was commissioned a Kentucky Colonel in June 2026.',
    label: 'See awards and honors', url: '/#honors'
  },
  {
    question: 'How did you build ASL Vision?',
    match: /\basl\b|vision\b|landmark|mediapipe|pytorch|sign language|camera|fingerspell/i,
    answer: 'Jack uses MediaPipe to track landmarks in camera frames. ASL Vision recognizes individual letters, builds up spelled text, and uses a PyTorch Conformer for a vocabulary of 250 signs. It can’t replace an interpreter.',
    label: 'See the ASL Vision pipeline', url: '/work/asl-vision/'
  },
  {
    question: 'How does J & S Auditing work?',
    match: /audit|receipt|textract|visionkit|\bcsv\b|steven|j\s*(&|and)\s*s/i,
    answer: 'Jack and Steven Yoc built J & S Auditing for iOS. AWS Textract identifies fields like the merchant, tax, and total on a receipt. The app exports them as a CSV for spreadsheet use.',
    label: 'Walk through a sample receipt', url: '/work/js-auditing/'
  },
  {
    question: 'What did Jack do as a PrepareRI Fellow?',
    match: /fellow|americorps|slack|leaderboard|scoring|shopify|ecommerce|scholarship|incentive|\bexcel\b/i,
    answer: 'As a PrepareRI AmeriCorps fellow, Jack built Python Slack bots and scoring workflows to track over $27,500 in scholarships and incentives. He supported events and internship placements for more than 200 high school juniors, helped businesses with Shopify and other commerce tools, and served as a technical advisor to the Rhode Island AI Task Force.',
    label: 'Read about his fellowship', url: '/work/prepareri/#fellowship'
  },
  {
    question: 'What does Jack build at SkillsRI?',
    match: /skills\s*ri|skills for rhode island|prepare\s*ri|small business hub|core adult|employer intake|dataverse|salesforce|jotform|formassembly|power apps|power automate|power bi|sharepoint|springpod|challenge|ai task force|workforce/i,
    answer: 'Jack builds the PrepareRI application platform in Dataverse and Power Apps, automates applicant and employer intake, designs shared data for the Small Business Hub and CORE Adult Workforce, and builds leadership reports. He also supports Springpod, trains staff and contributes to Rhode Island’s AI Task Force.',
    label: 'Read about SkillsRI', url: '/work/prepareri/'
  },
  {
    match: /skills?\b(?!\s*(?:ri\b|for rhode island))|tech(nical)? stack|programming languages|technologies|\bpython\b/i,
    answer: 'Jack uses Swift and SwiftUI for iPhone apps, Python and PyTorch for computer vision, and SQL and Power BI for reporting. At work he builds application workflows with Microsoft Dataverse and Power Automate.',
    label: 'View Resume (PDF)', url: '/resume'
  },
  {
    match: /romindr|anniversar|birthday/i,
    answer: 'Romindr is Jack’s SwiftUI app for remembering birthdays and anniversaries. It stores the dates on your phone.',
    label: 'Get Romindr', url: '/romindr'
  },
  {
    match: /cashin|budget|spending/i,
    answer: 'Cashin’ tracks what you’ve earned and spent today. Jack made the screen change color depending on your balance.',
    label: 'Get Cashin’', url: '/cashin'
  },
  {
    match: /wxin|radio|streaming|90[.]7/i,
    answer: 'Jack built the site for 90.7 WXIN and connected the live audio stream. He also trains new members in the studio.',
    label: 'Listen to WXIN', url: 'https://ricradio.org'
  },
  {
    match: /home ?lab|scraps|openclaw|server|virtual machine/i,
    answer: 'Jack runs a 30 TB home lab for backups and virtual machines. He also runs Scraps, an OpenClaw agent that can switch between language models, on a Mac.',
    label: 'See the setup', url: '/#home-lab'
  },
  {
    match: /roommate|\bllm\b/i,
    answer: 'After his roommate transferred, Jack tried training a language model to imitate how he talked.',
    label: 'See more work', url: '/#more'
  },
  {
    match: /nfc|rfid|implant|embedded/i,
    answer: 'Jack experiments with NFC and RFID implants, including triggering shortcuts on an iPhone.',
    label: 'See his notes', url: 'https://github.com/J9ck/human-embedded-technology'
  },
  {
    match: /teach|mentor|bus[- ]?100/i,
    answer: 'As a teaching assistant at Rhode Island College, Jack helps students in an introductory business course work on projects for companies like Citizens Bank.',
    label: 'More about teaching', url: '/#about'
  },
  {
    match: /publication|profile|motif|snapshot|article|\bpress\b|interview/i,
    answer: 'You can read the BU Snapshot Profile from 2025 and “The Kids Are Alright” in Motif Magazine from 2023.',
    label: 'Read the features', url: '/#publications'
  },
  {
    match: /java\b|cache|license|github|source code/i,
    answer: 'Jack’s GitHub includes a Java desktop app that tracks software license costs and a cache simulator he built with Karina and Mohammed.',
    label: 'View Jack’s GitHub', url: 'https://github.com/J9ck'
  },
  {
    match: /student government|treasurer|deputy speaker|parliament|leadership/i,
    answer: 'Jack served as deputy speaker in Student Community Government, organized town halls and reviewed student surveys. He’s also the treasurer at Anchor TV.',
    label: 'More about his leadership', url: '/#experience'
  },
  {
    match: /saa[- ]?c03|aws exam|certifi/i,
    answer: 'Jack prepared for the AWS Solutions Architect Associate exam in 2026. His resume doesn’t list an AWS certification.',
    label: 'AWS exam prep', url: '/#aws'
  },
  {
    match: /contract|freelance|web design|anchor/i,
    answer: 'Jack built and maintained websites for a radio station, a TV station, a newspaper and the student government at Rhode Island College. He also connected the live stream for 90.7 WXIN.',
    label: 'About his web work', url: '/#about'
  },
  {
    question: 'Which iPhone apps has Jack shipped?',
    match: /\bios\b|iphone|apps|swift/i,
    answer: 'Jack shipped three iPhone apps. He built J & S Auditing with Steven Yoc, Romindr for important dates, and Cashin’ for daily spending.',
    label: 'Browse his apps', url: 'https://apps.apple.com/us/developer/jack-doyle/id1872220985'
  },
  {
    match: /resume|\bcv\b|experience/i,
    answer: 'Jack builds iOS apps and computer vision prototypes. At SkillsRI he builds workforce application systems, employer intake, and automated reporting.',
    label: 'View Resume (PDF)', url: '/resume'
  },
  {
    question: 'What roles is Jack looking for?',
    match: /contact|hire|email|hiring|meet|reach|roles?\b|job\b|available for work/i,
    answer: 'Jack is looking for software engineering roles in iOS, computer vision or data systems. Email jack@jgcks.com or use the scheduling link in Contact.',
    label: 'Contact Jack', url: '/#contact'
  },
  {
    match: /about jack|who is|what (has|does) jack (build|do)|what has jack built/i,
    answer: 'Jack Doyle is a software engineer based in Providence, Rhode Island. He builds iPhone apps and computer vision tools and works as a Data & Systems Developer at Skills for Rhode Island’s Future.',
    label: 'About Jack', url: '/#about'
  },
  {
    match: /college|education|stud(y|ies)|degree|graduat/i,
    answer: 'Jack is double majoring in computer science and AI at Rhode Island College, with a minor in cybersecurity. He expects to graduate in May 2027.',
    label: 'About Jack', url: '/#about'
  }
];
const general = {
  answer: 'Ask me about Jack’s projects, technical skills, work experience or how to get in touch.',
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
  answer.replaceChildren(text.replace(/jack@jgcks[.]com/gi, 'jack@jgcks.com'), link);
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
  if (topic.verifiedOnly || !model || busy) return;
  busy = true;
  try {
    const result = await model.chat.completions.create({
      messages: [
        { role: 'system', content: 'You are Ziggy, Jack Doyle’s portfolio guide. Answer only from these notes in at most three sentences. If unknown say so. Use plain language. Do not invent results, dates, links or credentials. Exam preparation is not certification. Do not claim Jack wrote the press features.\n' + profile.map(item => item.answer).join('\n') },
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
