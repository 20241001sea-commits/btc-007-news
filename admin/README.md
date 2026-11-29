This folder is the private analytics admin. It lives in this repo for source
control only. Never publish it to https://polite-lotus-yhf8.here.now/ (the
public news site). It is its own password-protected here.now Site.

# BTC-007 News — private analytics / 后台

Owner-only traffic dashboard for the live site
https://polite-lotus-yhf8.here.now/

Data comes from here.now built-in Site analytics. This project does not
record raw visitor IPs and must not include API keys, claim tokens, or
the site password.

Publish this folder as its own here.now Site (do not publish it as part of
the public news site). After the first publish, password-protect the whole
Site via the metadata API. The API credential is injected server-side
through an account variable referenced in `.herenow/proxy.json`.
