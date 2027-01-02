# powoftech.github.io

<a href="https://powoftech.github.io/">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="https://raw.githubusercontent.com/powoftech/powoftech.github.io/banner/dark.svg"
    />
    <img
      src="https://raw.githubusercontent.com/powoftech/powoftech.github.io/banner/light.svg"
      alt="Phuong Dang, under the sky over Ho Chi Minh City as it is right now. Go to the website."
      width="100%"
    />
  </picture>
</a>

Phuong Dang's personal website: who I am, where I am, and every way to get in touch. See it at [powoftech.github.io](https://powoftech.github.io/).

The backdrop is the live sky over Ho Chi Minh City. The sun, moon and stars are where they really are, and the clouds, rain and snow are the actual weather.

- **Two skies.** Visitors from elsewhere see their own sky beside it, with their own time and weather.
- **Weather you can touch.** Press a number, such as the temperature or the UV index, and both skies act it out.
- **Time travel.** Pick an hour, and the sun, the stars and the colors of the page go there.
- **Postcards.** The contact links turn into a postcard to write on, sign and send.

Built with React, TypeScript, [Vite+](https://viteplus.dev/) and plain CSS, and prerendered to static HTML. The colors come from Pantone's 2027 "A Place in Space" palette.

## Getting started

You need [Vite+](https://viteplus.dev/guide/), which provides the `vp` command.

```sh
git clone https://github.com/powoftech/powoftech.github.io.git
cd powoftech.github.io
vp install
vp dev
```

To build the site into `dist` and look at the result:

```sh
vp run build
vp preview
```

[CONTRIBUTING.md](CONTRIBUTING.md) covers the checks, and where to change the name, city, colors and everything else.

## Deployment

`.github/workflows/deploy.yml` checks, builds and deploys the site to GitHub Pages after every push to `main`. In the repository settings, **GitHub Actions** must be the Pages source.

## Privacy

There are no cookies or analytics. Two services are asked without a prompt, so both see the visitor's IP address:

- [GeoJS](https://www.geojs.io/) guesses the visitor's city from that address. It says it keeps no access logs. The guess stays in session storage until the tab is closed.
- [Open-Meteo](https://open-meteo.com/) is asked for the weather and air quality in Ho Chi Minh City and around the visitor's city, with coordinates rounded to about 11 km, from yesterday to tomorrow. Its answers stay in session storage and are used for 15 minutes.

Neither gets a referrer or anything else about the visitor, and the page works without them.

A postcard stays on the page until the visitor presses "Send postcard". The message, and the name and email address if given, then go to [Formspree](https://formspree.io/legal/privacy-policy/), which also sees the visitor's IP address, keeps the postcard, and passes it on by email. The guessed city is never sent along. The page itself stores none of it, and the footer tells visitors about all three services.

## Contributing

Bug reports and fixes are welcome, and ideas start with an issue. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and the [code of conduct](CODE_OF_CONDUCT.md), which applies to everyone here.

Found a security problem? Please report it privately, as described in [SECURITY.md](SECURITY.md).

## Credits

- Weather: [Open-Meteo](https://open-meteo.com/), CC BY 4.0. Its free service is for non-commercial sites, and its license requires the credit in the footer.
- Air quality: [Copernicus Atmosphere Monitoring Service](https://atmosphere.copernicus.eu/), by way of Open-Meteo
- Visitor's city: [GeoJS](https://www.geojs.io/), with GeoLite data from MaxMind
- Icons: [Font Awesome Free 7](https://fontawesome.com/), CC BY 4.0
- Typeface of the name, and of the rest where San Francisco isn't available: [Inter](https://rsms.me/inter/), OFL 1.1
- Sun and moon positions: [SunCalc](https://github.com/mourner/suncalc), BSD
- Stars: Yale Bright Star Catalogue via [YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog), MIT

## License

Copyright (C) 2026-2027 Phuong Dang

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the [GNU General Public License](LICENSE) for more details.

The material under [Credits](#credits) keeps its own licenses.

The license covers the code, not who I am. My name, contact details and accounts are not offered for reuse. If you build your own site from this one, replace them with yours, along with the link preview image and the postcard form in `src/content/profile.ts`. Otherwise your visitors' postcards come to me.
