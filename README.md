# CourseLangChain-frontend

The web interface of the NCCU course assistant: chat on the left to search and
plan courses, the timetable and the preference list on the right. The backend is
[CourseLangChain](https://github.com/NCCU-AI-SYSTEM/CourseLangChain); this repo
is the frontend only.

Vue 3, TypeScript, Vite, Tailwind CSS, daisyUI. Needs Node.js 20; corepack ships
with Node up to 24, and Node 25 or later needs `npm install -g corepack` first.

```sh
corepack enable   # use the pnpm version in package.json's packageManager
pnpm install
pnpm dev          # http://localhost:3000, /api goes to the backend at http://localhost:8000
pnpm build        # type check, then build into dist/
pnpm test         # logic tests
```

Features, layout, the backend API it calls, deployment and known issues are in
[docs/README.md](docs/README.md) (in Chinese).
