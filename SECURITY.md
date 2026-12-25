# 🔒 Security

Forma has no accounts and no server of its own. Your keys stay in your browser and go only to the service that issued them.

**Contents:** [Report a problem](#-report-a-problem) · [Data flow](#-how-keys-and-data-are-handled) · [Known limits](#-known-limits) · [Stay safe](#-stay-safe)

## 🐞 Report a problem

Please do not open a public issue for a security problem. Use **Security → Report a vulnerability** on this repository to send a private report. Include what you did, what happened and which browser you used.

## 🔑 How keys and data are handled

| Action | What happens |
| --- | --- |
| Send a message | Chat, attached files and model name go from your browser to the provider you picked |
| Add a project from a ZIP or folder | Files are read in the browser. The ones you pick go to the provider with your message |
| Add a project from GitHub | The browser asks `api.github.com` (with your token, if saved) and downloads files from GitHub |
| Use the Tools section | Works in the browser and sends nothing by itself. **Ask AI** only fills in the message box |
| Test a key | The key goes to the service that issued it |
| Make a 3D model | Description and fal key go to fal.ai |
| Upload to GitHub | Project files and token go to `api.github.com` |
| Save a project | Stays in your browser |
| See template previews | Photos and fonts load from Unsplash and Google Fonts |
| Open a 3D viewer | The viewer script loads from jsDelivr |

## ⚠️ Known limits

- API keys and GitHub tokens are stored unencrypted in `localStorage`. Another person using the same browser profile, or a browser extension with access to the page, can read them. Use a separate key with a spending limit.
- Previews and the **Run** button execute generated, published or pasted code in a sandboxed frame without access to the app's storage. That code can still make network requests.
- Key detection when adding a project, and key hiding in **cURL to fetch**, recognise common formats only. Check what you send.
- If you open the built file straight from disk (`file://`), some browsers let other local HTML files share its storage. Serve it over HTTP(S) if you open untrusted files on the same computer.
- Uploading to a private repository needs a classic GitHub token with the `repo` scope, which covers all your repositories. For a public repository `public_repo` is enough. Delete the token when you no longer need it.
- `npm run dev:lan` exposes the development server to your network. Do not use it on public Wi-Fi.

## ✅ Stay safe

- Make a separate API key for Forma and set a spending limit in the provider's dashboard.
- Delete keys and tokens you no longer use.
- Read code from AI or other people before running it outside the sandbox.
- Do not send passwords or other secrets in a chat.
