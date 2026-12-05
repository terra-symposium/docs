# Docs site

## Overview

This site turns Markdown files in `docs/` into a static documentation website. No application code is required.

- **Features:** Publish a static site directly from Markdown files.
- **Limitations:** Browser editing needs integration; CI builds but doesn't deploy.

## Configuration

### Usage

Start the Docs site and open it in your browser:

```sh
pnpm run docs
```

Then:

- Replace `docs/index.md` with your home page.
- Add pages in folders under `docs/`; filenames become URLs.
- Set the title and description in `package.json` under `docs`.

## Development

### Deployment

Run `pnpm run build` and publish `dist/docs/` with a static web host. The included GitHub Actions workflow checks that the site builds; it does not deploy it.

The starter's error reporting URL points to a local placeholder. Set `docs.errorReporting.endpoint` to your own receiver if you want error reports.

For syntax and authoring guidance, see the [Terra Docs documentation](https://github.com/Terra-Symposium/docs). Browser editing and access controls require a separate host integration.
