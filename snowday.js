// Snow Day: snow piles up while the app is left alone, and the mouse wipes it away
const FULL_AFTER = 60000;

export function startSnowDay(isOn, isBusy) {
  const canvas = Object.assign(document.createElement('canvas'), { id: 'drift', ariaHidden: 'true' });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  document.body.append(canvas);
  // The screen is a grid of small cells, so snow only ever lands where there is none
  const CELL = 6, WIPE = 45;
  let cells, cols, rows, count = 0, start = 0, last = Date.now(), dirty = false;

  const rest = () => { last = Date.now(); start = count; }; // pile on from what is there now
  const clear = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    cells.fill(0);
    count = start = 0;
    dirty = false;
  };
  const fit = () => {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    cols = Math.ceil(canvas.width / CELL);
    rows = Math.ceil(canvas.height / CELL);
    cells = new Uint8Array(cols * rows);
    count = start = 0;
    dirty = false;
  };
  const blob = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  };
  function land(i) {
    cells[i] = 1;
    count++;
    dirty = true;
    const x = (i % cols + Math.random()) * CELL, y = (Math.floor(i / cols) + Math.random()) * CELL;
    ctx.fillStyle = Math.random() < .12 ? '#d3e3f5' : '#f6faff';
    blob(x, y, CELL * (.8 + Math.random() * .5));
  }
  // Random spots, favouring low ones and those resting on snow already there
  function settle(need) {
    for (let tries = need * 40; need > 0 && tries > 0; tries--) {
      const i = Math.floor(Math.random() * cells.length);
      if (cells[i]) continue;
      const row = Math.floor(i / cols);
      const supported = row === rows - 1 || cells[i + cols];
      if (Math.random() < .02 + (row / rows) ** 4 * .4 + (supported ? .3 : 0)) {
        land(i);
        need--;
      }
    }
  }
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
    setTimeout(() => { clear(); canvas.classList.remove('melting'); rest(); }, 500);
    last = Date.now();
  }

  setInterval(() => {
    // Off, spinning, or a window is open: no new snow
    if (!isOn()) { if (dirty) clear(); rest(); return; }
    if (isBusy()) { rest(); return; }
    const level = Math.min(1, (Date.now() - last) / FULL_AFTER);
    const need = Math.floor(start + (cells.length - start) * level) - count;
    if (need <= 0) return;
    if (level < 1) return settle(need);
    cells.forEach((taken, i) => { if (!taken) land(i); }); // bury whatever is left
  }, 200);

  addEventListener('pointermove', e => {
    if (dirty) {
      ctx.globalCompositeOperation = 'destination-out';
      blob(e.clientX, e.clientY, WIPE);
      ctx.globalCompositeOperation = 'source-over';
      cells.forEach((taken, i) => {
        if (!taken) return;
        const dx = (i % cols + .5) * CELL - e.clientX, dy = (Math.floor(i / cols) + .5) * CELL - e.clientY;
        if (dx * dx + dy * dy < WIPE * WIPE) { cells[i] = 0; count--; }
      });
    }
    rest();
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
