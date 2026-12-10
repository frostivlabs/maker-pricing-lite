# Maker Pricing Lite

A free, offline pricing and profit calculator for handmade sellers. Enter what a product costs you to make, and it shows the price that reaches your target profit margin and hourly wage after marketplace fees.

It is one HTML file. No install, no account, no network calls. Your numbers stay in your browser tab.

![status](https://github.com/frostivlabs/maker-pricing-lite/actions/workflows/ci.yml/badge.svg)

## Try it

Download `index.html` and open it in any browser.

## What it calculates

- Cost to make one item: materials (quantity times cost each), your time at your hourly wage, packaging, overhead
- Fees on a sale, including shipping the buyer pays
- The price that hits your target margin, or your hourly goal, whichever is higher
- Profit per sale and effective pay per hour, after paying yourself the wage you entered
- Pretty price endings (.99, .95, whole dollar)

The free version prices one product at a time for Etsy (approximate 9.5% + $0.45) and cash sales. Nothing is saved.

## Free vs full

| | Free (this repo) | Full |
| --- | --- | --- |
| Price a product | yes | yes |
| Etsy and cash | yes | yes |
| Shopify, Amazon Handmade, craft fair fee profiles | no | yes, editable |
| Product library saved on your device | no | yes |
| Batch costing (split setup cost across a batch) | no | yes |
| CSV import and export, printable price sheet | no | yes |

The full version is a one-time purchase, no subscription: [frostiv-labs.pages.dev](https://frostiv-labs.pages.dev).

## Fees are approximate

Marketplaces change their fees. The Etsy rate here is a rough combined figure and monthly plan fees are not included. Check your own fee page. This is a calculator, not tax or accounting advice.

## Develop

```
npm test        # unit tests (Node 20+, no dependencies)
npm run build   # regenerates index.html from src/
```

`src/core.cjs` holds the math, `src/template.html` the interface. Do not edit `index.html` by hand; CI fails if it differs from the build.

## License

MIT. See `LICENSE`.
