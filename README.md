This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

### Admin login environment

Admin login requires an `AUTH_SECRET` environment variable with at least 32 bytes. Generate a unique secret with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Add the generated value as `AUTH_SECRET` in the hosting project’s **Production** environment variables, then redeploy. Keep it stable across deployments and instances; rotating it signs out existing admin sessions. Never commit the generated value. If it is missing or too short, the login API returns HTTP 503.

## Seasonal campaigns

Admin campaigns live at `/admin/dashboard/campaigns`. They use the `seasonal_campaigns` table.

1. Apply the database migration: `npm run db:migrate`.
2. Set `CRON_SECRET` in the hosting environment. `vercel.json` calls `/api/cron/campaigns` every minute and sends the secret as a Bearer token.
3. Scheduled campaigns become active at their start time. Active campaigns expire at their end time. Only one campaign can be active at a time.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
