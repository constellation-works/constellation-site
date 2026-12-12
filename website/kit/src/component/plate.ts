// A small engraved figure in a shared 600 × 500 drawing space.
const turn = 2 * Math.PI;
type Point = [number, number];

export function drawPlate(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const pen = context;

  function curve(count: number, point: (t: number) => Point, opacity: number, width = 1, fill = false) {
    pen.beginPath();
    for (let i = 0; i <= count; i++) pen.lineTo(...point(i / count));
    if (fill) {
      pen.globalAlpha = 1;
      pen.fill();
    }
    pen.globalAlpha = opacity;
    pen.lineWidth = width;
    pen.stroke();
  }

  function orbit(radius: number, tilt: number, angle: number, opacity: number) {
    pen.save();
    pen.rotate(angle);
    curve(320, t => [radius * Math.cos(t * turn), radius * tilt * Math.sin(t * turn)], opacity);
    pen.restore();
  }

  function star(x: number, y: number, radius: number) {
    pen.save();
    pen.translate(x, y);
    pen.globalAlpha = 1;
    pen.fillStyle = pen.strokeStyle;
    for (let i = 0; i < 4; i++) {
      pen.beginPath();
      pen.rotate(Math.PI / 2);
      pen.moveTo(0, -radius);
      pen.quadraticCurveTo(0, 0, radius, 0);
      pen.lineTo(0, 0);
      pen.fill();
    }
    pen.restore();
  }

  // Parallel planes share a hexagonal aperture.
  function rules() {
    const hexagon = (radius: number, height: number, alpha: number, solid = false) =>
      curve(6, t => [radius * Math.sin(turn * t + 0.24),
        height - 0.54 * radius * Math.cos(turn * t + 0.24)], alpha, 1.15, solid);
    for (let deck = 1; deck >= -1; deck--) {
      const height = deck * 88;
      for (let layer = 10; layer >= 0; layer--) {
        hexagon(178, height + layer * 2.8 - 14, layer === 10 ? 1 : 0.56, true);
      }
      for (let i = 0; i < 31; i++) {
        hexagon(178 - 4.3 * i, height - 14, 0.93 - 0.57 * Math.sin(Math.PI * i / 30));
      }
    }
    hexagon(30, -102, 1);
    star(0, -102, 11);
  }

  // A strip of ruled paper bends across two crests.
  function pages() {
    pen.rotate(-0.35);
    for (let i = 0; i <= 104; i++) {
      const depth = i / 104;
      curve(130, t => [
        (t - 0.5) * 330 + (depth - 0.5) * 100,
        62 * Math.sin(turn * (t - 0.48 + depth * 0.24)) + (depth - 0.5) * 206,
      ], 0.7 + 0.29 * Math.cos(turn * depth), 1.2);
    }
  }

  // Three lobes share a continuous winding.
  function formation() {
    for (let i = 0; i < 90; i++) {
      const phase = turn * i / 90;
      curve(480, t => {
        const angle = turn * t;
        const radius = 117 + 53 * Math.cos(3 * angle + phase) + 18 * Math.sin(3 * angle);
        return [radius * Math.sin(2 * angle), -radius * Math.cos(2 * angle)];
      }, 0.52, 0.92);
    }
  }

  function render() {
    const style = getComputedStyle(canvas);
    pen.setTransform(2, 0, 0, 2, 600, 500);
    pen.clearRect(-300, -250, 600, 500);
    pen.strokeStyle = style.getPropertyValue('--sl-color-accent').trim();
    pen.fillStyle = style.getPropertyValue('--sl-color-bg').trim();
    pen.save();
    pen.lineJoin = 'round';
    pen.setLineDash([2, 5]);
    orbit(226, 1, 0, 0.45);
    pen.setLineDash([]);
    orbit(211, 1, 0, 0.24);
    orbit(285, 0.39, -0.48, 0.35);
    orbit(285, 0.39, 0.48, 0.2);
    for (let i = 0; i < 120; i++) {
      pen.rotate(turn / 120);
      curve(1, t => [0, 211 + t * (i % 5 ? 4 : 10)], i % 5 ? 0.35 : 0.7);
    }
    star(-209, -80, 9);
    star(188, 97, 14);
    star(124, -171, 6);
    star(-96, 188, 5);
    if (canvas.dataset.project === 'canon') rules();
    else if (canvas.dataset.project === 'scribe') pages();
    else formation();
    pen.restore();
  }

  render();
  new MutationObserver(render).observe(document.documentElement, {
    attributeFilter: ['data-theme'],
  });
}
