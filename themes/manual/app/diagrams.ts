/**
 * Diagrams placed inline: a figure with the class `diagram` whose image is
 * an SVG file is drawn into the page as inline SVG, so the theme's `d-*`
 * classes (styles/diagrams.css) colour it from the tokens, in both colour
 * modes and under the reader's toggle, with no script.
 *
 * The page loaders (app/diagrams.server.ts) call inlineDiagrams after
 * reading the page. It reads each diagram's file from the content server,
 * sanitises it (app/svg.ts) and puts the markup on the image node, under
 * DIAGRAM_FIELD, where the image renderer (app/renderers.tsx) finds it.
 *
 * The renderer writes that markup into the page as it is, so it must be
 * markup this site's loader made: inlineDiagrams first removes any that the
 * page already carries (in content embedded from another project), and
 * diagramParts reads none from a tree another site sent (a cross-reference
 * preview of another project, which the browser fetches from that site).
 *
 * A diagram that cannot be placed inline is left as it is, and the stock
 * renderer shows it as an ordinary image: a remote file, a file the content
 * server does not give, one over DIAGRAM_MAX_BYTES, and markup the
 * sanitiser does not accept. Each logs one warning.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

export type MdNode = { type?: string; children?: MdNode[]; [field: string]: unknown };

/** Where an image node carries its diagram's sanitised markup (sanitizeSvg's `parts`). */
export const DIAGRAM_FIELD = 'diagramSvg';

/**
 * The largest SVG file placed inline: 256 KiB. A diagram drawn with the
 * `d-*` classes is a few kilobytes (the fixture's are 1.4 to 3.7 KB). Inline
 * markup is in the page's HTML twice, once drawn and once in the data the
 * page hydrates from, so a larger file would weigh on every visit to the
 * page; a file that size is usually an export with its own colours, which
 * the `d-*` classes would not change anyway.
 */
export const DIAGRAM_MAX_BYTES = 256 * 1024;

/** How long the content server has to send a diagram's file. */
export const DIAGRAM_TIMEOUT_MS = 10_000;

/** The two places a page's files are named from (app/diagrams.server.ts). */
export type FileRoots = {
  /** The content server's root URL, with its trailing slash: `http://localhost:3100/`. */
  content: string;
  /** The static folder's path under the site's base URL: `/_public/`, or `/docs/_public/`. */
  public: string;
};

type FetchResponse = {
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  body: ReadableStream<Uint8Array> | null;
};
export type Fetch = (url: string, init: { signal: AbortSignal }) => Promise<FetchResponse>;
export type Sanitize = (markup: string, opts: { alt?: string }) => { ok: true; parts: string[] } | { ok: false; reason: string };

/** Whether a node is a figure with the class `diagram`. */
export function isDiagramFigure(node: MdNode): boolean {
  return node.type === 'container' && typeof node.class === 'string' && node.class.split(/\s+/).includes('diagram');
}

/**
 * The parts of a figure that hold its text. An image in them is inline (an
 * icon in a caption, say), not the figure's own.
 */
const FIGURE_TEXT = new Set(['caption', 'legend']);

/**
 * The image nodes of every diagram figure of a page, in document order:
 * the figure's own images, and its subfigures', but none in a caption or
 * legend.
 */
export function diagramImages(tree: MdNode): MdNode[] {
  const out: MdNode[] = [];
  const visit = (node: MdNode, inDiagram: boolean) => {
    if (inDiagram && FIGURE_TEXT.has(node.type ?? '')) return;
    const inside = inDiagram || isDiagramFigure(node);
    if (inside && node.type === 'image') out.push(node);
    node.children?.forEach((child) => visit(child, inside));
  };
  visit(tree, false);
  return out;
}

/** Whether a URL names an SVG file: its path, before any query or fragment, ends in `.svg`. */
export function isSvgUrl(url: string): boolean {
  return /\.svg$/i.test(url.split(/[?#]/)[0]);
}

const isRemote = (url: unknown) => typeof url === 'string' && /^[a-z][a-z0-9+.-]*:/i.test(url.trim());

/**
 * The content server's URL for an image's file, or null when the file is
 * not one of the site's own. The page loader has pointed the image's `url`
 * either at the content server (`myst start`) or at the static folder
 * (`/_public/…`, in a static build or with MYST_HIDE_CDN), which the
 * content server serves from its root. An image whose source the author
 * gave as a remote URL is not the site's own, even when mystmd has copied
 * it into the site.
 */
export function contentUrl(image: MdNode, roots: FileRoots): string | null {
  const { url, urlSource } = image;
  if (typeof url !== 'string' || isRemote(urlSource)) return null;
  if (url.startsWith(roots.content)) return url;
  if (url.startsWith(roots.public)) return roots.content + url.slice(roots.public.length);
  return null;
}

type Read = { ok: true; text: string } | { ok: false; reason: string };

/** An SVG file's text from the content server, or why it could not be read. */
export async function readSvg(
  url: string,
  { fetch, maxBytes = DIAGRAM_MAX_BYTES, timeoutMs = DIAGRAM_TIMEOUT_MS }: { fetch: Fetch; maxBytes?: number; timeoutMs?: number },
): Promise<Read> {
  const tooLarge: Read = { ok: false, reason: `it is larger than ${maxBytes / 1024} KiB` };
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    // A body left unread holds its connection open until the time limit.
    const refuse = async (read: Read) => {
      await response.body?.cancel().catch(() => {});
      return read;
    };
    if (!response.ok) return refuse({ ok: false, reason: `the content server answered ${response.status}` });
    if (Number(response.headers.get('content-length')) > maxBytes) return refuse(tooLarge);
    if (!response.body) return { ok: false, reason: 'the content server sent no file' };
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return tooLarge;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, text: new TextDecoder().decode(bytes) };
  } catch (error) {
    return { ok: false, reason: `it could not be read (${error instanceof Error ? error.message : String(error)})` };
  }
}

/** Removes DIAGRAM_FIELD from every node of a tree, in place. */
function forgetDiagrams(node: MdNode) {
  delete node[DIAGRAM_FIELD];
  node.children?.forEach(forgetDiagrams);
}

/**
 * Puts each diagram's sanitised markup on its image node, in place, after
 * removing any markup a node of the page already carried. A diagram whose
 * image is not an SVG file is left as it is, without a warning; one that
 * is, but cannot be placed inline, is left as it is and logs one warning
 * through `warn`.
 */
export async function inlineDiagrams(
  tree: MdNode,
  deps: { roots: FileRoots; fetch: Fetch; sanitize: Sanitize; warn: (message: string) => void; maxBytes?: number },
): Promise<void> {
  forgetDiagrams(tree);
  await Promise.all(
    diagramImages(tree).map(async (image) => {
      const { url, urlSource, alt } = image;
      if (typeof url !== 'string' || !isSvgUrl(url)) return;
      const name = typeof urlSource === 'string' ? urlSource : url;
      const fail = (reason: string) => deps.warn(`The diagram ${name} is shown as an image: ${reason}.`);
      const source = contentUrl(image, deps.roots);
      if (!source) return fail('it is not one of the site\'s own files');
      const read = await readSvg(source, { fetch: deps.fetch, maxBytes: deps.maxBytes });
      if (!read.ok) return fail(read.reason);
      // Whatever goes wrong with one diagram leaves it an image, and the page renders.
      let svg: ReturnType<Sanitize>;
      try {
        svg = deps.sanitize(read.text, { alt: typeof alt === 'string' ? alt : undefined });
      } catch (error) {
        return fail(`it could not be sanitised (${error instanceof Error ? error.message : String(error)})`);
      }
      if (!svg.ok) return fail(svg.reason);
      image[DIAGRAM_FIELD] = svg.parts;
    }),
  );
}

/**
 * Where a tree that is being drawn was fetched from, as a cross-reference
 * preview records it (useXRefState in @myst-theme/providers). Outside a
 * preview, and in a preview of this site's pages, none of it names another
 * site.
 */
export type TreeSource = { remoteBaseUrl?: string; url?: string; dataUrl?: string };

const isAbsolute = (url: string | undefined) => !!url && /^\s*([a-z][a-z0-9+.-]*:|\/\/)/i.test(url);

/**
 * Whether a tree came from another site: a preview of another project's
 * page, which myst-to-react fetches from that project's base URL, or from
 * a URL with a host of its own.
 */
export function fromOtherSite({ remoteBaseUrl, url, dataUrl }: TreeSource): boolean {
  return !!remoteBaseUrl || isAbsolute(dataUrl) || isAbsolute(url);
}

/**
 * An image node's diagram markup, if inlineDiagrams gave it one. A tree
 * from another site (`source`) has none: its markup did not pass through
 * this site's sanitiser.
 */
export function diagramParts(image: MdNode, source: TreeSource = {}): string[] | undefined {
  if (fromOtherSite(source)) return undefined;
  const parts = image[DIAGRAM_FIELD];
  return Array.isArray(parts) && parts.every((p) => typeof p === 'string') ? parts : undefined;
}
