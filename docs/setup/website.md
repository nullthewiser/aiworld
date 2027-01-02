# Website

1. On GitHub: **Settings**, **Pages**, set **Source** to **GitHub Actions**.
2. Merge to `main`; the `pages` workflow publishes the site.
3. For your own domain: add it under **Pages**, create the DNS record GitHub shows, then turn on **Enforce HTTPS**.
   With a domain, add a `robots.txt` to `docs/` saying which crawlers you allow.
