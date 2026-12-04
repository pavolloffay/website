# Website
Pavol's personal web presence.

## Deploy locally
This project uses the [Hugo](https://gohugo.io/) static site generator.

```bash
git clone --recurse-submodules git@github.com:pavolloffay/website.git
hugo server
```

Or using Podman without installing Hugo locally:

```bash
podman run --rm --userns=keep-id --user "$(id -u):$(id -g)" -v "$PWD:/project:Z" -p 1313:1313 ghcr.io/gohugoio/hugo:latest server --bind 0.0.0.0 --cacheDir /tmp/hugo_cache
```

## Build static files (`docs/`)
GitHub Pages serves the generated site from `docs/`:

```bash
hugo --cleanDestinationDir
```

Or with Podman:

```bash
podman run --rm --userns=keep-id --user "$(id -u):$(id -g)" -v "$PWD:/project:Z" ghcr.io/gohugoio/hugo:latest --cleanDestinationDir --cacheDir /tmp/hugo_cache
```

## Updating content
- **YouTube playlist:** Update `youtubePlaylistId` and `youtubePlaylistTitle` under `[params]` in `config.toml`. Newly added or reordered videos on YouTube are automatically synced in the browser via the YouTube IFrame Player API and YouTube oEmbed (no rebuild required).
- **Latest blog posts:** Add entries to the top of `data/posts.toml` (with `title`, `url`, `date`, and optional `source` and `summary`), then rebuild `docs/`.
