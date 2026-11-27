PRK TEXTILES — CLOUD E-COMMERCE SETUP
======================================

WHAT THIS PACKAGE INCLUDES
- Existing PRK Textiles storefront and supplied gallery/banner artwork.
- Separate page navigation already present in the supplied website.
- Mobile-friendly responsive styling and product/modal motion.
- Supabase cloud product database and image storage integration.
- Owner sign-in using Supabase email/password authentication.
- Add / edit / delete products in a shared cloud catalogue.
- Realtime product changes (including deletion) are broadcast to open storefronts (publication enabled by setup SQL).
- Categories: Sarees, Chudithar, Kurtis, Vestie, Shirts, T-Shirts, Blouses, Readymade, Dresses.
- No 10% offer.

IMPORTANT
This package is deploy-ready, but cannot connect to a cloud database until the store owner creates a free Supabase project and enters its project URL + anon/publishable key. I cannot create accounts or accept private credentials on the owner's behalf. Never put a Supabase service_role/secret key in website files.

STEP 1 — CREATE FREE SUPABASE BACKEND
1. Go to https://supabase.com and create a free project.
2. Save the database password securely.
3. In the Supabase project, open SQL Editor > New query.
4. Paste all of supabase_setup.sql and click Run.
5. Open Authentication > Users > Add user. Create the store owner's email and password.
   - Use a strong unique password. Do not share it with customers.
6. Copy the new owner's UUID from Authentication > Users.
7. Open SQL Editor and run:
   insert into public.prk_admins (user_id) values ('PASTE-AUTH-USER-UUID-HERE');
8. Open Project Settings > API (or Data API / API Keys, depending on dashboard layout).
   Copy the Project URL and anon/public/publishable key. Do NOT copy service_role/secret.

STEP 2 — CONNECT THE WEBSITE
1. Open prk-config.js in a text editor.
2. Replace YOUR_SUPABASE_PROJECT_URL with the Project URL.
3. Replace YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY with the anon/public/publishable key.
4. Save the file.
5. Upload index.html, prk-backend.js and prk-config.js together when deploying.
   (Keep the three files in the same folder.)

STEP 3 — DEPLOY FREE ON NETLIFY
1. Go to https://app.netlify.com and sign up / log in.
2. Choose Add new site > Deploy manually.
3. Drag the whole PRK_Textiles_Cloud_Store folder (or the ZIP after extracting it) into the deploy area.
4. Netlify gives you a public website URL. Open it on a phone and test it.
5. In Netlify Site configuration, you can change the site name to a PRK-related available name.

Alternative: upload the folder to a GitHub repository and import it into Netlify. Do not upload secrets other than the public anon key; never upload service_role.

STEP 4 — IMPORT CURRENT PRODUCTS
1. Open the deployed website.
2. Click Owner Portal.
3. Enter the owner's Supabase email and password.
4. Click "Import existing website products into cloud" once.
5. Existing products and their embedded photos are uploaded to Supabase Storage and saved in the shared database.
6. From then on, add/edit/delete from Owner Portal. Products sync to all visitors/devices.

HOW THE OWNER USES IT
- Owner Portal > sign in.
- Add product: name, category, real selling price, available stock, description, photo > Save.
- Edit: choose Edit beside a product > change details > Update product.
- Delete: choose Delete and confirm. It is removed from the database and active storefronts refresh through realtime updates.
- Do not enter invented prices. Enter the shop's actual price and stock.

FREE TIER NOTES
- Netlify and Supabase offer free tiers, subject to their current quotas and terms.
- Free does not mean unlimited: database, image storage, bandwidth, and monthly active usage have limits. Compress photos (prefer WebP/JPEG, under 1–2 MB) and monitor project usage.
- Supabase free projects may pause after inactivity and quotas/features can change. Check the provider dashboard before promising uninterrupted commercial service.
- A custom domain is usually an additional paid purchase.
- This website currently sends checkout enquiries to WhatsApp. It does not process online card/UPI payments or maintain a paid order workflow. Payment gateway integration requires a payment provider account and backend verification.
- Product deletion removes the row immediately; uploaded images are also removed when the image URL belongs to this bucket.

SECURITY
- Owner access uses Supabase Auth, not a hard-coded PIN.
- Database Row Level Security restricts add/edit/delete to user IDs listed in prk_admins.
- Only the public anon/publishable key belongs in prk-config.js. Never expose service_role/secret keys.
- Use HTTPS hosting (Netlify provides it) and a strong owner password.
