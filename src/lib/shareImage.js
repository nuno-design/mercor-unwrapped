import { toBlob } from 'html-to-image';

// Export the shared card face, including its artwork, text, and resting foil.
export async function renderShareImage(source) {
  await document.fonts.ready;
  // html-to-image deep-clones SVGs without copying their children's CSS.
  // Preserve the computed typography on this offscreen export face first.
  for (const text of source.querySelectorAll('text, tspan')) {
    const style = getComputedStyle(text);
    for (const property of ['font-family', 'font-size', 'font-weight', 'letter-spacing', 'fill']) {
      text.setAttribute(property, style.getPropertyValue(property));
    }
  }
  const blob = await toBlob(source, { pixelRatio: 2, skipFonts: true });
  if (!blob) throw new Error('Could not create image.');
  return blob;
}

export function downloadImage(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
