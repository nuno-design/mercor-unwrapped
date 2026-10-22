import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import RankPrivacyControl from './RankPrivacyControl';
import { CardFrontFace, CARD_WIDTH, CARD_HEIGHT } from './CardFront';
import { downloadImage, renderShareImage } from '../lib/shareImage';
import { trackReportEvent } from '../lib/analytics';
import './ShareDialog.css';

export default function ShareDialog({ report, model, onClose, onHideEarnerRankChange }) {
  const dialog = useRef(null);
  const cardSource = useRef(null);
  const [image, setImage] = useState(null);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({ model, text: model.summary });
  // A privacy change immediately replaces the previous draft with safe copy.
  const shareText = draft.model === model ? draft.text : model.summary;
  const ready = image?.model === model;
  const filename = `mercor-unwrapped-${model.year}-${model.mode}.png`;
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let url;
    setFailed(false); setStatus('');
    renderShareImage(cardSource.current).then(blob => {
      if (cancelled) return;
      url = URL.createObjectURL(blob);
      setImage({ model, blob, url });
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [model]);
  function download() {
    if (!ready) return;
    downloadImage(image.blob, filename);
    trackReportEvent('image_downloaded', model, 'download');
    setStatus('Image downloaded. Add it to your next post.');
  }
  async function shareImage() {
    if (!ready) return;
    const file = new File([image.blob], filename, { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] }) || !navigator.share) { download(); return; }
    setBusy(true);
    try {
      await navigator.share({ title: model.title, text: shareText, files: [file] });
      trackReportEvent('share_completed', model, 'native');
      setStatus('Shared through your device.');
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Sharing is unavailable. You can download the image instead.');
    } finally { setBusy(false); }
  }
  return <dialog data-lenis-prevent ref={dialog} className="share-dialog" aria-labelledby="share-dialog-title" onCancel={onClose} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="share-card-source" aria-hidden="true" inert>
      <CardFrontFace ref={cardSource} model={model} />
    </div>
    <div className="share-dialog-inner">
      <button className="share-dialog-close" type="button" aria-label="Close share preview" onClick={onClose}><X /></button>
      <div className="share-preview">
        {ready ? <img src={image.url} alt={model.summary} width={CARD_WIDTH * 2} height={CARD_HEIGHT * 2} /> : <p role="status">{failed ? 'Image unavailable. You can select and copy the share text below.' : 'Preparing your card…'}</p>}
      </div>
      <div className="share-options">
        <h2 id="share-dialog-title">Put your year <br />out there.</h2>
        {report.hasEarnerRank && <RankPrivacyControl hidden={report.hideEarnerRank} onChange={onHideEarnerRankChange} />}
        <label className="share-summary" htmlFor="share-text">Share text</label>
        <textarea id="share-text" className="share-text" value={shareText} rows={6} onChange={event => setDraft({ model, text: event.target.value })} spellCheck />
        <div className="share-dialog-actions">
          <button type="button" className="closing-button closing-button--primary" onClick={shareImage} disabled={!ready || busy}><Share2 aria-hidden="true" /> Share image</button>
          <button type="button" className="share-secondary" onClick={download} disabled={!ready || busy}><Download aria-hidden="true" /> Download image</button>
        </div>
        <p className="share-status" role="status" aria-live="polite">{status}</p>
      </div>
    </div>
  </dialog>;
}
