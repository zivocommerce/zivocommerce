/** Makes /sitemap.xml readable when someone opens it in a browser. */
export const SITEMAP_CSS = `@namespace "http://www.sitemaps.org/schemas/sitemap/0.9";
@namespace xhtml "http://www.w3.org/1999/xhtml";

:root {
  counter-reset: page;
  display: grid;
  gap: 0;
  max-width: 60rem;
  margin: 3rem auto;
  padding: 0 1.5rem;
  background: #ffffff;
  color: #2b2f38;
  font: 0.9375rem/1.6 ui-monospace, "SF Mono", Menlo, Consolas, monospace;
}

xhtml|link,
changefreq,
priority {
  display: none;
}

url {
  counter-increment: page;
  display: grid;
  grid-template-columns: 3.5rem 1fr auto;
  column-gap: 1rem;
  align-items: baseline;
  padding: 0.625rem 0;
  border-bottom: 1px solid #dcdee3;
}

url::before {
  content: counter(page);
  color: #8a8f9a;
  text-align: right;
}

loc {
  overflow-wrap: anywhere;
}

lastmod {
  max-width: 10ch;
  overflow: hidden;
  color: #6a6f7b;
  white-space: nowrap;
}

@media (max-width: 40rem) {
  url {
    grid-template-columns: 2rem 1fr;
  }

  lastmod {
    grid-column: 2;
  }
}
`;
