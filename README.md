<div align="center">

# Forma

**Build sites, games and apps with AI, right in your browser.**
Bring your own API keys. No accounts, no tracking, no middleman.

[![CI](https://github.com/qlemsy/forma/actions/workflows/ci.yml/badge.svg)](https://github.com/qlemsy/forma/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-6aa84f)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-149eca)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
[![Stars](https://img.shields.io/github/stars/qlemsy/forma?style=flat&color=e3b341)](https://github.com/qlemsy/forma/stargazers)

[Quick start](#-quick-start) · [Features](#-what-you-can-do) · [Privacy](#-your-keys-and-data) · [Report a bug](https://github.com/qlemsy/forma/issues)

![Forma home screen](docs/screenshots/home.png)

</div>

## ✨ What you can do

| | |
| --- | --- |
| 💬 **Chat** | Anthropic, OpenAI, Google, DeepSeek, Groq, Mistral, xAI and OpenRouter in one place. Free-tier models are marked |
| 🛠 **Build** | Games, sites and apps with a live preview, then a ZIP download or a GitHub upload |
| 🧊 **3D models** | Text to 3D through fal.ai |
| ⚖️ **Compare** | Two or three models side by side |
| 🎮 **Start fast** | 20 site templates, a script library and 9 small games |
| ⭐ **Favorites** | Keep projects with links, files and your own notes |
| 💰 **Spending** | Token and cost estimates, a session limit and chat compression |

![Games](docs/screenshots/games.png)

## 👩‍💻 Made for programmers

- **Add a project** from a ZIP, a folder or a GitHub repository and ask about it. You choose the files.
- **Run JavaScript** straight from a reply, with a console under the code.
- **Instructions:** describe your stack and habits once, and every message includes them.

### Slash commands

Type `/` for `explain`, `fix`, `review`, `tests`, `refactor`, `optimize`, `types`, `docs`, `commit` and `sql`.

![Slash commands](docs/screenshots/commands.png)

### Built-in tools

JSON with TypeScript types, diff, regex, cURL to `fetch`, JWT, encoding, hashes, UUIDs, timestamps and colors.

![Developer tools](docs/screenshots/tools.png)

### Search everything with Ctrl+K (⌘K)

Sections, tools, chats and scripts. Any chat can be saved as Markdown.

![Search](docs/screenshots/search.png)

## 🚀 Quick start

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
git clone https://github.com/qlemsy/forma.git
cd forma
npm ci
npm run dev        # http://localhost:5173, this computer only
```

```bash
npm run build      # one self-contained file: dist/index.html
npm run typecheck
```

`npm run dev:lan` also makes the development server reachable from other devices on your network, for example to open it on a phone. Use it only on a network you trust.

To point the "Source code" link at your own repository, set `REPO_URL` in `src/lib/site.ts`.

## 🔒 Your keys and data

- There are no accounts, and no Forma server between your browser and the AI service.
- Keys are saved in your browser's `localStorage` and sent only to the service that issued them.
- Keys are **not encrypted** on your device.
- No analytics, ads, tracking scripts or cookies.

The app shows where data goes under **Settings → Privacy and security**. Details and known limits are in [SECURITY.md](SECURITY.md).

![Privacy and security page](docs/screenshots/privacy.png)

## 👋 Author

Made by **Andy** ([qlemsy](https://github.com/qlemsy)), a software and web developer in Europe who creates clean interfaces and open-source tools.

[Telegram](https://t.me/andybtl) · [Bluesky](https://bsky.app/profile/batalandrij.bsky.social) · [Reddit](https://www.reddit.com/user/AndyBtl) · [X](https://x.com/Batyalaan)

## 📄 License

[MIT](LICENSE) for the source code. The cat mascot image (`src/assets/cat.png`) is not covered by the license.

<div align="center">

**If Forma is useful to you, give it a ⭐. It helps others find it.**

</div>
