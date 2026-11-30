# I'm Vulnerable

A tiny website for sending someone a song and a few words you can't say out loud.

Write a message, optionally attach a Spotify or YouTube link, and it appears on the Browse page where the person you wrote to can find it by searching their name.

## Features

- **Send a message**, with or without a song
- **Spotify and YouTube links** load as an embedded player, with a live preview before you send
- **Anonymous option**, so the sender's name is hidden
- **Browse and search** by recipient name (accent-insensitive, so "jose" finds "José")
- **Reads, likes and share links** on every message
- **History** of what you sent from your device, with Archive and Make private options (press and hold a message, or tap the ⋯ button)
- **Handwriting-style messages** on dark cards, with light and dark mode support

## How it works

The whole site is a single file, `index.html`. There is no build step and no dependencies.

Messages are saved in your browser's `localStorage`, so the site works on its own, but each visitor only sees messages stored on their own device. To make a real public feed that everyone shares, replace `loadAll()`, `saveOne()` and `patchOne()` in the script with calls to a backend such as Firebase, Supabase or your own API. The spots to change are marked with `// <- swap for fetch(...)` comments.

## Run it locally

Open `index.html` in a browser.

YouTube players only work when the page is served from a web address (`https://` or `http://localhost`). Opened as a local file, YouTube shows "Error 153". Spotify still works. To test YouTube locally, run a simple server in the project folder:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy

The site is hosted on [Vercel](https://vercel.com) and deploys automatically whenever changes are committed to the `main` branch. [Vercel Speed Insights](https://vercel.com/docs/speed-insights) is enabled through the two script tags in the `<head>` of `index.html`.

To host it elsewhere, upload `index.html` to any static host.

## Project structure

```
index.html   the entire site (HTML, CSS and JavaScript)
README.md    this file
```

## Notes

- Messages are public. Don't share private info like phone numbers or addresses.
- Be kind.

## Credits

Big thanks to Kai, and to Bao, Syd, Charm and Ceinna.