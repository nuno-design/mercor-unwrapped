const colors = ['#4F39F6', '#565AF6', '#8175F8', '#ABA2FC', '#D6D0FF'];
const random = (min, max) => min + Math.random() * (max - min);

/** A short, viewport-wide shower falling from above the screen. */
export function playMercorConfetti(canvas, onComplete) {
  const context = canvas.getContext('2d');
  if (!context) { onComplete(); return () => {}; }

  let width = window.innerWidth;
  let height = window.innerHeight;
  let frame;
  let previousTime;
  let elapsed = 0;
  const duration = 6.8;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }
  resize();

  const particles = Array.from({ length: width <= 760 ? 150 : 240 }, (_, index) => {
    return {
      x: random(0, width),
      y: random(-height * 0.18, -20),
      vx: random(-35, 35),
      vy: height * random(0.12, 0.22),
      gravity: height * random(0.12, 0.2),
      delay: random(0, 1.6),
      width: random(4, 8),
      height: random(7, 16),
      rotation: random(0, Math.PI * 2),
      spin: random(-6, 6),
      flutter: random(5, 11),
      phase: random(0, Math.PI * 2),
      opacity: random(0.8, 1),
      color: colors[index % colors.length],
    };
  });

  function draw(time) {
    const delta = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    elapsed += delta;
    context.clearRect(0, 0, width, height);
    if (elapsed >= duration) { onComplete(); return; }

    const fade = Math.min(1, (duration - elapsed) / 1.2);
    particles.forEach(particle => {
      const age = elapsed - particle.delay;
      if (age < 0) return;
      particle.vx *= Math.exp(-1.2 * delta);
      particle.vy = particle.vy * Math.exp(-0.45 * delta) + particle.gravity * delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.rotation += particle.spin * delta;
      if (particle.y > height + 30) return;

      context.save();
      context.translate(particle.x + Math.sin(age * 3 + particle.phase) * 12, particle.y);
      context.rotate(particle.rotation);
      context.scale(1, Math.max(0.12, Math.abs(Math.cos(age * particle.flutter + particle.phase))));
      context.globalAlpha = particle.opacity * fade;
      context.fillStyle = particle.color;
      context.fillRect(-particle.width / 2, -particle.height / 2, particle.width, particle.height);
      context.restore();
    });
    frame = requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize, { passive: true });
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    context.clearRect(0, 0, width, height);
  };
}
