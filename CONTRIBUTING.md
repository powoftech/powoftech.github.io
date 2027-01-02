# Contributing

Thank you for taking the time to help. This is a personal website, maintained by one person, so some things are open to everyone and some are not. Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

## What is welcome

| Contribution                                     | How                                                               |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| Fixes for bugs, accessibility, performance, docs | Open a pull request                                               |
| New features and design changes                  | [Open an issue][issues] first, before writing any code            |
| Security problems                                | Report them privately, as described in [SECURITY.md](SECURITY.md) |
| My name, biography, links and contact details    | Not open to changes, but do tell me if something is wrong         |

Before you open an issue, please look for [one that exists already][issues].

## Set up

Install [Vite+](https://viteplus.dev/guide/), which provides the `vp` command. Fork the repository, clone your fork, and then:

```sh
vp install
vp dev
```

The checks on GitHub use Node.js 26 and the pnpm version set in `package.json`. Without a global `vp`, install with `pnpm install` and put `pnpm exec` in front of the commands below.

## Make a change

1. Create a branch from `main`.
2. Make the change. Keep it to one topic, and add or update tests for anything with logic in it. Tests sit next to the code, as in `time.ts` and `time.test.ts`.
3. Run the [checks](#checks).
4. Commit with a message in the style of [Conventional Commits](https://www.conventionalcommits.org/), such as `fix(sky): keep the moon above the horizon` or `docs: correct the setup steps`. A hook formats and checks the staged files.
5. Open a pull request against `main`. Say what changed and why, and add screenshots if it can be seen.

The same checks run on every pull request. Reviews are done in spare time, so an answer can take a while.

## Checks

Always run these:

```sh
vp check
vp test
vp run build
```

`vp check` formats, lints and checks types. Add `--fix` to let it repair what it can.

If you changed how the page looks, moves or loads, run the audits too. They need browsers, which are installed once, and the preview server running in another terminal:

```sh
vp exec playwright install chromium webkit
vp preview
```

```sh
vp run audit:browser
vp run audit:performance
```

- **Browser.** Needs a graphics card, because the animated sky doesn't start without one. Time, visitors and weather are made up, and nothing is sent anywhere. Name a part to run only that one: `flows`, `sideways`, `numbers`, `marker`, `travel`, `contacts`, `reading` or `moments`. For `numbers`, `marker`, `travel` and `contacts` you can also name the engine, as in `vp run audit:browser contacts webkit`.
- **Performance.** Run it on its own, with nothing else going on. It measures the site without a graphics card. Add `gpu` to measure the animated sky.

Reports and screenshots go to `artifacts`, which git ignores.

## Where things are

| To change                                            | Edit                           |
| ---------------------------------------------------- | ------------------------------ |
| Name, username, email, links, city and postcard form | `src/content/profile.ts`       |
| Fixed text                                           | `src/content/copy.ts`          |
| The words about the weather                          | `src/features/sky/describe.ts` |
| The numbers, their units and which ones are shown    | `src/features/sky/measures.ts` |
| Sky colors                                           | `src/features/sky/palette.ts`  |
| Every other color, and how it follows the sky        | `src/features/sky/theme.ts`    |
| Type and spacing                                     | `src/styles/tokens.css`        |
| Title, description and structured data               | `index.html`                   |

Postcards go to the form in `postcardForm`. The email address they end up at is set in [Formspree](https://formspree.io/), whose free plan passes on 50 a month. The form has to work without a captcha.

Every address needs the username in it, because that is what lines them up. The text on the sky and the page has to stay readable at every hour, and tests check its contrast.

### Changing the name

The name is set in a font that holds only its own letters. After changing it in `profile.ts` and `index.html`:

1. Run `vpx ./scripts/subset-name-font.ts` to make a new font, and the outline for the banner.
2. Update both values of `--name-width` in `src/components/organisms/SkyHero.css`. Each is the width of the longest line, from the first edge to the last, divided by the font size. The first is for the name on one line, and the second for one word on each line.
3. Remake the [pictures](#remaking-the-pictures).

### Moving to another city

1. Change `location` in `profile.ts`, and the city in `index.html`. The offset from UTC is fixed, so a city with daylight saving time needs more than that.
2. Draw the new skyline for the stamp in `src/components/atoms/Skyline.tsx`, and a tiny one for the browser's tab in `src/features/sky/tabIcon.ts`.
3. Remake the [pictures](#remaking-the-pictures).

### Remaking the pictures

After a build, with the preview server running:

```sh
vp run og-image
vp run icons
```

The first retakes the picture for link previews, and the second remakes the icon files.

## The banner

`.github/workflows/banner.yml` draws the top of the page as an SVG every hour, in light and dark, and puts both on the `banner` branch. `vp run banner` draws them into `artifacts/banner`.

To show it in the README of a GitHub profile:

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

Keep the last line, because Open-Meteo's license requires the credit.

GitHub only runs the schedule from `main`, sometimes late, and turns it off after 60 days without activity in the repository. It can be turned on again under Actions.

## License

The project is under the [GNU General Public License](LICENSE), version 3 or later. By contributing, you agree that your contribution is under the same license, and confirm that you have the right to submit it.

[issues]: https://github.com/powoftech/powoftech.github.io/issues
