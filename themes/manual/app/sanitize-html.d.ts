// The part of sanitize-html's API that app/outputHtml.server.ts uses.
// sanitize-html ships no types of its own.
declare module 'sanitize-html' {
  namespace sanitizeHtml {
    type Attributes = Record<string, string>;
    type Transformer = (tagName: string, attribs: Attributes) => { tagName: string; attribs: Attributes };
    interface IOptions {
      allowedTags?: string[];
      allowedAttributes?: Record<string, string[]>;
      allowedSchemes?: string[];
      allowedSchemesByTag?: Record<string, string[]>;
      allowedSchemesAppliedToAttributes?: string[];
      allowProtocolRelative?: boolean;
      disallowedTagsMode?: 'discard' | 'escape' | 'recursiveEscape';
      nonTextTags?: string[];
      selfClosing?: string[];
      transformTags?: Record<string, Transformer>;
    }
  }
  function sanitizeHtml(dirty: string, options?: sanitizeHtml.IOptions): string;
  export = sanitizeHtml;
}
