# Security policy

## Supported versions

Only the live site at [powoftech.github.io](https://powoftech.github.io/) and the latest commit on `main` get security fixes. There are no releases, and older commits and forks are not maintained here.

## Reporting a vulnerability

**Please don't open a public issue, or a pull request, for a security problem.**

Report it privately instead:

1. Use [GitHub's private form](https://github.com/powoftech/powoftech.github.io/security/advisories/new). This is the best way, because the report, the discussion and the fix stay in one place.
2. Without a GitHub account, write to [phuong@powoftech.me](mailto:phuong@powoftech.me) with "Security" in the subject.

Helpful things to include:

- What the problem is, and what someone could do with it
- The steps to reproduce it, or a proof of concept
- The page, file or commit it is in, and the browser if that matters
- Whether you want to be credited, and under which name

## What to expect

One person maintains this project in their spare time, so there is no promised deadline. I answer as soon as I can, tell you whether I can confirm the problem, and let you know when it is fixed. Please give me a fair chance to fix it before you write about it in public. There is no bug bounty.

## Scope

In scope:

- The code in this repository, and the site built from it
- The GitHub Actions workflows, and what they publish to GitHub Pages and the `banner` branch
- Personal data of visitors going anywhere other than the [privacy section of the README](README.md#privacy) says

Out of scope:

- The services the site relies on: GitHub, Formspree, GeoJS and Open-Meteo. Please report problems in those to them.
- Vulnerabilities in dependencies that don't affect this site. Dependabot already watches for those.
- The address of the postcard form in the source code. It has to be public for the form to work.

Please test on your own copy, not on the live site. Don't flood the postcard form or the services above, and don't access other people's data.
