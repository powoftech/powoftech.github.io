# powoftech.github.io

Phuong Dang's personal website: who I am, where I am, and every way to get in touch.

The backdrop is the live sky over Ho Chi Minh City. The sun, moon and stars are where they really are, the clouds, rain and snow are the actual weather, and the colors come from Pantone's 2027 "A Place in Space" palette, built around Aqua Splash.

Visitors from elsewhere see their own sky beside it, with their own time and weather, and the two meet in the middle of the name. Touch a number and both skies act it out: the letters fill like a thermometer, rain or snow falls, dust hangs in polluted air, and the sun gets one ring of light for each point of the UV index. Its line for the day appears too. Point at an hour to read it, or press it, and time runs there: the sun sets, the stars come out, and the page takes on the colors of that hour. Both skies show the same moment, so 9 PM in one is 9 AM in the other.

Below the sky, every address has the same word in it, so that word stands in one column in the colors of the sky. A stamp with the city's skyline under its live sky turns the addresses into a postcard to write on, sign and send. Its postmark lands once it is on its way.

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
pnpm exec playwright install chromium webkit
vp run audit:browser
vp run audit:performance
```

The browser audit freezes the clock and uses made-up visitors and weather, so results don't depend on the time or the network, and nothing is sent anywhere: a made-up Formspree takes the postcards. Name a part to run only that one: `flows`, `sideways`, `numbers`, `marker`, `travel`, `contacts`, `reading` or `moments`, as in `vp run audit:browser flows`. The numbers, the marker on the line of the day, the way to another hour, the contacts, and phones on their side are also checked in WebKit, Safari's engine, which is behind the other browsers on an iPhone as well. `vp run audit:browser contacts webkit` checks them in that one only, or in `chromium`, which works for `numbers`, `marker` and `travel` too. It needs a graphics card, because the animated sky doesn't start without one.

Run the performance audit on its own. It measures the site without a graphics card, as PageSpeed Insights does; add `gpu` to measure the animated sky. Each device is measured twice, once with one sky and once with two. Reports and screenshots go to the ignored `artifacts` directory.

## Edit the site

- Name, username, email, social links and location: `src/content/profile.ts`. Every address needs the username in it, because that is what lines them up.
- Where postcards go: `postcardForm` in `src/content/profile.ts`. The email address they end up at is set in Formspree.
- Fixed text: `src/content/copy.ts`
- The words about the weather: `src/features/sky/describe.ts`
- The numbers, their units, what they are called when they are high or low, and how strongly the sky acts them out: `src/features/sky/measures.ts`. There are six, and `shownMeasures` has the four on the page, in order. Wind, which bends the letters, and humidity, which brings mist, are ready to be put back.
- Sky colors: `src/features/sky/palette.ts`
- Every other color, and how it follows the sky: `src/features/sky/theme.ts`
- Type and spacing: `src/styles/tokens.css`

Changed the name? It is set in a font that holds only its own letters, so that it spans the screen exactly on every device. Run `vpx ./scripts/subset-name-font.ts` to make a new one, and the outline of the name for the banner, then update `--name-width` in `SkyHero.css`: the width of the letters, from the first edge to the last, divided by their font size.

Moving city? Change `location` in `profile.ts`. The offset is fixed, so a city with daylight saving time needs more than that. Then draw the new skyline for the stamp in `Skyline.tsx`, and a tiny one for the browser's tab in `tabIcon.ts`, and update the city in `index.html`. After a build, with the preview server running, `vp run og-image` retakes the picture used in link previews, and `vp run icons` remakes the icon files.

## How the sky works

1. `boot.ts` runs inline in `<head>` and colors the city's sky, and the page to match, before the first paint.
2. `useSkies.ts` keeps the time and weather in the city, and finds out where the visitor is once the page is idle. Within 50 km there is only one sky. The same goes for an answer that is only good for a country, or no answer at all.
3. Each sky becomes a set of CSS variables on its own layers. The page below gets those of the city's sky as well. CSS draws the gradient, the sun, and the name standing on the horizon in front of it. This alone is a complete sky. Places in it are fractions of a box that ends at the horizon; see `projection.ts`.
4. One more variable, `--seam`, says where one sky ends and the other begins. Every layer is cut there, including the letters.
5. A small WebGL renderer adds stars, moon, clouds, wind, rain, snow and dust once the page is idle, both skies on one canvas. It is skipped without a graphics card, steps down on slow devices, and holds still when reduced motion is on.
6. `useExploring.ts` knows which number, moment and side the visitor is looking into. A mouse reads the hours it passes, and a click or a tap pins one, until the label in the sky or the number itself is pressed. A finger only ever taps, so that it can always scroll the page. On the other side the same moment can be yesterday or tomorrow, which is why the forecasts cover three days.
7. `useTimeTravel.ts` says which moment the skies show. When one is pinned or let go of, it goes there within two to three seconds, frame by frame, and both skies are worked out for every moment in between. With reduced motion it is there at once. On the way, only the layers of the sky are styled again. The rest of the page and the tab's icon follow at the end, because all of it together is too much for a slow phone.
8. `DayLine.tsx` draws the day of a number, fainter up to now. Its marker is a thin line with the label at the top, and a dot where it meets the day. `useRolling.ts` rolls it along to another moment, with the same loop that moves time (`useChase.ts`), so that dot and sun arrive together. In motion, or held by a mouse, the dot is a drop of glass that magnifies the line. Browsers can't all bend what is behind an element, so both lines have a gap there, and the drop draws a larger copy.
9. `tabIcon.ts` draws the postcard's stamp for the browser's tab, under the city's sky, and keeps up with it in the background. It is a drawing of its own, because the real stamp is too fine for 16 pixels. Search results, phones and old browsers get files instead, which always show noon.

Sky text is always pure black or white, whichever is easier to read. White letters would vanish on the white sun, so inside the disc they take the color of the sky. The rest of the page takes its hue from the sky, and its lightness from what stays readable. Tests check the contrast of the sky's text at every height of the sun, which covers any place and season, and of the page's text throughout the day. Both in light and dark, under clear and cloudy skies.

## Phones on their side

They are wide enough for the large layout and far too short for it, so they get their own: `(width >= 35rem) and (height <= 30rem)`, in each stylesheet that differs there. The place and the numbers share a row, the addresses fit on one screen, and the postcard is flatter. The name gets smaller only if the line of the day would have no room above it; see `--name-room` in `SkyHero.css`.

The page covers the background of `<body>`, but browsers use that color around the page: Safari for its toolbar, and Chrome on iPhones for the strip beside the page. It is the color of the sky's top until the contacts are up.

## How the contacts work

`Contacts.css` holds two layouts of the same five links: large in the open, and small on a card. Swapping them only changes an attribute. `useGlide.ts` measures the parts before and after, and lets them move from one place to the other, from wherever they are if a swap is turned around halfway. Until the last one has arrived, the section has `data-gliding`, which keeps the copy button out of sight.

With the addresses, the page is shorter on a phone. It then goes to its new place at once, and the edge of the sheet and its handle glide along with the parts. Otherwise some would set off from past the end of the page and make it longer again, because iPhones don't move a page that has become shorter. The checks imitate that.

Until the visitor does anything, the sheet breathes to show that there is something below. `App.css` has the breath, and `useRest.ts` ends it with the first scroll, press or key, without a jump.

Every line on the card is a multiple of `--rule`, the distance between the lines for the message, which is why the lines on both halves meet. A field that is being written in lights up its lines instead of getting a ring.

`sendForm.ts` sends the postcard to [Formspree](https://formspree.io/), and only believes that it arrived if Formspree says so. Until then the card is in the air, its fields are locked, and the button shows a spinner, for at least 0.7 seconds. Then the postmark lands, and the card stays locked until the visitor writes another. If not, the message stays on the card, and can go through the visitor's own mail app instead. The free plan passes on 50 a month and holds back the rest. The form has to work without a captcha, because that would be another page.

The addresses arrive as one and are dealt out by scrolling, and the postcard rises out of the sheet, with scroll-driven animations. At the top of the page neither shows, because iPhones also draw the page behind Safari's toolbar. Browsers without such animations show them in place.

## The banner for the GitHub profile

A README can't embed a page, only pictures. So `.github/workflows/banner.yml` draws the top of the page as an SVG every hour, with the sun, the moon, the stars and the weather of that moment, and puts it on the `banner` branch, in light and dark. This goes into the README of `powoftech/powoftech`:

```html
<a href="https://powoftech.github.io/">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="https://raw.githubusercontent.com/powoftech/powoftech.github.io/banner/dark.svg"
    />
    <img
      src="https://raw.githubusercontent.com/powoftech/powoftech.github.io/banner/light.svg"
      alt="Phuong Dang, under the sky over Ho Chi Minh City as it is right now. Go to my website."
      width="100%"
    />
  </picture>
</a>

<sub>Weather from <a href="https://open-meteo.com/">Open-Meteo</a></sub>
```

`banner.ts` draws it from the same colors and positions as the page, and without a browser. `clouds.ts` does on the processor what the shader does on the graphics card, and its clouds go into the SVG as a small PNG. They drift, the stars twinkle and the rain falls with CSS, unless reduced motion is on. `vp run banner` draws both pictures into `artifacts/banner`.

Open-Meteo limits how much one address can ask for, and GitHub's computers share theirs. So the last forecast stays on the branch as well. It is good until the end of the next day, and after that the sky is clear and the banner only says what time it is.

GitHub only runs the schedule from `main`, sometimes late, and turns it off after 60 days without activity in the repository. It can be turned on again under Actions.

## Privacy

There are no cookies or analytics. Two other services are asked without a prompt, so both see the visitor's IP address:

- [GeoJS](https://www.geojs.io/) guesses the visitor's city from that address. It says it keeps no access logs. The guess stays in session storage until the tab is closed.
- [Open-Meteo](https://open-meteo.com/) is asked for the weather and the air quality in Ho Chi Minh City, and around the visitor's city with coordinates rounded to about 11 km, from yesterday to tomorrow. Its answers are kept in session storage and used for 15 minutes.

Neither gets a referrer or anything else about the visitor. The page works without them: one sky without GeoJS, and a clear one without Open-Meteo. The air quality comes from an address of its own, and shows a dash while there is no answer. The footer tells visitors about both.

What someone writes on the postcard, their name and their email address stay on the page until they press "Send postcard". They then go to [Formspree](https://formspree.io/legal/privacy-policy/), which also sees the visitor's IP address, keeps the postcard, and passes it on by email. The footer says so next to the postcard. Name and address are optional, and the guessed city is never sent along. The page itself stores none of it, and it is gone when the tab closes.

Open-Meteo's free service is for non-commercial sites, and its license requires the credit in the footer.

## Deployment

`.github/workflows/deploy.yml` validates and deploys `dist` to GitHub Pages after pushes to `main`. In the repository settings, choose **GitHub Actions** as the Pages source.

## Credits

- Weather: [Open-Meteo](https://open-meteo.com/), CC BY 4.0
- Air quality: [Copernicus Atmosphere Monitoring Service](https://atmosphere.copernicus.eu/), by way of Open-Meteo. Visitors in Europe see the European index, and everyone else the American one.
- Visitor's city: [GeoJS](https://www.geojs.io/), with GeoLite data from MaxMind
- Icons: [Font Awesome Free 7](https://fontawesome.com/), CC BY 4.0
- Typeface where San Francisco isn't available: [Inter](https://rsms.me/inter/), OFL 1.1
- Sun and moon positions: [SunCalc](https://github.com/mourner/suncalc), BSD
- Stars: Yale Bright Star Catalogue via [YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog), MIT
