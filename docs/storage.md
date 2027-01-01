# Storage options

Prices read on 2026-12-31 and 2027-01-01, in US dollars unless marked, before tax. Check them again before
buying. The project stores no files yet; characters and progress live in the database.

## What each one charges

| Provider | Storage per month | Traffic out | Watch out for |
| --- | --- | --- | --- |
| [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing) | $6.95 per TB | Free up to 3 times what you store, then $0.01 per GB; free through many CDN partners | Small daily free allowance for one class of request |
| [Hetzner Object Storage](https://www.hetzner.com/storage/object-storage/) | €6.49 base with 1 TB stored and 1 TB out; then €0.0087 per TB-hour | About €1 per extra TB | Base price even when empty |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) | $0.0185 per GB from 2027-01-01 (was $0.015); infrequent access $0.01 | Free | Per-request charges; infrequent access has retrieval and a 30-day minimum |
| [Wasabi](https://wasabi.com/pricing/faq) | $7.99 per TB, 1 TB minimum | Free only while it stays at or below what you store | 90-day minimum; not for heavy downloading |
| [DigitalOcean Spaces](https://docs.digitalocean.com/products/spaces/details/pricing) | $5 with 250 GiB and 1 TiB out; then $0.02 per GiB; cold $0.007 | $0.01 per GiB over | Cold has a 30-day minimum and retrieval fee |
| [AWS S3](https://aws.amazon.com/s3/pricing/) | Standard $0.023 per GB; Glacier Instant Retrieval $0.004 | About $0.09 per GB after 100 GB | Traffic dominates the bill. Rates taken from a [third-party summary](https://filebase.com/blog/aws-s3-pricing-in-2026-what-youll-actually-pay/) |

Uploading (ingress) is normally not charged; DigitalOcean says so plainly, the others were not each confirmed.

## What that means in money

Monthly, hot storage, ignoring request fees.

| Stored / downloaded | B2 | Hetzner | R2 | DigitalOcean | AWS |
| --- | --- | --- | --- | --- | --- |
| 100 GB / 200 GB | $0.70 | €6.49 | $1.66 | $5.00 | $11.30 |
| 1 TB / 3 TB | $6.95 | €8.49 | $18.31 | $36.33 | $284 |
| 10 TB / 20 TB | $69.50 | €82.65 | $184.81 | $362.29 | $2,021 |

Wasabi is left out because these download volumes break its traffic policy.

## Recommendation

1. Speak only the S3 API, so the provider is a setting and not a code change.
2. Keep big, private files (uploads, recordings, memory archives) on **B2**, or on **Hetzner** if the servers are
   there and EU storage is wanted.
3. Put files that many people download behind a CDN; **R2** suits small, very popular files.
4. Keep installers on GitHub Releases, which costs the project nothing.
5. Move what has not been read for 30 days to a cold tier only when it is large: minimum durations and retrieval
   fees make cold storage dearer for small or busy files.

## Rationing it per player

At B2's price, 1 GB kept hot costs about $0.007 a month, so 1,000 players with 1 GB each cost about $7. Traffic,
video processing and AI calls cost far more than the bytes. Each account therefore needs separate limits for
stored bytes, bytes downloaded and AI tokens, and a rule for what happens at the limit: forget the least
important first, archive, or buy more with in-game currency. See [the AI loop](ai-loop.md).

For running it yourself, any S3-compatible server works; check the licence and maintenance state of the one you
pick (SeaweedFS and Garage are candidates, not yet tested with this project).
