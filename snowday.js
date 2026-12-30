// Snow Day: snow piles up while the app is left alone, and the mouse wipes it away
const FULL_AFTER = 60000;

export function startSnowDay(isOn, isBusy) {
  const canvas = Object.assign(document.createElement('canvas'), { id: 'drift', ariaHidden: 'true' });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  document.body.append(canvas);
  let last = Date.now(), filled = false, dirty = false;

  const clear = () => { ctx.clearRect(0, 0, canvas.width, canvas.height); filled = dirty = false; };
  const fit = () => { canvas.width = innerWidth; canvas.height = innerHeight; filled = dirty = false; };
  const blob = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  };
  // Share of sample points inside a box that have snow on them
  function coverage(box) {
    if (!dirty) return 0;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let hit = 0;
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 10; j++) {
        const x = Math.floor(box.left + box.width * (i + .5) / 10);
        const y = Math.floor(box.top + box.height * (j + .5) / 10);
        if (data[(y * canvas.width + x) * 4 + 3] > 80) hit++;
      }
    }
    return hit / 100;
  }
  function disperse() {
    canvas.classList.add('melting');
    setTimeout(() => { clear(); canvas.classList.remove('melting'); }, 500);
    last = Date.now();
  }

  setInterval(() => {
    // Off, spinning, or a window is open: no new snow
    if (!isOn()) { if (dirty) clear(); last = Date.now(); return; }
    if (isBusy()) { last = Date.now(); return; }
    const level = Math.min(1, (Date.now() - last) / FULL_AFTER);
    if (level < .03 || filled) return;
    dirty = true;
    ctx.fillStyle = '#f4f9ff';
    if (level === 1) {
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      filled = true;
      return;
    }
    const count = Math.ceil(8 * canvas.width * canvas.height / 252000);
    for (let i = 0; i < count; i++) {
      blob(Math.random() * canvas.width, canvas.height - Math.random() ** 1.5 * level * canvas.height, 6 + Math.random() * 14);
    }
  }, 200);

  addEventListener('pointermove', e => {
    last = Date.now();
    if (!dirty) return;
    filled = false;
    ctx.globalCompositeOperation = 'destination-out';
    blob(e.clientX, e.clientY, 45);
    ctx.globalCompositeOperation = 'source-over';
  });
  addEventListener('keydown', e => {
    last = Date.now();
    if (e.key === 'Escape' && dirty) disperse(); // keyboard way out
  });
  // Runs before the wheel's own click handler
  addEventListener('click', e => {
    last = Date.now();
    if (!dirty || !e.target.closest('#wheelButton, #spin')) return;
    const hidden = coverage(document.getElementById('wheelButton').getBoundingClientRect()) > .4;
    const deep = coverage({ left: 0, top: 0, width: canvas.width, height: canvas.height }) > .15;
    if (!hidden && !deep) return clear();
    e.stopImmediatePropagation();
    if (!hidden) disperse();
  }, true);
  addEventListener('resize', fit);
  fit();
}
