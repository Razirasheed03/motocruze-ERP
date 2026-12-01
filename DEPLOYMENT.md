# MotoCruze ERP – Production Deployment Guide

This guide covers deploying **MotoCruze ERP** (Next.js frontend, NestJS backend, MongoDB Atlas, Google OAuth) for private use by **Razi** and **Nadeem**.

---

## 1. MongoDB Atlas Setup

1. Create a **MongoDB Atlas** cluster (M0/M2/M10; **M10+ or Replica Set** recommended for full multi-document ACID transactions).
2. Under **Database Access**, create a dedicated database user with `readWrite` permission on the `motocruze` database.
3. Under **Network Access**, allow your backend hosting provider's IP addresses (or `0.0.0.0/0` if using dynamic cloud IPs, protected by strong credentials and TLS).
4. Copy the SRV connection string:
   ```
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/motocruze?retryWrites=true&w=majority
   ```

---

## 2. Google OAuth Configuration

1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials**.
2. Create an **OAuth 2.0 Client ID** (Application type: **Web application**).
3. Add **Authorized JavaScript origins**:
   - `https://app.yourdomain.com` (your production frontend URL)
4. Add **Authorized redirect URIs**:
   - `https://api.yourdomain.com/api/auth/google/callback` (your production backend callback URL)
5. Under **OAuth consent screen**, set User Type to **External** (or Internal if using Google Workspace) and publish or add Razi & Nadeem as test users.
6. Note the **Client ID** and **Client Secret**.

---

## 3. Environment Variables

### Backend (`Backend/.env` on host)
```env
NODE_ENV=production
PORT=3001
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/motocruze?retryWrites=true&w=majority
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
GOOGLE_REDIRECT_URI=https://api.yourdomain.com/api/auth/google/callback
JWT_SECRET=<generate-64-char-cryptographic-random-string>
FRONTEND_URL=https://app.yourdomain.com
ALLOWED_EMAILS=razi@yourdomain.com,nadeem@yourdomain.com
```
Generate a strong `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Frontend (`Frontend/.env` on host)
```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api
```

---

## 4. Backend Deployment

1. Build the NestJS application:
   ```bash
   cd Backend
   npm ci
   npm run build
   ```
2. Start the production server:
   ```bash
   npm run start:prod
   ```
3. Verify health endpoint:
   ```bash
   curl https://api.yourdomain.com/api/health
   # Expected: {"status":"ok","service":"MotoCruze API","database":"connected","timestamp":"..."}
   ```

---

## 5. Frontend Deployment

1. Build the Next.js application with production `NEXT_PUBLIC_API_URL`:
   ```bash
   cd Frontend
   npm ci
   npm run build
   ```
2. Start the Next.js server (or deploy to Vercel):
   ```bash
   npm run start
   ```

---

## 6. CORS and Cookie Configuration

- The backend sets an HTTP-only cookie (`motocruze_token`) with:
  - `httpOnly: true`
  - `secure: true` (automatically enabled when `NODE_ENV=production`)
  - `sameSite: 'none'` (when `NODE_ENV=production` so cross-subdomain frontend/backend cookies work over HTTPS)
- **Important**: Both frontend and backend MUST be served over **HTTPS** in production for `Secure` + `SameSite=None` cookies to be accepted by browsers.
- `FRONTEND_URL` on the backend must match the exact origin of the frontend (e.g., `https://app.yourdomain.com`, no trailing slash).

---

## 7. Database Index Creation & Default Seeding

On application startup (`DatabaseModule.onApplicationBootstrap`), MotoCruze automatically:
1. Seeds branches (`Kannur` / `KNR`, `Malappuram` / `MLP`) idempotently.
2. Seeds Kannur's confirmed profit-sharing rule (`30% Razi / 10% Nadeem / 60% Company`) idempotently. (Malappuram has no default rule and must be configured in **Settings** before finalizing profitable sales there.)
3. Seeds default business accounts (`Kannur Cash Drawer`, `Malappuram Cash Drawer`, `Federal Bank - MotoCruze Main`) idempotently.
4. Mongoose builds all schema indexes (`unique_active_sale_per_vehicle`, `uniq_sale_recipient_allocation`, `uniq_branch_effective_from`, `uniq_tx_idempotency_key`, etc.).

---

## 8. First Login Procedure

1. Open `https://app.yourdomain.com/login`.
2. Click **Continue with Google** and sign in with an email listed in `ALLOWED_EMAILS`.
3. Verify you are redirected to `/dashboard` and branches (`Kannur`, `Malappuram`) appear in the top bar.
4. Test signing in with an unauthorized Google account — confirm it redirects to `/login?error=unauthorized`.

---

## 9. Production Verification Checklist

- [ ] `GET /api/health` returns HTTP `200` with `"database": "connected"`.
- [ ] Unauthenticated `GET /api/vehicles` returns HTTP `401`.
- [ ] Unauthorized Google login is rejected.
- [ ] Configure Malappuram profit-sharing rule in `/settings` if needed.
- [ ] Record a test vehicle purchase, expense, sale finalization, customer payment, and partner settlement, then check `/reports` shows **All Reconciled**.

---

## 10. Backup and Recovery Procedure

1. Enable **Continuous Cloud Backup** (or scheduled daily snapshots) in MongoDB Atlas.
2. Retain snapshots for at least 30 days.
3. Periodically export collections via `mongodump`:
   ```bash
   mongodump --uri="$MONGODB_URI" --out=./backups/$(date +%Y-%m-%d)
   ```
4. To restore:
   ```bash
   mongorestore --uri="$MONGODB_URI" --drop ./backups/<date>/motocruze
   ```
