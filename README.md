# Rotary Club of Zamboanga City West Website

A modern, production-ready website for the Rotary Club of Zamboanga City West built with React Router 7 and integrated with Contentful CMS for dynamic content management.

## Features

- 🚀 **Prerendered pages** with React Router 7, served as static assets from Cloudflare
- ⚡️ Hot Module Replacement (HMR) for development
- 📦 Asset bundling and optimization
- 🔄 **Loader-based data fetching** for fast prerendered pages
- 🔒 TypeScript by default
- 🎨 **Chakra UI** for modern, accessible components
- 📖 [React Router docs](https://reactrouter.com/)
- 💻 Configured for deployment to Cloudflare Workers
- 🎨 **Dynamic Content Management** with Contentful CMS
- 📝 **Rich Text Support** for project descriptions
- 🖼️ **Image Management** through Contentful
- ⚡ **Performance Optimization** with prerendered static pages
- 🔄 **Fallback System** for offline content
- 🛡️ **Type Safety** for all content models

## Architecture

Every content page is prerendered at build time and served as static HTML; the only code that runs per request is the contact form endpoint:

- **Prerendered pages** - `react-router build` fetches Contentful, renders every route (including each `/service-projects/<slug>`, `robots.txt`, `sitemap.xml` and `404.html`) and writes the HTML to `build/client`. The Workers assets layer serves it without starting the Worker.
- **Loader-based data fetching** - Loaders still fetch from Contentful, but at build time, not per visit.
- **Worker** - `workers/app.ts` only runs for `/api/*` (`POST /api/contact`). `ssr: true` stays on so that dynamic routes keep working.
- **Fallback content system** - Loaders degrade to fallback content when Contentful fails locally. On Workers Builds (`WORKERS_CI` set) a failed Contentful fetch fails the build instead, so an outage cannot bake empty pages into a deploy; the previous deploy stays live.

## Contentful Integration

The website is fully integrated with Contentful CMS, allowing content editors to manage all homepage content without touching code. The integration includes:

### Content Models

The homepage uses a flexible content model system with individual content types that can be filtered for homepage display:

1. **Hero Section** (`homepageHero`) - Main headline and call-to-action
2. **Stats Section** (`homepageStats`) - Key statistics and achievements
3. **Service Areas** (`homepageServiceAreas`) - Rotary focus areas
4. **Service Projects** (`serviceProject`) - All projects with homepage section filtering
5. **Events** (`event`) - All events with homepage section filtering
6. **Officers** (`officers`) - All officers with homepage section filtering
7. **Contact** (`homepageContact`) - Meeting info and contact details
8. **FAQ** (`faq`) - All FAQ items with homepage section filtering

### Data Fetching Strategy

The website uses React Router 7's loader pattern; loaders run at build time (prerender):

```typescript
// Server-side data fetching in route loaders
export async function loader() {
  const homepageData = await fetchAllHomepageSections();
  return { homepageData };
}

// Component rendering
export default function Homepage() {
  const { homepageData } = useLoaderData();
  return <div>{/* Render with server data */}</div>;
}
```

### Rich Text Support

Project descriptions support rich text formatting including:

- Headings (H1-H6)
- Paragraphs with proper spacing
- Lists (ordered and unordered)
- Links with proper attributes
- Bold and italic text
- Blockquotes and code blocks

### Icon System

Flexible icon mapping system supporting:

- **Stats Icons**: Users, Target, DollarSign, Clock
- **Service Icons**: Heart, BookOpen, Globe, Leaf, Shield, Award
- **Contact Icons**: Calendar, MapPin, Phone, Mail
- **Social Icons**: Facebook, Instagram, Twitter, Linkedin, Youtube

## Getting Started

### Prerequisites

1. Node.js (v18 or higher)
2. npm or yarn
3. Contentful account (for content management)

### Installation

Install the dependencies:

```bash
npm install
```

### Environment Configuration

Create a `.env` file in the root directory:

```env
# Contentful Configuration
CONTENTFUL_SPACE_ID=your_space_id_here
CONTENTFUL_ACCESS_TOKEN=your_access_token_here
CONTENTFUL_ENVIRONMENT=master

# Optional: Contentful Preview API (for draft content)
CONTENTFUL_PREVIEW_ACCESS_TOKEN=your_preview_access_token_here

# Site Configuration
SITE_URL=https://rotaryzcwest.org
SITE_NAME="Rotary Club of Zamboanga City West"
```

### Development

Start the development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:5173`.

## API Functions

The website includes streamlined API functions for fetching content:

### Core Functions

```typescript
// Fetch all homepage sections in parallel
fetchAllHomepageSections();

// Individual section functions
fetchHomepageHeroSection();
fetchHomepageStatisticsSection();
fetchHomepageServiceAreasSection();
fetchHomepageProjectHighlightsSection();
fetchHomepageEventsSection();
fetchHomepageTeamSection();
fetchHomepageContactSection();
fetchHomepageFAQSection();

// Featured content functions (for dedicated pages)
fetchFeaturedProjectHighlights();
fetchFeaturedEvents();
fetchFeaturedTeamMembers();
fetchFeaturedFAQs();
```

### Key Benefits

- **Simple API** - No complex caching logic
- **Predictable data flow** - Direct function calls
- **Error handling** - Graceful fallbacks for missing content
- **TypeScript support** - Full type safety

## Building for Production

Create a production build:

```bash
npm run build
```

## Previewing a Production build

Build (needs Node >= 22.19 and the Contentful variables in `.env`), then serve the built output with the same assets and Worker setup as production:

```bash
npm run build
npx wrangler dev
```

## Deployment

The site is a Cloudflare Worker with static assets (Worker name `rotaryzcwest`, config in `wrangler.jsonc`). `build/client` holds the prerendered pages and is served by the assets layer (`html_handling: drop-trailing-slash`, so `/about/history/` redirects to `/about/history`; unknown URLs get the generated `404.html` with HTTP 404). Only `/api/*` runs the Worker (`workers/app.ts`, `workers/contact.ts`).

### Workers Builds

Connect the repo, enable **Preview Builds**, and set:

- Build command: `npm run check && npm run build`.
- Deploy command (production branch `main`): `npx wrangler deploy`. Non-production branches deploy with `npx wrangler preview`, which needs the `"previews": {}` block that `wrangler.jsonc` already has.
- Build variable `NODE_VERSION=22` (the build needs Node >= 22.19).
- Package manager: Workers Builds picks it from the lockfile. Keep `package-lock.json` as the only lockfile; a second lockfile makes it run another package manager.
- Build variables (Settings, Build, Variables and secrets). The prerender fetches Contentful during the build, so these must be set or the build fails. `VITE_*` values are inlined into the public bundle, so never put a secret in a `VITE_` variable:
  - `VITE_CONTENTFUL_SPACE_ID`, `VITE_CONTENTFUL_ACCESS_TOKEN`, `VITE_CONTENTFUL_ENVIRONMENT`
  - `VITE_SITE_URL`, `VITE_SITE_NAME`
  - `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`
  - `VITE_TURNSTILE_SITE_KEY`
  - `CONTENTFUL_PREVIEW_ACCESS_TOKEN`, only for the `develop` draft preview (see below). Store it as a **secret** and keep it free of the `VITE_` prefix.
- Production and preview builds have separate variable lists, and `VITE_*` values are baked in at build time, so a Worker runtime variable does not reach them. Copy the full list above to both. Each non-production branch also gets its own build trigger the first time it is pushed; if a branch build fails because the Contentful space or token is missing, add the variables to that branch's trigger (observed on the sibling Rotaract site, TODO: confirm here).
- Draft preview: a build whose branch (`WORKERS_CI_BRANCH`) is `develop` prerenders service projects from the Contentful Preview API and marks the site `noindex, nofollow` and `Cache-Control: no-store` (a generated `_headers`; no sitemap). Every other build, including local ones, prerenders published content. Draft content is a snapshot taken at build time: rebuild `develop` to see later Contentful edits. Every `develop` build, including PR previews of `develop`, is a draft build.

### Content changes need a rebuild

Pages are prerendered from Contentful at build time, so publishing in Contentful does not change the live site. Trigger a new Workers Builds deploy after publishing (push to `main`, retry the build in the dashboard, or a Contentful webhook calling a Workers Builds deploy hook). This repo does not set up such a webhook (TODO: confirm whether one exists). A project published after the last build has no page and returns the 404 page until the next build. The calendar's upcoming/past split and the footer year are also computed at build time, so a daily scheduled rebuild keeps them current (TODO: confirm whether one is set up). Social share images always point at `https://rotaryzcwest.org`, including on previews, because there is no request origin at build time.

### Contact form

`POST /api/contact` verifies Turnstile, then sends one Resend email. It is the only code that runs per request.

- Worker secrets: `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`.
- Worker variables: `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, and optional `ALLOWED_HOSTNAMES` (comma-separated, checked against the hostname Turnstile returns). `wrangler.jsonc` sets `keep_vars`, so values set in the dashboard survive deploys.
- Add every hostname that serves the form (rotaryzcwest.org) to the Turnstile widget. Verify the Resend sender domain (DKIM/SPF records in DNS) before cutover.
- Rate limiting uses the `CONTACT_LIMITER` binding in `wrangler.jsonc` (5 per minute per IP).
- Previews cannot send mail: they do not get the production secrets and variables, and their hostname is not in `ALLOWED_HOSTNAMES` (TODO: confirm the secrets are not shared). Test the form on the production domain.
- Locally, put `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL` and `CONTACT_FROM_EMAIL` in an untracked `.dev.vars` for `npx wrangler dev`.

### Domain and cutover

Attaching `rotaryzcwest.org` as a custom domain is a manual dashboard step, not done by this repo (the domain is still on Netlify DNS, TODO: confirm). `wrangler.jsonc` sets `workers_dev: false`, so once the domain is attached the site is not served from a `*.workers.dev` host, which would be a second, indexable copy. Before decommissioning Netlify, export the existing Netlify Forms submissions (Netlify dashboard, Forms, Export CSV); they are not migrated.

### Workers Free plan

Prerendering keeps page views off the Worker, which matters on the Free plan's 10 ms CPU limit per request: the earlier SSR version measured about 50 ms median CPU per page on a test deployment. Only `POST /api/contact` still runs the Worker.

### GitHub CI

`.github/workflows/ci.yml` runs `npm run check` only. The full build needs Contentful credentials to prerender, which GitHub Actions does not have; Workers Builds runs `npm run check && npm run build`.

## Performance Optimization

### Prerendering Benefits

- **Fast Time to First Byte (TTFB)** - Complete HTML is served as a static asset
- **SEO Optimized** - Full content available to crawlers
- **Prerendered pages** - Static HTML served from Workers assets, hydrated in the browser
- **Reduced Bundle Size** - Minimal client-side JavaScript

### Image Optimization

- **Automatic resizing** through Contentful
- **WebP format** support
- **Responsive images** with multiple sizes
- **CDN delivery** for fast loading

## Error Handling

The system includes comprehensive error handling:

1. **API Errors** - Graceful fallback to static content
2. **Missing Content** - Fallback to default values
3. **Invalid Data** - Validation and sanitization
4. **Network Issues** - Automatic fallback to static data

## Content Management Workflow

### 1. Content Updates

1. Log into Contentful
2. Edit content in the appropriate section
3. Preview changes
4. Publish content
5. Changes appear after the next build and deploy: pages are prerendered, so publishing in Contentful alone does not change the live site (see [Content changes need a rebuild](#content-changes-need-a-rebuild))

### 2. Code Updates

1. Make changes to components
2. Test with Contentful data
3. Deploy to staging
4. Test with real content
5. Deploy to production

## Troubleshooting

### Common Issues

1. **Content not appearing**
   - Check if `isActive` is set to true
   - Verify content is published
   - Check server logs for API errors

2. **Images not loading**
   - Verify image assets are published
   - Check image URLs in browser dev tools
   - Ensure proper image format

3. **Rich text not rendering**
   - Check rich text content structure
   - Verify rich text renderer is working
   - Check for HTML encoding issues

4. **Environment variables not set**
   - Ensure all required env vars are set
   - Check `.env` file exists
   - Verify variable names are correct

### Debug Steps

1. **Check environment variables**

   ```bash
   echo $CONTENTFUL_SPACE_ID
   echo $CONTENTFUL_ACCESS_TOKEN
   ```

2. **Test API directly**

   ```javascript
   import { fetchHomepageHeroSection } from "./lib/contentful-api";
   const hero = await fetchHomepageHeroSection();
   console.log(hero);
   ```

3. **Check server logs**
   - Look for Contentful API errors
   - Verify data fetching in loaders

## Security Considerations

1. **API Tokens** - Use read-only tokens for production
2. **Environment Separation** - Use different environments for staging/production
3. **Content Validation** - Validate user-generated content
4. **Access Control** - Limit Contentful access to authorized users

## Technical Stack

- **React Router 7** - Full-stack web framework
- **TypeScript** - Type safety and better developer experience
- **Chakra UI** - Modern, accessible component library
- **Contentful** - Headless CMS for content management
- **Lucide React** - Beautiful, customizable icons
- **Vite** - Fast build tool and development server

## Styling

This template uses [Chakra UI](https://chakra-ui.com/) for component styling with a custom theme that matches Rotary International's brand guidelines.

## See also

[Guide: React Router on Cloudflare Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/react-router/)

---

Built with ❤️ using React Router 7 and Contentful CMS.
