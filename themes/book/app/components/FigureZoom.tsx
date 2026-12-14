import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useXRefState, type NodeRenderer } from '@myst-theme/providers';
import { DEFAULT_RENDERERS } from 'myst-to-react';

const UpstreamImage = (DEFAULT_RENDERERS.image as Record<string, NodeRenderer>).base;

/** Upstream draws these as a looping video, which has nothing to enlarge. */
const VIDEO = /\.(mp4|webm)(\?|#|$)/i;
const VECTOR = /\.svg(\?|#|$)/i;

/** What the enlarged view shows: the image, and its figure's caption as the page renders it. */
type Zoom = { src: string; alt: string; caption?: string; label: string; vector: boolean };

function Magnifier() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5M11 8.5v5M8.5 11h5" />
    </svg>
  );
}

/**
 * The enlarged view: a modal <dialog> over the whole window, the image as
 * large as the window allows with the caption beneath. A vector image is
 * scaled to fit; a bitmap is shown at up to its own pixel size. Escape, the
 * close button, a click on the image or the paper around it, or a link in
 * the caption closes it.
 */
function ZoomDialog({ zoom, onClose }: { zoom: Zoom; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | undefined>();

  const fit = useCallback(() => {
    const d = dialog.current;
    const img = image.current;
    if (!d || !img || !img.naturalWidth || !img.naturalHeight) return;
    const cs = getComputedStyle(d);
    const below = caption.current ? caption.current.offsetHeight + parseFloat(cs.rowGap || '0') : 0;
    const width = d.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const height = d.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - below;
    let scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
    if (!zoom.vector) scale = Math.min(1, scale);
    setSize({ width: Math.floor(img.naturalWidth * scale), height: Math.floor(img.naturalHeight * scale) });
  }, [zoom.vector]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (!d.open) d.showModal();
    const root = document.documentElement;
    root.classList.add('qb-zoom-open');
    if (image.current?.complete) fit();
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      root.classList.remove('qb-zoom-open');
    };
  }, [fit]);

  const close = () => dialog.current?.close();
  return createPortal(
    <dialog
      ref={dialog}
      className="qb-zoom-dialog"
      aria-label={zoom.label}
      onClose={onClose}
      onClick={(e) => {
        const target = e.target as Element;
        if (target === e.currentTarget || target === image.current || target.closest('a')) close();
      }}
    >
      <button type="button" className="qb-icon qb-zoom-dialog__close" aria-label="Close" onClick={close}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <img
        ref={image}
        className="qb-zoom-dialog__img"
        src={zoom.src}
        alt={zoom.alt}
        onLoad={fit}
        style={size ?? { maxWidth: '100%', maxHeight: '100%' }}
      />
      {zoom.caption && (
        <div ref={caption} className="qb-zoom-dialog__caption" dangerouslySetInnerHTML={{ __html: zoom.caption }} />
      )}
    </dialog>,
    document.body,
  );
}

/**
 * A figure's image, which a reader can enlarge: a click on the image, or on
 * the magnifier in its corner, opens it in a dialog that fills the window,
 * with the figure's caption. Only an image in a figure is enlarged; the
 * stylesheet shows the magnifier there alone. A bitmap that the page already
 * draws at its own pixel size has nothing to gain, so it offers none. In a
 * cross-reference's hover card, and for a video, the image is upstream's.
 */
export const ZoomableImage: NodeRenderer = (props) => {
  const { inCrossRef } = useXRefState();
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [zoom, setZoom] = useState<Zoom | undefined>();
  const [nothingToGain, setNothingToGain] = useState(false);
  const url = String(props.node.url ?? '');
  const vector = VECTOR.test(url);

  useEffect(() => {
    const img = wrap.current?.querySelector('img');
    if (vector || !img) return;
    const check = () => setNothingToGain(img.naturalWidth > 0 && img.naturalWidth <= img.clientWidth * 1.1);
    if (img.complete) check();
    else img.addEventListener('load', check, { once: true });
    return () => img.removeEventListener('load', check);
  }, [vector]);

  if (inCrossRef || VIDEO.test(url) || VIDEO.test(String(props.node.urlSource ?? ''))) {
    return <UpstreamImage {...props} />;
  }

  const open = () => {
    const img = wrap.current?.querySelector('img');
    const figure = wrap.current?.closest('figure');
    if (!img || !figure || nothingToGain) return;
    const figcaption = figure.querySelector(':scope > figcaption');
    const label = (figcaption?.textContent ?? '').trim() || img.alt || 'Figure';
    setZoom({ src: img.currentSrc || img.src, alt: img.alt, caption: figcaption?.innerHTML, label, vector });
  };

  // The wrapper takes the image's alignment and, for a percentage width, its
  // width, so the magnifier sits on the image's corner.
  const align = props.node.align ?? 'center';
  const width = typeof props.node.width === 'string' && props.node.width.trim().endsWith('%') ? props.node.width : undefined;
  const style: React.CSSProperties = {
    marginLeft: align === 'center' || align === 'right' ? 'auto' : undefined,
    marginRight: align === 'center' || align === 'left' ? 'auto' : undefined,
    width,
  };
  return (
    <span
      ref={wrap}
      className="qb-zoom"
      style={style}
      data-percent={width ? '' : undefined}
      data-nothing-to-gain={nothingToGain ? '' : undefined}
      onClick={(e) => {
        // The dialog is a portal, so its clicks reach here through React's tree.
        if (wrap.current?.contains(e.target as Node)) open();
      }}
    >
      <UpstreamImage {...props} />
      <button ref={button} type="button" className="qb-icon qb-zoom__button" aria-label="Enlarge the figure">
        <Magnifier />
      </button>
      {zoom && (
        <ZoomDialog
          zoom={zoom}
          onClose={() => {
            setZoom(undefined);
            button.current?.focus();
          }}
        />
      )}
    </span>
  );
};
