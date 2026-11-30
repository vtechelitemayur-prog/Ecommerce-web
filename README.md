This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Backend architecture

The backend uses Next.js App Router Route Handlers; it does not use Express.

- `app/api/` keeps the public API URLs and delegates each handler to a controller.
- `controllers/` handles requests, responses, and HTTP status codes.
- `services/` contains authentication, user, refresh-session, and product operations.
- `models/` contains the Mongoose `User`, `RefreshSession`, and `Product` models.
- `middleware/auth.js` authenticates requests and checks roles.
- `validators/` validates auth and product inputs.
- `lib/` contains shared MongoDB, JWT, Cloudinary, and API response utilities.
- `utils/` contains data serialization helpers; `constants/` contains auth constants.

Existing API routes include `/api/auth/*`, `/api/products`, `/api/products/[id]`,
`/api/admin/check`, and `/api/upload`. Product categories are currently stored
as strings on products. Category APIs/models and blog functionality are not
implemented yet.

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

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
