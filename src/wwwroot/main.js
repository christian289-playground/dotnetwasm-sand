import { boot, surface, ready, fail } from './lab.js';

const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
const brush = $('#brush');
const radius = $('#radius');
const palette = [...document.querySelectorAll('[data-tool]')];
let tool = 1;
let x = canvas.width / 2, y = canvas.height / 2;
let pointer = null;
let erase = false;
let paused = false;
let dirty = true;
let elapsed = 0;

function choose(value) {
  tool = value;
  for (const button of palette) button.setAttribute('aria-pressed', String(Number(button.dataset.tool) === tool));
}

function preview() {
  brush.style.left = `${100 * (x + 0.5) / canvas.width}%`;
  brush.style.top = `${100 * (y + 0.5) / canvas.height}%`;
  brush.style.width = `${100 * (2 * radius.valueAsNumber + 1) / canvas.width}%`;
  brush.style.aspectRatio = '1';
  brush.hidden = false;
}

function syncRadius() {
  $('#size').value = radius.value;
  if (!brush.hidden) preview();
}

radius.oninput = syncRadius;
window.addEventListener('pageshow', () => requestAnimationFrame(syncRadius));

function start(api, draw) {
  function paint(fromX = x, fromY = y) {
    api.Stroke(fromX, fromY, x, y, radius.valueAsNumber, erase ? 0 : tool);
    dirty = true;
  }
  function point(event) {
    const box = canvas.getBoundingClientRect();
    const oldX = x, oldY = y;
    x = Math.max(0, Math.min(canvas.width - 1, Math.floor((event.clientX - box.left) * canvas.width / box.width)));
    y = Math.max(0, Math.min(canvas.height - 1, Math.floor((event.clientY - box.top) * canvas.height / box.height)));
    preview();
    if (pointer === event.pointerId) paint(oldX, oldY);
  }
  canvas.onpointerdown = event => {
    if (pointer !== null || ![0, 2].includes(event.button)) return;
    point(event);
    pointer = event.pointerId;
    erase = event.button === 2;
    canvas.setPointerCapture(pointer);
    paint();
  };
  canvas.onpointermove = event => {
    if (pointer === null || pointer === event.pointerId) point(event);
  };
  canvas.onlostpointercapture = event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    erase = false;
    if (event.pointerType !== 'mouse') brush.hidden = true;
  };
  canvas.onpointerleave = canvas.onblur = () => { brush.hidden = true; };
  canvas.oncontextmenu = event => event.preventDefault();
  canvas.onkeydown = event => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (direction) {
      x = Math.max(0, Math.min(canvas.width - 1, x + direction[0]));
      y = Math.max(0, Math.min(canvas.height - 1, y + direction[1]));
    } else if (event.key === 'Enter') paint();
    else return;
    event.preventDefault();
    preview();
  };
  for (const button of palette) button.onclick = event => {
    choose(Number(button.dataset.tool));
    if (event.detail > 0) canvas.focus({ preventScroll: true });
  };
  choose(tool);
  syncRadius();
  $('#pause').onclick = () => {
    paused = !paused;
    $('#pause span').textContent = paused ? '계속' : '일시정지';
    $('#pause path').setAttribute('d', paused ? 'M4 2l10 6-10 6z' : 'M3 2h3.5v12H3zm6.5 0H13v12H9.5z');
    $('#step').disabled = !paused;
    $('#fps').value = paused ? '정지' : '— FPS';
    $('#status').textContent = paused ? '일시정지' : '실행 중';
  };
  window.onkeydown = event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.target.matches('select, input')) return;
    if (/^[0-7]$/.test(event.key)) choose(Number(event.key));
    if (event.code === 'Space' && !event.target.matches('button, a')) {
      event.preventDefault();
      if (!event.repeat) $('#pause').click();
    }
  };
  $('#step').onclick = () => draw(api.Frame(1));
  function reset(landscape) {
    api.Reset(landscape);
    draw(api.Frame(0));
  }
  $('#clear').onclick = () => reset(false);
  $('#reset').onclick = () => reset(true);
  reset(true);
  let last = performance.now(), measured = last, frames = 0;
  const speed = $('#speed');
  function frame(now) {
    if (!paused) elapsed += Math.min(100, now - last) * 0.06 * Number(speed.value);
    last = now;
    const steps = Math.min(4, Math.floor(elapsed));
    elapsed %= 1;
    if (steps && pointer !== null) paint();
    if (dirty || steps) {
      draw(api.Frame(steps));
      dirty = false;
      frames++;
    }
    if (now - measured >= 700) {
      if (!paused) $('#fps').value = `${Math.round(frames * 1000 / (now - measured))} FPS`;
      measured = now;
      frames = 0;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

try {
  const { exports, runtime } = await boot(import.meta.resolve('./_framework/dotnet.js'));
  $('#runtime').textContent = `.NET ${runtime.runtimeBuildInfo.productVersion}`;
  start(exports.SandLab, surface(canvas, runtime));
  ready('실행 중');
} catch (error) {
  fail(error);
}
