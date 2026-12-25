# KidsGames

A React + TypeScript + Vite starter for kid-friendly games, with an installable
PWA and offline app-shell caching. The initial screen is a placeholder; games
can be developed incrementally with GitHub Copilot cloud agent.

## Develop

Use Node 24 (see [.nvmrc](./.nvmrc)):

```sh
npm ci
npm run dev
```

Open the printed URL at `/KidsGames/`. The service worker is enabled only in the
production build, avoiding stale caches during development.

```sh
npx playwright install --with-deps chromium
npm run check
```

`check` runs linting, TypeScript checking, the production build, and Chromium
browser tests, including an offline reload at the Pages base path.
The initial dependency audit reports four moderate advisories in the PWA build
tool's transitive development dependencies (`glob`/`minimatch`); no production
dependencies are affected. Avoid `npm audit fix --force`, which currently
recommends a breaking PWA-plugin downgrade. Recheck upstream fixes before
updating the toolchain.
To preview locally, run `npm run build` then `npm run preview` and open
`http://localhost:4173/KidsGames/`. After the first online load completes, the
app can reload offline. Installation is available through supported browsers'
install/share menus; HTTPS is required outside localhost.

## GitHub Pages

The [deployment workflow](./.github/workflows/deploy-pages.yml) validates and
publishes `dist` on pushes to `main` or manual runs. Pull requests are checked by
[CI](./.github/workflows/ci.yml) and are not deployed.

One-time repository setup by an administrator:

1. Enable GitHub Actions and allow the official `actions/*` actions.
2. In **Settings > Pages > Build and deployment**, select **GitHub Actions**.
3. Confirm the `github-pages` environment permits deployments from `main`.
4. Push to `main` or manually run **Deploy GitHub Pages**.

Expected URL: <https://orenshir.github.io/KidsGames/>.
This repository is private: GitHub Pages requires a plan supporting Pages for
private repositories. A published Pages site may be public even when its source
repository is private. Do not publish secrets or private information.
The initialization credentials could not enable Pages (HTTP 403), so the
administrator must complete the settings above before deployment can succeed.

The Vite base, manifest start URL, and service-worker scope are `/KidsGames/`.
Update all three and the browser-test base URL if the repository is renamed or
a custom domain changes the hosting path. Use hash routing for future game
navigation rather than relying on server-side rewrites.

## GitHub Copilot cloud agent

[Repository instructions](./.github/copilot-instructions.md) describe commands,
accessibility, child-friendly content, static hosting, and offline constraints.
[Copilot setup steps](./.github/workflows/copilot-setup-steps.yml) install Node,
locked dependencies, and Chromium when the agent runs on GitHub Actions.
This workflow must be on the default branch (`main`). Cloud sandbox sessions do
not use this workflow; they should follow the installation commands above.

Enable Copilot cloud agent access for this repository in your GitHub Copilot
settings if needed, then assign a focused issue to Copilot. Review its pull
request and require CI to pass before merging. Agent entitlement, repository
access, and branch protection are managed in GitHub settings, not by these files.