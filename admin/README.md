# BTC-007 News — private analytics / 后台

Owner-only traffic dashboard for the live site
https://polite-lotus-yhf8.here.now/

This admin is its own password-protected here.now Site
(https://cerulean-pocket-a988.here.now/). Never publish the `admin/`
folder onto the public news site. `/admin` on the news site must stay 404.

## Data sources

- here.now built-in Site analytics, proxied at `/api/analytics`. This
  provides views, visitors, the daily UTC series, paths, referrers,
  countries, crawlers, and 404s. here.now does not provide device, OS,
  browser, site language, or channel.
- First-party `visit_events` Site Data on the news site (owner-only
  read, public insert, no updates), proxied at `/api/visits`. The public
  news site posts coarse, IP-free page views: device / OS / browser
  enums, viewport bucket, timezone, UI language, channel, view, referrer
  host, and optional UTM fields. Raw IP addresses and raw user-agent
  strings are not collected or stored. An anonymous `vid` is used only
  to count unique and returning visitors and is never shown in this UI.
- First-party `ad_clicks` Site Data on the news site (owner-only read,
  public insert and update), proxied at `/api/ad-clicks`. Each browser
  keeps one compact record per ad (PokePay, Derouter, GMGN, Binance) and PATCHes
  it on later clicks, so totals do not create a new record per click.
  Records store only the ad id, a click count, and Hong Kong calendar-day
  counts. They do not store IP addresses, user-agent strings, or visitor
  ids. Unique clickers are the number of records, not a displayed id.

The API credential is injected server-side through an account variable
referenced in `.herenow/proxy.json` (`/api/analytics`, `/api/visits`, and
`/api/ad-clicks`). This project must not include API keys, claim tokens,
or the site password.
