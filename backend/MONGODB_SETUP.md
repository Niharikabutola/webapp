# Connect MongoDB to EduNexus

Login and sign-up **only work when the backend is connected to MongoDB**.

## Step 1 — Create a free MongoDB Atlas database

1. Go to [https://www.mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas) and sign up / log in.
2. Click **Build a Database** → choose **M0 FREE** → create cluster.
3. Create a **database user** (username + password). Save the password.
4. Under **Network Access** → **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`) for local development.

## Step 2 — Get your connection string

1. In Atlas: **Database** → **Connect** → **Drivers**.
2. Copy the string. It looks like:

   ```
   mongodb+srv://myuser:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

3. Replace `<password>` with your real password (URL-encode special characters if needed).
4. Add a database name before `?`, e.g. `edunexus`:

   ```
   mongodb+srv://myuser:MyPass123@cluster0.xxxxx.mongodb.net/edunexus?retryWrites=true&w=majority
   ```

## Step 3 — Create `backend/.env`

In PowerShell (from project root):

```powershell
copy backend\.env.example backend\.env
```

Open `backend/.env` and set:

```env
PORT=5000
MONGO_URI=paste_your_connection_string_here
JWT_SECRET=any_long_random_string_at_least_32_chars
ML_SERVICE_URL=http://localhost:5001
```

**Do not commit `.env`** — it is already in `.gitignore`.

## Step 4 — Start the backend

```powershell
cd backend
npm install
npm run dev
```

You should see:

```
✅ MongoDB connected: ...
🚀 Server running at http://localhost:5000
```

Test in browser: [http://localhost:5000/api/health](http://localhost:5000/api/health)  
Should show `"database": "connected"`.

## Step 5 — Start the frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the app → **Sign up** → create Student or Teacher → then **Sign in**.

## Troubleshooting

| Problem | Fix |
|--------|-----|
| `MONGO_URI is missing` | Create `backend/.env` from `.env.example` |
| `bad auth` / authentication failed | Wrong username/password in connection string |
| `IP not whitelisted` | Atlas → Network Access → add your IP or `0.0.0.0/0` |
| Login says "Cannot reach backend" | Run `npm run dev` in `backend` folder |
| `injecting env (0)` | `.env` is empty or missing — fill in `MONGO_URI` |

Users are stored in MongoDB in the **`users`** collection (database name from your URI, e.g. `edunexus`).
