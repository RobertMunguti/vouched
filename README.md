# Vouched

A referral-gated professional directory: professionals join only via a referral code from an existing member, and full contact details are gated behind a paid subscription.

This is currently a **frontend-only** build running on mock data and local state — there's no real backend, authentication, or payment integration wired up yet.

## Stack

- [TanStack Start](https://tanstack.com/start) + TanStack Router
- React 19, Tailwind CSS v4
- Bun as the package manager and dev runtime

## Development

```sh
bun install
bun run dev
```

The app runs at http://localhost:8080.

## Testing

```sh
bun run test
```

## Status

See `AGENTS.md` for the frontend architecture notes and what's still mocked (auth, payments, database, referral codes, reports) ahead of wiring up the real backend.