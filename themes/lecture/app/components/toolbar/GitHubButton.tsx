import { useBaseurl, useThemeSwitcher, withBaseurl } from '@myst-theme/providers';
import { usePage } from '@quantecon/theme-common/components/PageProvider';
import { Tooltip } from '@quantecon/theme-common/components/Tooltip';
import classNames from 'classnames';

/** The GitHub mark, white in dark mode. */
export function GitHubLogo({ className, alt }: { className?: string; alt: string }) {
  const baseurl = useBaseurl();
  const { isDark } = useThemeSwitcher();
  return isDark ? (
    <img
      src={withBaseurl('/logos/github-mark-white.svg', baseurl)}
      alt={alt}
      className={className}
    />
  ) : (
    <img src={withBaseurl('/logos/github-mark.svg', baseurl)} alt={alt} className={className} />
  );
}

/** The toolbar's GitHub control, from `md` up; below it, MobileActionsMenu. */
export function GitHubButton({ sizeClasses }: { sizeClasses: string }) {
  const page = usePage();
  const editUrl = page?.frontmatter?.edit_url;

  const logo = (
    <GitHubLogo alt="Github Logo" className={classNames('opacity-90 hover:scale-110', sizeClasses)} />
  );

  return (
    <div className={classNames('cursor-pointer', sizeClasses)}>
      {editUrl && (
        <Tooltip label="Edit on GitHub" asChild>
          <a href={editUrl}>{logo}</a>
        </Tooltip>
      )}
      {!editUrl && logo}
    </div>
  );
}
