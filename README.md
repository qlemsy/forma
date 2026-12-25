# Forma

Chat with AI models, build games and sites, and browse ready-made templates, scripts and games. You use your own API keys, and they stay in your browser.

![Home screen](docs/screenshots/home.png)

## What you can do

- **Chat** with models from Anthropic, OpenAI, Google, DeepSeek, Groq, Mistral, xAI and OpenRouter. Models with a free tier are marked.
- **Build** games, sites and apps with a live preview, then download a ZIP or upload it to GitHub.
- **Make 3D models** through fal.ai.
- **Compare** two or three models side by side.
- **Start** from 20 site templates, a library of scripts and 9 small games.
- **Save projects** to Favorites with a link, files and your own notes.
- **Watch spending** with token and cost estimates, a session limit and chat compression.

![Games](docs/screenshots/games.png)

## For programmers

- **Add a project** from a ZIP, a folder or a GitHub repository and ask about it. You choose the files.
- **Commands:** type `/` for `explain`, `fix`, `review`, `tests`, `refactor`, `optimize`, `types`, `docs`, `commit` and `sql`.
- **Run JavaScript** straight from a reply, with a console under the code.
- **Tools:** JSON (with TypeScript types), diff, regex, cURL to `fetch`, JWT, encoding, hashes, UUIDs, timestamps and colors.
- **Instructions:** describe your stack and habits once in Settings, and every message includes them.
- **Ctrl+K** (⌘K) searches sections, tools, chats and scripts. Any chat can be saved as Markdown.

## Your keys and data

- There are no accounts, and no Forma server between your browser and the AI service.
- Keys are saved in your browser's `localStorage` and sent only to the service that issued them.
- Keys are **not encrypted** on your device.
- No analytics, ads, tracking scripts or cookies.

The app shows the full list of where data goes under **Settings → Privacy and security**. Details and known limits are in [SECURITY.md](SECURITY.md).

![Privacy and security page](docs/screenshots/privacy.png)

## Run it yourself

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
npm ci
npm run dev        # http://localhost:5173, this computer only
npm run build      # one self-contained file: dist/index.html
npm run typecheck
```

`npm run dev:lan` also makes the development server reachable from other devices on your network, for example to open it on a phone. Use it only on a network you trust.

To show a "Source code" link on the site, set `REPO_URL` in `src/lib/site.ts`.

## Author

Made by **Andy** ([qlemsy](https://github.com/qlemsy)), a software and web developer in Europe who creates clean interfaces and open-source tools.

- Telegram: [@andybtl](https://t.me/andybtl)
- Bluesky: [batalandrij.bsky.social](https://bsky.app/profile/batalandrij.bsky.social)
- Reddit: [u/AndyBtl](https://www.reddit.com/user/AndyBtl)
- X: [@Batyalaan](https://x.com/Batyalaan)

## License

[MIT](LICENSE) for the source code. The cat mascot image (`src/assets/cat.png`) is not covered by the license.
