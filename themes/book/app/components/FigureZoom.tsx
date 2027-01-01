import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useXRefState, type NodeRenderer } from '@myst-theme/providers';
import { DEFAULT_RENDERERS } from 'myst-to-react';

const UpstreamImage = (DEFAULT_RENDERERS.image as Record<string, NodeRenderer>).base;

/** Upstream draws these as a looping video, which has nothing to enlarge. */
const VIDEO = /\.(mp4|webm)(\?|#|$)/i;
const VECTOR = /\.svg(\?|#|$)/i;

/** The enlarged view's padding and gap (styles/book.css, `.qb-zoom-dialog`). */
const PAD_X = 48;
const PAD_Y = 88;

/** Below this gain the enlarged view is hardly larger, so no magnifier is offered. */
const MIN_GAIN = 1.25;

/**
 * What the enlarged view shows: the image, whether it has the class
 * `dark-light` (packages/common/styles/figures.css), on itself or on anything
 * around it, and its figure's captions as the page renders them.
 */
type Zoom = {
  src: string;
  alt: string;
  darkLight: boolean;
  captions: string[];
  vector: boolean;
  size: { width: number; height: number };
};

function Magnifier() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5M11 8.5v5M8.5 11h5" />
    </svg>
  );
}

/** The figure an image is in, and any figure around that one (a subfigure's), outermost first. */
function figuresOf(el: Element): Element[] {
  const figures: Element[] = [];
  for (let f = el.closest('figure'); f; f = f.parentElement?.closest('figure') ?? null) figures.unshift(f);
  return figures;
}

/**
 * The enlarged view: a modal <dialog> over the whole window, the image as
 * large as the window allows with the captions beneath, which also name the
 * dialog. A vector image is scaled to fit; a bitmap is shown at up to its
 * own pixel size. Escape, the close button, a click on the image or the
 * paper around it, or a link in a caption closes it.
 */
function ZoomDialog({ zoom, onClose }: { zoom: Zoom; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const captionId = useId();
  const [size, setSize] = useState<{ width: number; height: number } | undefined>();

  const fit = useCallback(() => {
    const d = dialog.current;
    const img = image.current;
    // An SVG with only a viewBox may report no size of its own; it is then
    // scaled from its size on the page.
    const natural = img?.naturalWidth && img.naturalHeight ? { width: img.naturalWidth, height: img.naturalHeight } : zoom.size;
    if (!d || !img || !natural.width || !natural.height) return;
    const cs = getComputedStyle(d);
    const below = caption.current ? caption.current.offsetHeight + parseFloat(cs.rowGap || '0') : 0;
    const width = d.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const height = d.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - below;
    // The stylesheet caps the caption's height, but a short window can still
    // leave no room: keep the size the image already has.
    if (width <= 0 || height <= 0) return;
    let scale = Math.min(width / natural.width, height / natural.height);
    if (!zoom.vector) scale = Math.min(1, scale);
    setSize({ width: Math.floor(natural.width * scale), height: Math.floor(natural.height * scale) });
  }, [zoom.vector, zoom.size]);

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
  const named = zoom.captions.length > 0;
  return createPortal(
    <dialog
      ref={dialog}
      className="qb-zoom-dialog"
      aria-labelledby={named ? captionId : undefined}
      aria-label={named ? undefined : zoom.alt || 'Figure'}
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
        className={zoom.darkLight ? 'qb-zoom-dialog__img dark-light' : 'qb-zoom-dialog__img'}
        src={zoom.src}
        alt={zoom.alt}
        onLoad={fit}
        style={size ?? { maxWidth: '100%', maxHeight: '100%' }}
      />
      {named && (
        <div ref={caption} id={captionId} className="qb-zoom-dialog__caption">
          {zoom.captions.map((html, i) => (
            <div key={i} dangerouslySetInnerHTML={{ __html: html }} />
          ))}
        </div>
      )}
    </dialog>,
    document.body,
  );
}

/**
 * A figure's image, which a reader can enlarge: a click on the image, or on
 * the magnifier on its corner, opens it in a dialog that fills the window,
 * with the figure's caption. The image is laid out exactly as upstream lays
 * it out; the wrapper only holds the magnifier, which is placed on the
 * image's own box once the page has run and the image has a size. Only an
 * image in a figure is enlarged, and only when the window would draw it at
 * least a quarter larger, so the stylesheet shows no magnifier otherwise.
 * An image that is a link keeps its link; its magnifier still enlarges it.
 * In a cross-reference's hover card, and for a video, the image is
 * upstream's.
 */
export const ZoomableImage: NodeRenderer = (props) => {
  const { inCrossRef } = useXRefState();
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [zoom, setZoom] = useState<Zoom | undefined>();
  const [place, setPlace] = useState<{ top: number; right: number } | undefined>();
  const [label, setLabel] = useState('Enlarge the figure');
  const url = String(props.node.url ?? '');
  const vector = VECTOR.test(url);
  const video = VIDEO.test(url) || VIDEO.test(String(props.node.urlSource ?? ''));

  useEffect(() => {
    const box = wrap.current;
    const img = box?.querySelector('img');
    if (inCrossRef || video || !box || !img) return;
    const figures = figuresOf(box);
    const own = figures.at(-1);
    if (!own || !box.closest('.qb-article')) return;
    // The caption's link to its own figure carries the number ("Figure 1:").
    const link = own.id ? own.querySelector(`:scope > figcaption a[href="#${CSS.escape(own.id)}"]`) : null;
    const number = link?.textContent?.replace(/[:.\s]+$/, '');
    if (number) setLabel(`Enlarge ${number}`);
    const measure = () => {
      const w = img.clientWidth;
      const h = img.clientHeight;
      if (!w || !h || (!vector && !img.naturalWidth)) return setPlace(undefined);
      // What the enlarged view would draw: the window, less its padding,
      // and for a bitmap no more than its own pixels.
      let gain = Math.min((window.innerWidth - PAD_X) / w, (window.innerHeight - PAD_Y) / h);
      if (!vector) gain = Math.min(gain, img.naturalWidth / w);
      if (gain < MIN_GAIN) return setPlace(undefined);
      const a = box.getBoundingClientRect();
      const b = img.getBoundingClientRect();
      setPlace({ top: b.top - a.top + 8, right: a.right - b.right + 8 });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(img);
    observer.observe(box);
    if (img.complete) measure();
    img.addEventListener('load', measure);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      img.removeEventListener('load', measure);
      window.removeEventListener('resize', measure);
    };
  }, [inCrossRef, video, vector]);

  if (inCrossRef || video) return <UpstreamImage {...props} />;

  const open = (fromImage: boolean) => {
    const box = wrap.current;
    const img = box?.querySelector('img');
    if (!box || !img || !place) return;
    if (fromImage && img.closest('a')) return;
    const captions = figuresOf(box)
      .map((f) => f.querySelector(':scope > figcaption')?.innerHTML)
      .filter((html): html is string => !!html);
    setZoom({
      src: img.currentSrc || img.src,
      alt: img.alt,
      darkLight: !!img.closest('.dark-light'),
      captions,
      vector,
      size: { width: img.clientWidth, height: img.clientHeight },
    });
  };

  return (
    <span
      ref={wrap}
      className="qb-zoom"
      data-ready={place ? '' : undefined}
      style={place ? ({ '--qb-zoom-top': `${place.top}px`, '--qb-zoom-right': `${place.right}px` } as React.CSSProperties) : undefined}
      onClick={(e) => {
        // The dialog is a portal, so its clicks reach here through React's tree.
        const target = e.target as Node;
        if (!wrap.current?.contains(target)) return;
        open(!button.current?.contains(target));
      }}
    >
      <UpstreamImage {...props} />
      <button ref={button} type="button" className="qb-icon qb-zoom__button" aria-label={label}>
        <Magnifier />
      </button>
      {zoom && (
        <ZoomDialog
          zoom={zoom}
          onClose={() => {
            setZoom(undefined);
            // Without scrolling: a link in the caption may have just taken
            // the reader elsewhere on the page.
            button.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </span>
  );
};
