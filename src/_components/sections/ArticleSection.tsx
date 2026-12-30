/**
 * ArticleSection
 *
 * Field Notes article header: optional series line, title, subtitle,
 * byline, and cross-post links. The Markdown body is a separate `prose`
 * section. Summary, featured flag, and reading time stay off the header.
 */

import {
  formatCalendarDate,
  seriesLabel,
  validateArticleData,
} from "@/lib/article-data";
import { cn } from "@/lib/cn";
import { SITE_OWNER_NAME } from "@/lib/site-copy";
import type { Author } from "@/types";

const LINK_CLASS =
  "text-accent underline transition-colors duration-150 hover:text-accent-hover";

function authorSeparator(index: number, count: number): string {
  if (index >= count - 1) return "";
  if (count === 2 || index === count - 2) return " and ";
  return ", ";
}

function AuthorName({ author }: { author: Author }) {
  if (!author.url) return author.name;

  return (
    <a href={author.url} className={LINK_CLASS}>
      {author.name}
    </a>
  );
}

function BylineAuthors({ authors }: { authors: Author[] }) {
  return (
    <>
      {authors.map((author, index) => (
        <span key={`${author.name}-${index}`}>
          <AuthorName author={author} />
          {authorSeparator(index, authors.length)}
        </span>
      ))}
    </>
  );
}

export function ArticleSection({ data }: { data: Record<string, unknown> }) {
  const parsed = validateArticleData(data);

  if (!parsed.ok) {
    console.warn(
      `[ArticleSection] Invalid article section data: ${parsed.reason}.`,
    );
    return null;
  }

  const article = parsed.data;

  const authors =
    article.authors && article.authors.length > 0
      ? article.authors
      : [{ name: SITE_OWNER_NAME }];

  return (
    <section className="w-full pt-16 pb-4 md:pt-24 md:pb-6">
      <div className="container mx-auto max-w-3xl px-4">
        {article.series && (
          <p className="text-sm text-secondary">
            {article.series.name} · {seriesLabel(article.series)}
          </p>
        )}
        <h1
          className={cn(
            "text-4xl font-bold tracking-tighter text-primary md:text-5xl",
            article.series && "mt-3",
          )}
        >
          {article.title}
        </h1>
        {article.subtitle && (
          <p className="mt-4 text-lg text-secondary md:text-xl">
            {article.subtitle}
          </p>
        )}
        <p className="mt-4 text-sm text-secondary">
          By <BylineAuthors authors={authors} />
          {" · "}
          <time dateTime={article.published_at}>
            {formatCalendarDate(article.published_at)}
          </time>
          {article.updated_at && (
            <>
              {" · Updated "}
              <time dateTime={article.updated_at}>
                {formatCalendarDate(article.updated_at)}
              </time>
            </>
          )}
        </p>
        {article.cross_posts && (
          <p className="mt-2 text-sm text-secondary">
            Also on{" "}
            {article.cross_posts.map((post, index) => (
              <span key={`${post.name}-${post.url}`}>
                {index > 0 ? ", " : null}
                <a
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK_CLASS}
                >
                  {post.name}
                </a>
              </span>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}
