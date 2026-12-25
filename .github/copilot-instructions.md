# KidsGames development

- This is a React + TypeScript + Vite progressive web app deployed to GitHub Pages.
- Use Node from `.nvmrc` and `npm ci`. Run `npm run check` before submitting changes.
- Browser tests require `npx playwright install --with-deps chromium`. Build before
  running `npm test` directly; tests serve the production build.
- Keep TypeScript strict, components accessible, and changes focused.
- Keep games kid-friendly. Do not add analytics, advertising, personal-data
  collection, or external services without an explicit requirement.
- The deployed base path is `/KidsGames/`. Use `import.meta.env.BASE_URL` for public
  assets; never assume the site is hosted at `/`.
- Keep the app usable offline after its initial online load. The PWA plugin
  generates the service worker; do not hand-edit generated files.
- GitHub Pages is static hosting. Do not introduce server-only APIs or history
  routing that needs server rewrites; prefer hash routing if routing is needed.
- Add focused tests for new game behavior and preserve the offline browser test.
- Never commit credentials, `node_modules`, build output, or test reports.
- Update the README when development commands or deployment requirements change.
