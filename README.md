# MotoCruze ERP

Internal business management platform for **MotoCruze**, a used-car trading business operating across two branches in Kerala, India (**Kannur** and **Malappuram**).

> **Phase 1 – Foundation**: Project architecture, Google OAuth authentication, MongoDB Atlas connectivity, branch initialization, and the core responsive UI shell.

---

## Project Structure

```text
Motocruze/
├── Frontend/               # Next.js (App Router, TypeScript, Tailwind CSS)
│   ├── src/
│   │   ├── app/            # App Router pages (/login, /dashboard, module placeholders)
│   │   ├── components/     # Layout (Sidebar, Topbar, AppShell) & Dashboard components
│   │   ├── hooks/          # Auth & branch hooks
│   │   ├── lib/            # API fetch wrapper & utilities
│   │   ├── providers/      # AuthProvider & BranchProvider
│   │   └── types/          # Shared TypeScript interfaces
│   ├── .env.example
│   └── package.json
│
├── Backend/                # NestJS (TypeScript, Mongoose, Passport)
│   ├── src/
│   │   ├── auth/           # Google OAuth2 + JWT HTTP-only cookie strategy & guards
│   │   ├── users/          # User schema, service, controller
│   │   ├── branches/       # Branch schema, service, controller & idempotent seeder
│   │   ├── common/         # Health check, exception filter, decorators
│   │   ├── database/       # Bootstrap seeding module
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Environment Setup

### 1. Backend (`Backend/.env`)

Copy `Backend/.env.example` to `Backend/.env` and fill in your credentials:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/motocruze?retryWrites=true&w=majority
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3001/api/auth/google/callback
JWT_SECRET=your-very-long-random-jwt-secret-at-least-32-chars
FRONTEND_URL=http://localhost:3000
ALLOWED_EMAILS=razi@example.com,nadeem@example.com
PORT=3001
NODE_ENV=development
```

- `ALLOWED_EMAILS`: Comma-separated list of authorized Google email addresses. All other accounts are rejected.
- `GOOGLE_REDIRECT_URI`: Must match the Authorized Redirect URI configured in Google Cloud Console.

### 2. Frontend (`Frontend/.env.local`)

Copy `Frontend/.env.example` to `Frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

---

## Running Locally

### Start the Backend

```bash
cd Backend
npm install
npm run start:dev
```

- API base URL: `http://localhost:3001/api`
- Health check: `GET http://localhost:3001/api/health`
- On startup, the backend automatically seeds the `Kannur` (`KNR`) and `Malappuram` (`MLP`) branches idempotently (no duplicates on restart).

### Start the Frontend

```bash
cd Frontend
npm install
npm run dev
```

- App URL: `http://localhost:3000`

---

## Build & Type-Check Commands

### Backend
```bash
cd Backend
npm run type-check
npm run build
```

### Frontend
```bash
cd Frontend
npx tsc --noEmit
npm run build
```

---

## Deployment Notes (Vercel + Separate NestJS Host)

- **Frontend (Vercel)**: Set `NEXT_PUBLIC_API_URL` to your deployed NestJS API URL (e.g., `https://api.motocruze.example.com/api`).
- **Backend**: Set `NODE_ENV=production`, `FRONTEND_URL` to your Vercel URL, and `GOOGLE_REDIRECT_URI` to your production callback URL. In production, the JWT cookie is issued with `httpOnly: true`, `secure: true`, and `sameSite: 'none'` for cross-origin Vercel-to-backend requests.
