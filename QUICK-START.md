# Quick Start Guide

## ✅ Database Setup Complete!
Your database tables have been created successfully.

## 🔑 Create Admin User

**Important:** You need to create the admin user manually in Supabase Dashboard.

### Steps:

1. **Open your Supabase Dashboard** at https://supabase.com/dashboard

2. **Navigate to Authentication > Users**

3. **Click "Add user" button** (or "Create new user")

4. **Fill in the details:**
   - Email: `shubham@admin.com`
   - Password: `Admin123!`
   - ✅ Check "Auto Confirm User"

5. **Click "Create user"**

6. **Run this SQL to make them admin:**
   - Go to SQL Editor in Supabase
   - Paste this command:

   ```sql
   UPDATE users
   SET role = 'admin', status = 'approved'
   WHERE email = 'shubham@admin.com';
   ```

   - Click "Run"

7. **Refresh your app** and login with:
   - Email: `shubham@admin.com`
   - Password: `Admin123!`

## 🎉 You're Ready!

Once the admin user is created, you can:
- Login as admin to access the admin panel
- Create learning modules
- Approve new user signups
- View analytics and leaderboards

## 👥 Adding Regular Users

Regular users can sign up directly in the app:
1. Click "Sign up" on the login page
2. Fill in their details
3. They'll need admin approval before accessing the system
4. Login as admin to approve them in User Management

## 🔌 Optional: API Keys

To use AI features (content generation, quizzes, audio):
- Add OpenAI API key to `.env` → `VITE_OPENAI_API_KEY`
- Add ElevenLabs API key to `.env` → `VITE_ELEVENLABS_API_KEY`

The system works without these, but AI features will be disabled.

---

**Need help?** Check `SETUP.md` for detailed instructions.
