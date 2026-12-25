// [background, panel, border, text, muted text, accent, text on accent]
const ui = (bg, panel, line, text, dim, gold, ink) => ({ bg, panel, line, text, dim, gold, ink });
const purple = ui('#171430', '#221e45', '#3d376e', '#f1efff', '#aaa4d6', '#ffc53d', '#201700');
const make = (colors, wheel, mystery, mark, label = '#171430') => ({ colors, wheel, mystery, mark, label });

export const THEMES = {
  purple: make(purple, ['#ffc53d', '#ff6b8b', '#4ad0c4', '#8f7bff'], '#8f7bff', '#ffc53d'),
  steam: make(ui('#1b2838', '#2a475e', '#3d6c8e', '#e5eef5', '#a7bccd', '#66c0f4', '#0b1620'),
    ['#66c0f4', '#c7d5e0', '#4f94bc', '#a4d007'], '#2a475e', '#66c0f4', '#0b1620'),
  winter: make(ui('#0d1b33', '#172a4a', '#34527f', '#f4f9ff', '#b3c6e0', '#9fdcff', '#06223a'),
    ['#ffffff', '#9fdcff', '#c9d8f5', '#ff8f9c'], '#9fdcff', '#ffffff', '#06223a')
};

// Blue/yellow pairs for red-green types, red/teal for blue-yellow
const redGreen = make(ui('#101820', '#1b2733', '#56708a', '#ffffff', '#c3ced8', '#f0e442', '#111111'),
  ['#f0e442', '#56b4e9', '#e69f00', '#ffffff'], '#56b4e9', '#111111', '#111111');
export const VISION = {
  deuteranopia: redGreen,
  protanopia: redGreen,
  tritanopia: make(ui('#1c1416', '#2c2023', '#80585f', '#ffffff', '#d8c6c9', '#ff8a7a', '#111111'),
    ['#ff8a7a', '#6fd6d0', '#ffffff', '#e8a0bf'], '#6fd6d0', '#111111', '#111111'),
  contrast: make(ui('#000000', '#000000', '#ffffff', '#ffffff', '#ffffff', '#ffd800', '#000000'),
    ['#ffffff', '#ffd800', '#ffffff', '#ffd800'], '#ffd800', '#000000', '#000000')
};

export function applyTheme(name, vision) {
  const theme = VISION[vision] ?? THEMES[name] ?? THEMES.purple;
  for (const [key, value] of Object.entries(theme.colors)) document.documentElement.style.setProperty(`--${key}`, value);
  document.querySelector('#snow')?.remove();
  if (name === 'winter' && !VISION[vision]) {
    const snow = Object.assign(document.createElement('div'), { id: 'snow', ariaHidden: 'true' });
    for (let i = 0; i < 40; i++) {
      const flake = document.createElement('i');
      const size = 2 + Math.random() * 4;
      flake.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${6 + Math.random() * 8}s;animation-delay:-${Math.random() * 14}s`;
      snow.append(flake);
    }
    document.body.append(snow);
  }
  return theme;
}
