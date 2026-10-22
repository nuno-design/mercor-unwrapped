export default function RankPrivacyControl({ hidden, onChange }) {
  return <label className="rank-privacy">
    <input type="checkbox" role="switch" checked={hidden} onChange={event => onChange(event.target.checked)} />
    <span className="rank-switch" aria-hidden="true" />
    <span>Hide your earner rank</span>
  </label>;
}
