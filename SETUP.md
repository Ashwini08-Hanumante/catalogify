# Catalogify – Setup & Deployment Guide

Follow these steps to connect your Firebase Firestore database, Cloudinary image storage, and deploy Catalogify to Vercel.

---

## 1. Create a Firebase Project (Database)

1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `catalogify-store`).
2. In the left sidebar, go to **Build → Firestore Database** and click **Create database** (choose production mode).
3. Go to **Firestore Database → Rules**, paste the contents of `firestore.rules` from this project, and click **Publish**:
   - This ensures customers can only **read** products and **nobody can edit the database directly from the browser**.
4. Get your **Server Credentials** (for Vercel API routes):
   - Go to **Project Settings (gear icon) → Service Accounts → Generate new private key**.
   - Open the downloaded `.json` file and copy:
     - `project_id` → `FIREBASE_PROJECT_ID`
     - `client_email` → `FIREBASE_CLIENT_EMAIL`
     - `private_key` → `FIREBASE_PRIVATE_KEY`
5. *(Recommended for instant live catalog updates)* Get your **Web App Config**:
   - Go to **Project Settings → General → Your apps → Add web app (`</>`)**.
   - Copy the `VITE_FIREBASE_*` values into `.env.local` / Vercel.

---

## 2. Create a Cloudinary Account (Product Image Storage)

1. Sign up for a free account at [Cloudinary](https://cloudinary.com/).
2. On your Cloudinary **Dashboard**, copy:
   - **Cloud Name** → `CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`
3. Keep `CLOUDINARY_API_SECRET` strictly in server environment variables (never prefix with `VITE_`).

---

## 3. *(Optional)* Enable Background Removal (remove.bg)

1. The app works completely without this step.
2. If you want a "Remove Background" button when uploading photos, get a free API key at [remove.bg/api](https://www.remove.bg/api) and set `REMOVE_BG_API_KEY`.

---

## 4. Set Your Private Admin Key

Choose any strong secret phrase (20+ characters), for example:
`sharma-tablet-9f3k8x2m7p4q`

Set:
- `ADMIN_ACCESS_KEY` = your chosen secret key
- `ADMIN_SESSION_SECRET` = another random secret string

---

## 5. Deploy to Vercel

1. Push this `catalogify` folder to GitHub (or deploy directly with `npx vercel`).
2. Import the project in [Vercel](https://vercel.com/).
3. In **Project Settings → Environment Variables**, add all variables from `.env.example`.
4. Deploy!

---

## 6. Give Your Father His Two Links

1. **Father's Private Tablet Link** (bookmark or "Add to Home Screen" on his tablet):
   `https://your-domain.vercel.app/admin?key=YOUR_ADMIN_ACCESS_KEY`
   - When he opens this link once, his tablet is unlocked for 180 days with an `HttpOnly` cookie, and the key is removed from the address bar automatically. After that, opening `/admin` goes straight to his dashboard!
2. **Permanent Public Customer Catalog Link** (to share on WhatsApp):
   `https://your-domain.vercel.app/catalog`
   - Never changes. Every product added, price updated, or item deleted appears on this exact link.
