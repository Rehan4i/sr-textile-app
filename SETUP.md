# SR Textile: database and admin login

1. Create a project at supabase.com.
2. SQL Editor: paste all of supabase/schema.sql and Run.
3. Authentication > Users > Add user > Create new user.
   Email: admin@srtextile.com, choose a strong password, tick "Auto Confirm User".
4. SQL Editor: run supabase/make-admin.sql (it should return 1 row).
5. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
6. Install Node.js 22 LTS, unzip sr-textile-app.zip and open the folder in VS Code.
7. Copy .env.local.example to .env.local and fill in the URL and publishable key
   (Supabase: Connect button, or Project Settings > API Keys).
8. In the terminal run: npm install
9. npm run dev, open http://localhost:3000/login

Login ID: admin   Password: the one you chose in step 3

## Put it online (needed for phone install)
1. Push the folder to a GitHub repository (.env.local is not uploaded).
2. vercel.com > Add New > Project > import the repository.
3. Add the two variables from .env.local under Environment Variables, then Deploy.

## Install on the phone home screen
- Android (Chrome): open your Vercel link, menu (three dots) > Add to Home screen > Install.
- iPhone (Safari): open the link, Share > Add to Home Screen.

The phone needs internet. All records are stored in Supabase, so they stay after
refresh, logout or changing phones.
