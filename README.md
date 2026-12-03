This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Backend architecture

The backend uses Next.js App Router Route Handlers; it does not use Express.

- `app/api/` keeps the public API URLs and delegates each handler to a controller.
- `controllers/` handles requests, responses, and HTTP status codes.
- `services/` contains authentication, user, refresh-session, and product operations.
- `models/` contains the Mongoose `User`, `RefreshSession`, and `Product` models.
- `middleware/auth.js` authenticates requests and checks permissions.
- `validators/` validates auth and product inputs.
- `lib/` contains shared MongoDB, JWT, Cloudinary, and API response utilities.
- `utils/` contains data serialization helpers; `constants/` contains auth constants.

## Admin role setup

RBAC staff accounts use the existing `admin` account type plus an assigned
permission role. Public registration continues to create customer accounts only.

To initialize built-in roles and assign Super Admin to an existing, active admin
account:

1. Set `SUPER_ADMIN_BOOTSTRAP_EMAIL` to that account's email in `.env.local` for
   local setup, or in the deployment environment.
2. Run `npm run rbac:bootstrap` locally. In a deployment, run
   `node scripts/create-admin.js` with the same environment variable available.

The bootstrap command never creates an account and can only be claimed once.
After setup, manage staff and custom roles from `/admin/users` and `/admin/roles`.
New staff receive a temporary password shown only once and must set a new
password of at least 12 characters at first sign-in. If it is lost, an
authorized admin can issue a replacement from the staff user list.

If no Super Admin or admin account exists yet, initialize the first account
once with `npm run rbac:init-super-admin`. This command uses
`SUPER_ADMIN_BOOTSTRAP_EMAIL` from `.env.local`, creates one temporary admin
password, and requires it to be changed after the first sign-in.

## Local MongoDB setup

1. Start MongoDB locally.
2. Set `MONGODB_URI=mongodb://127.0.0.1:27017/mayur_poshak` in `.env.local`.
3. Restart the Next.js development server after changing `.env.local`.
4. Run `npm run rbac:init-super-admin` when initializing a new, empty database.
5. Run `npm run rbac:bootstrap` only when migrating an existing admin account
   instead of creating a new one.

If the Super Admin password is forgotten, run
`npm run rbac:reset-super-admin-password` locally. The command uses
`SUPER_ADMIN_BOOTSTRAP_EMAIL` from `.env.local`, generates a one-time temporary
password, revokes existing sessions, and requires changing the password at the
next admin sign-in. The Super Admin cannot be reset from the staff management
UI.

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
