# Mana Rythu Fresh (మన రైతు ఫ్రెష్) — Karimnagar Vegetable Store PWA

A production-ready, zero-platform-fee Progressive Web App (PWA) for a local vegetable store in **Karimnagar, Telangana**.

- **Phone / WhatsApp:** `9553005205` (`wa.me/919553005205`)
- **UPI ID:** `9553005205@ptyes`
- **Service Area:** 20 Karimnagar colonies (`505001`, `505002`, `505215`, `505481`)

---

## Routes & Access Control

| Route | Purpose | Access |
| :--- | :--- | :--- |
| `/` | Customer Storefront | Public |
| `/orders` | Track your own orders (by device or **Order ID + Phone**) | Public |
| `/admin` | Shopkeeper Admin Panel (Live Orders + **Bell Sound Alert**, Price Sheet, Mandi Buy List, Products, Settings) | Protected (Supabase Auth `admin` role in prod; Demo PIN `1234` locally) |
| `/delivery` | Delivery Partner Route View (Call, Maps, COD Collector) | Protected (Supabase Auth `delivery`/`admin` role in prod; Demo PIN `5678` locally) |

---

## Run Locally (Demo Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.
- Try placing an order on `/` in one browser tab, and open `http://localhost:5173/admin` (PIN: `1234`) in a second tab — **it chimes and pops up live!**

---

## Go Live in 10 Minutes (₹0/month Free Tier)

### Step 1: Set up Supabase (Free Database + Auth + Realtime)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query** and run [supabase/schema.sql](supabase/schema.sql).
3. Run [supabase/seed.sql](supabase/seed.sql) to load all 7 categories, 26 Karimnagar vegetables, variants, and store settings (`9553005205` / `9553005205@ptyes`).
4. Create your Admin user in **Authentication → Users → Add User** (email + strong password).
5. Copy that user's **UUID** and grant admin access in SQL Editor:
   ```sql
   insert into public.profiles (id, full_name, phone, role)
   values ('PASTE-USER-UUID-HERE', 'Store Owner', '9553005205', 'admin');
   ```
   *(Repeat with `role = 'delivery'` for each delivery partner.)*
6. Grab your Project URL & Anon Key from **Project Settings → API**.

### Step 2: Deploy Free on Cloudflare Pages (Commercial Use Allowed!)
1. Push `/Users/ameerkhan/karimnagar-veggies` to a GitHub repository.
2. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Configure build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Add **Environment Variables**:
   - `VITE_SUPABASE_URL` = your Supabase URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase Anon Key
5. Deploy!
   - `public/_redirects` handles `/orders`, `/admin`, and `/delivery` routing automatically.
   - `public/manifest.json` + `public/sw.js` let Karimnagar customers install it to their phone home screen like an app.
   - Optional: connect a custom `.in` domain (~₹500–₹800/year) for full branding!

> **Tip:** Supabase Free pauses after 7 days of zero DB activity. Regular orders prevent pausing automatically, and you can export periodic CSV/SQL backups from the Supabase dashboard.
