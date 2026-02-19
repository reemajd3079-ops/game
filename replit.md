# Roulette Royale

## Overview

Roulette Royale is a mobile-first roulette casino game built with Expo (React Native) on the frontend and Express.js on the backend. Users authenticate via phone number + OTP, manage a wallet with deposits/withdrawals, and play a European-style roulette game. The app targets iOS, Android, and web platforms, with a dark luxury casino aesthetic (gold, dark navy, deep reds).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (Expo / React Native)
- **Framework**: Expo SDK 54 with expo-router for file-based routing
- **Routing**: File-based routing via `app/` directory. Key screens: `index.tsx` (auth redirect), `auth.tsx` (login), `home.tsx` (dashboard), `game.tsx` (roulette gameplay), `wallet.tsx` (money management), `profile.tsx` (user settings)
- **State Management**: React Query (`@tanstack/react-query`) for server state, React Context (`AuthProvider`) for auth state
- **Styling**: React Native StyleSheet with a centralized color palette in `constants/colors.ts`. Dark theme throughout with gold accents
- **Fonts**: Inter font family via `@expo-google-fonts/inter`
- **Animations**: `react-native-reanimated` for roulette wheel spinning animation
- **Game Screen**: Forces landscape orientation via `expo-screen-orientation`. Renders SVG-based roulette wheel using `react-native-svg`
- **API Communication**: Custom `apiRequest` helper in `lib/query-client.ts` that constructs URLs from `EXPO_PUBLIC_DOMAIN` environment variable. Uses `expo/fetch` with credentials included for session cookies

### Backend (Express.js)
- **Runtime**: Node.js with TypeScript, compiled via `tsx` in dev and `esbuild` for production
- **API Routes**: All registered in `server/routes.ts`. RESTful endpoints under `/api/`:
  - Auth: `/api/auth/send-otp`, `/api/auth/verify-otp`, `/api/auth/me`, `/api/auth/logout`
  - Wallet: deposit, withdraw, transaction history
  - Game: place bets, game history
- **Session Management**: `express-session` with cookie-based sessions. Session stores `userId`. No JWT tokens — relies on server-side sessions
- **Authentication**: Phone + OTP flow. OTPs are generated server-side (6-digit), stored in database with expiry, and logged to console (no actual SMS integration yet)
- **CORS**: Dynamic CORS configuration that allows Replit domains and localhost origins for development
- **Static Serving**: In production, serves pre-built Expo web bundle. Landing page template at `server/templates/landing-page.html`

### Database (PostgreSQL + Drizzle ORM)
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema** (`shared/schema.ts`): Four tables:
  - `users`: id (UUID), phone (unique), name, balance (integer, cents/units), createdAt
  - `otp_codes`: id, phone, code, expiresAt, used (boolean), createdAt
  - `transactions`: id, userId, type (deposit/withdraw/bet/win), amount, status, description, createdAt
  - `game_bets`: id, userId, betType, betValue, amount, result, winAmount, createdAt
- **Migrations**: Managed via `drizzle-kit push` (schema push approach, not migration files)
- **Connection**: Uses `pg` Pool with `DATABASE_URL` environment variable
- **Validation**: `drizzle-zod` for generating Zod schemas from Drizzle table definitions

### Shared Code
- `shared/schema.ts` contains database schema and types used by both frontend and backend
- Path aliases: `@/*` maps to project root, `@shared/*` maps to `./shared/*`

### Build & Deploy
- **Dev**: Two processes — `expo:dev` for the Expo dev server and `server:dev` for the Express backend
- **Production build**: `expo:static:build` runs a custom build script (`scripts/build.js`) that starts Metro, fetches the bundle, and outputs static files. Server is bundled with esbuild
- **Environment**: Relies on Replit environment variables (`REPLIT_DEV_DOMAIN`, `REPLIT_DOMAINS`, `DATABASE_URL`, `SESSION_SECRET`)

## External Dependencies

### Database
- **PostgreSQL**: Required. Connection via `DATABASE_URL` environment variable. Used through Drizzle ORM with the `pg` driver

### Key NPM Packages
- `expo` ~54.0.27 — Core framework
- `expo-router` ~6.0.17 — File-based routing
- `express` ^5.0.1 — Backend server
- `drizzle-orm` ^0.39.3 — Database ORM
- `drizzle-kit` — Schema management tool
- `@tanstack/react-query` ^5.83.0 — Server state management
- `express-session` ^1.19.0 — Session management
- `react-native-reanimated` — Animations
- `react-native-svg` — SVG rendering for roulette wheel
- `react-native-gesture-handler` — Touch gesture handling
- `expo-haptics` — Haptic feedback
- `expo-screen-orientation` — Landscape lock for game screen
- `expo-linear-gradient` — Gradient backgrounds
- `bcryptjs` — Listed as dependency (password hashing, though current auth uses OTP)
- `connect-pg-simple` — Listed as dependency (PostgreSQL session store, available but may not be actively wired)

### External Services
- **No SMS provider**: OTPs are currently logged to console. No Twilio or similar integration
- **No payment gateway**: Wallet deposits/withdrawals are simulated (no real payment processing)
- **Replit Infrastructure**: Designed to run on Replit with domain detection and proxy configuration