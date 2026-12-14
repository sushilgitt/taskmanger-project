# TaskFlow

A fast work-management app built with Next.js, React, and TypeScript.

## Requirements

- Node.js 20.9 or newer (22 LTS recommended)
- npm (ships with Node)
- Docker (optional, for container deployment)

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Health check: http://localhost:3000/api/health

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Create an optimized production build |
| `npm start` | Run the production build locally |
| `npm run typecheck` | Check TypeScript types without emitting files |

## Deploy

### Option 1: Vercel (easiest)

1. Push this repo to GitHub.
2. In Vercel, click **Add New Project** and import the repo.
3. Framework preset: Next.js. Leave build settings at their defaults.
4. Add environment variables in the dashboard (see `.env.example`).
5. Deploy. Every push to `main` redeploys automatically.

### Option 2: Docker (any host: AWS, Azure, GCP, a VPS, Render, Railway, Fly.io)

```bash
docker build -t taskflow .
docker run -p 3000:3000 --env-file .env.local taskflow
```

The image runs as a non-root user and includes a health check on `/api/health`.

## Project structure

```
src/app/            App Router pages and layouts
src/app/api/        API route handlers (health check now, more later)
public/             Static assets served from the CDN
Dockerfile          Production container build
next.config.ts      Framework config (standalone output for Docker)
```

## Performance conventions

- Load heavy views with `next/dynamic` so they don't slow the first page.
- Use `next/image` for images and `next/font` for fonts.
- Keep client components small; prefer server components by default.
- Check Lighthouse and the bundle size before merging large features.
