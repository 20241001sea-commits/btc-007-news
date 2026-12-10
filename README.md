# BTC-007 News

Live site: https://polite-lotus-yhf8.here.now/

A news and market site that uses Equation News public data, with an independently designed interface. Telegram is not included.

Open `index.html` after a static deploy, or republish the folder with here.now using slug `polite-lotus-yhf8`.

## Quiet homepage briefing and ETF flows

The default homepage (`?ch` unset, no search) shows a quiet daily briefing: an automatic line (「现在不用看」 or 「这几条需要留意」), today's Farside ETF flows, up to three official notices from the existing Equation News feed, and a demoted 4-hour plan card. Price Moves, KOL Trades, and the other left-hand channels stay in the same order and still open as before. Search, markets, languages (zh/en/ko/tr/ru), and the ticker are unchanged. The ticker and market matrix both use eqn.news; they must not use CoinGecko.

Verdict logic lives in `briefing.js` as functions, not forever-hardcoded booleans. `publishedPlan()` reads an optional future Site Data collection `plan_feed` or `./data/plan-feed.json` and returns null until a real same-day post-close plan is present. `materialNews()` classifies live feed items (BTC/ETH plus ETF flows or major-exchange policy on the majors). Mid-tier exchange notices can appear under 公告 but do not flip the verdict by themselves. Do not invent 4-hour target, stop, or invalidation levels from OHLC.

### Production Farside path

The static here.now host has no `/api/etf` and must not gain a `serve.py` proxy. A box-side poller (`/workspace/etf-flow-poller/poller.py`, started with `run.sh`) fetches `https://farside.co.uk/btc/` and `https://farside.co.uk/eth/`, then:

1. Writes `data/etf-feed.json` in this folder (local preview and a published static fallback).
2. After a later here.now publish that includes the `etf_feed` collection in `.herenow/data.json`, PATCHes the same snapshot into Site Data (public read, owner-only writes). The collection will 404 on the live site until that publish.

The page reads `./.herenow/data/etf_feed` first, then `./data/etf-feed.json`. A Farside day whose ticker cells are all “—” is unpublished, even if the table Total prints 0.0. Do not call Binance for ETF data. Do not start a second KOL poller or change the KOL tick rate.


## KOL trading channel (`?ch=kol-trading`)

`kol.js` renders Binance public copy-trading data for the traders in `KOL_LIST`. Binance rejects requests from here.now proxy routes (CloudFront 403), so an always-on poller on the box (`/workspace/kol-trading-poller/poller.py`, started with `run.sh`) reads the public endpoints about every 2s and writes one snapshot per trader into the Site Data collection `kol_feed` (declared in `.herenow/data.json`, public read, owner-only writes). The page reads `./.herenow/data/kol_feed` every 3s while the tab is visible. To add a trader, add it to `KOL_LIST` in `kol.js` and `KOLS` in the poller.

## Hype top-10 traders channel (`?ch=trader-leaderboard`)

The markets page has a curated Binance TradFi perpetuals block (gold, crude, and major US names). A box poller (`/workspace/tradfi-perps-poller/poller.py`, started with `run.sh`) reads the public USD-M market-data endpoints and PATCHes one snapshot into the Site Data collection `tradfi_feed` (declared in `.herenow/data.json`, public read, owner-only writes). The page reads `./.herenow/data/tradfi_feed` every 4s while the tab is visible. These are USDT-M TradFi perpetual prices, not cash-exchange prints.

`traders.js` renders the top 10 Hyperliquid traders by 30-day PnL (only addresses with a perpetual fill in the last 7 days), using Hyperliquid's public no-login API. A poller on the box (`/workspace/hl-leaderboard-poller/poller.py`, started with `run.sh`, outside the repo) reads `stats-data.hyperliquid.xyz/Mainnet/leaderboard` every 10 minutes, follows the 10 addresses' fills over the `wss://api.hyperliquid.xyz/ws` `userFills` subscription (HTTP `userFills` fallback), reads `clearinghouseState` and `portfolio` (30D max drawdown estimate), and writes one snapshot per trader into the Site Data collection `trader_feed` (declared in `.herenow/data.json`, public read, owner-only writes). The page reads it every 2s while the tab is visible. Rows reuse the `kol-*` styles.

## Paper Top 10 Traders by PnL (`paper-leaderboard`) — removed from the site on 10 Dec 2026

Papertrade (exchange.papertrade.xyz) is a **real-money, on-chain perpetual exchange on HyperEVM mainnet** (BTC/ETH, USDC margin, every trade has a txHash). It is not a simulated game. A poller outside this repo (`/workspace/paper-leaderboard-poller`) follows its public no-login "Accounts" leaderboard (24h window), trade history and live position streams, and PATCHes one snapshot per trader into the Site Data collection `paper_feed`. `paper.js` renders it with the same row/expand/history pattern as the Hyperliquid channel. Traders without public trades or inactive for 7 days are skipped.


## Event Intelligence (`?ch=event-intelligence`)

A channel for already-geocoded public events (not a map of this site’s headlines). The default filter is market-relevant world events, with a toggle for all qualifying records. The night-earth basemap is a self-hosted, colour-graded NASA Black Marble 2016 raster (attribution on the map). A box poller (`/workspace/event-intelligence-poller`, started with `run.sh`) reads USGS earthquake feeds and GDELT Events 2.0 exports and PATCHes one snapshot into the Site Data collection `event_feed`. Coordinates are only those supplied by the sources.

## Ad click totals

The compact 推广 row (Derouter, GMGN, Binance) records clicks in the Site Data collection `ad_clicks`. Each browser keeps one record per ad and PATCHes it on later clicks, so this does not create a new record for every click. Counts are shown only on the password-protected admin site. Records do not store IP addresses, user-agent strings, or visitor ids. `/admin` on this public site must stay 404.

## Search discovery

Public discovery files (do not add the password-protected admin site here):

- https://polite-lotus-yhf8.here.now/robots.txt
- https://polite-lotus-yhf8.here.now/sitemap.xml
- https://polite-lotus-yhf8.here.now/llms.txt

Language is switched in the UI or with `?lang=` on the same URL. Live headlines are loaded in the browser; the homepage HTML includes titles, descriptions, and structured data for crawlers.
