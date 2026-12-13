import type { RailLogo as Logo } from '~/railLogo';

/**
 * The site's logo at the foot of the contents rail, centred (app/railLogo.ts
 * reads it from the site's options; styles/shell.css places it). With
 * `logo_dark` there are two images, and the stylesheet shows the one for the
 * scheme on <html>: the light one with no class, as without scripts. The one
 * not shown is `display: none`, so it is out of the accessibility tree too.
 *
 * With `logo_url` the logo is a link out of the site. It opens in a new tab,
 * as the footer's credit does, and says so in its name: the image's alt
 * text, or without one the host it leads to, then "(opens in a new tab)",
 * in text hidden on screen.
 */
export function RailLogo({ logo }: { logo: Logo }) {
  const images = (
    <>
      <img
        className={logo.dark ? 'qm-rail__logo-img qm-rail__logo-img--light' : 'qm-rail__logo-img'}
        src={logo.src}
        alt={logo.alt}
      />
      {logo.dark && <img className="qm-rail__logo-img qm-rail__logo-img--dark" src={logo.dark} alt={logo.alt} />}
    </>
  );
  return (
    <div className="qm-rail__logo">
      {logo.href ? (
        <a className="qm-rail__logo-link" href={logo.href} target="_blank" rel="noreferrer">
          {images}
          <span className="qm-visually-hidden">
            {logo.alt ? '' : logo.host} (opens in a new tab)
          </span>
        </a>
      ) : (
        images
      )}
    </div>
  );
}
