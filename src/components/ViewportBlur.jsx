import './ViewportBlur.css';

// Overlapping masks increase the blur radius toward the viewport edge.
const layers = [
  { radius: 0.5, start: 0, end: 28 },
  { radius: 1, start: 16, end: 44 },
  { radius: 2, start: 32, end: 60 },
  { radius: 4, start: 48, end: 76 },
  { radius: 8, start: 64, end: 92 },
  { radius: 16, start: 80, end: 100 },
];

export default function ViewportBlur() {
  return <div className="viewport-blur" aria-hidden="true">
    {layers.map(({ radius, start, end }) => (
      <div key={radius} className="viewport-blur-layer" style={{
        '--blur-radius': `${radius}px`,
        '--blur-start': `${start}%`,
        '--blur-end': `${end}%`,
      }} />
    ))}
  </div>;
}
