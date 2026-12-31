# powoftech.github.io

Phuong Dang's personal website: who I am, where I am, and every way to get in touch.

The backdrop is the live sky over Ho Chi Minh City. The sun, moon and stars are where they really are, the clouds and rain are the city's actual weather, and the colors come from Pantone's 2027 "A Place in Space" palette, built around Aqua Splash. Drag the sun to see any other time today.

Visitors in another time zone get a second, smaller sun: their own time of day, on the same path. For them the page opens under the sky of their own hour and plays from there to the one over the city.

Built with React, TypeScript, Vite+ and plain CSS, and prerendered to static HTML.

## Run locally

```sh
vp install
vp dev
```

## Validate and build

```sh
vp check
vp test
vp run build
vp preview
```

`vp run build` builds the client, builds a server bundle, and prerenders the page into `dist/index.html`.

With the preview server running, browser and Lighthouse audits are available:

```sh
pnpm exec playwright install chromium
vp run audit:browser
vp run audit:performance
```

The browser audit freezes the clock and uses made-up weather, so results don't depend on the time or the network. Name a part to run only that one: `flows`, `reading` or `moments`, as in `vp run audit:browser flows`. It needs a graphics card, because the animated sky doesn't start without one.

Run the performance audit on its own. It measures the site without a graphics card, as PageSpeed Insights does; add `gpu` to measure the animated sky. Each device is measured twice, once for a visitor on the city's time and once for one from elsewhere. Reports and screenshots go to the ignored `artifacts` directory.

## Edit the site

- Name, email, social links and location: `src/content/profile.ts`
- Fixed text: `src/content/copy.ts`
- The sentence under the name: `src/features/sky/describe.ts`
- Sky colors: `src/features/sky/palette.ts`
- Every other color, and how it follows the sky: `src/features/sky/theme.ts`
- Type and spacing: `src/styles/tokens.css`

Changed the name? It is set in a font that holds only its own letters, so that it spans the screen exactly on every device. Run `vpx ./scripts/subset-name-font.ts` to make a new one, then update `--name-width` in `SkyHero.css`: the width of the letters, from the first edge to the last, divided by their font size.

Moving city? Change `location` in `profile.ts`. The offset is fixed, so a city with daylight saving time needs more than that. Then update the city in `index.html` and run `vp run og-image` with the preview server running, to retake the picture used in link previews.

## How the sky works

1. `boot.ts` runs inline in `<head>` and colors the sky, and the page to match, before the first paint. It also picks how the page opens; see `opening.ts`.
2. `useSky.ts` keeps the time, weather and chosen moment, and publishes each moment as CSS variables.
3. CSS draws the gradient, the sun, and the name standing on the horizon in front of it. This alone is a complete sky. Places in it are fractions of a box that ends at the horizon; see `projection.ts`.
4. A small WebGL renderer adds stars, moon, clouds and rain once the page is idle. It is skipped without a graphics card, steps down on slow devices, and holds still when reduced motion is on.

Sky text is always pure black or white, whichever is easier to read. White letters would vanish on the white sun, so inside the disc they take the color of the sky. The rest of the page takes its hue from the sky, and its lightness from what stays readable. Tests check the contrast of both every ten minutes of the day, in light and dark, under clear and cloudy skies.

## Privacy

There are no cookies or analytics. The visitor's time zone comes from the browser's own clock, without a permission prompt, and never leaves the page. Each visit asks [Open-Meteo](https://open-meteo.com/) for the city's weather, so Open-Meteo sees the visitor's IP address. The answer is kept in session storage for 15 minutes. If the request fails, the sky is shown clear.

Open-Meteo's free service is for non-commercial sites, and its license requires the credit in the footer.

## Deployment

`.github/workflows/deploy.yml` validates and deploys `dist` to GitHub Pages after pushes to `main`. In the repository settings, choose **GitHub Actions** as the Pages source.

## Credits

- Weather: [Open-Meteo](https://open-meteo.com/), CC BY 4.0
- Icons: [Font Awesome Free 7](https://fontawesome.com/), CC BY 4.0
- Typeface where San Francisco isn't available: [Inter](https://rsms.me/inter/), OFL 1.1
- Sun and moon positions: [SunCalc](https://github.com/mourner/suncalc), BSD
- Stars: Yale Bright Star Catalogue via [YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog), MIT
