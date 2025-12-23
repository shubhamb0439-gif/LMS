# LMS Platform Setup Guide

This is a comprehensive Learning Management System with separate admin and user panels, featuring module creation, AI content generation, audio modules, ranking systems, and analytics.

## Database Setup

### Step 1: Run the Database Migration

1. Go to your Supabase Dashboard
2. Navigate to the SQL Editor
3. Copy and paste the contents of `src/lib/database-setup.sql`
4. Execute the SQL script to create all tables, policies, and functions

### Step 2: Create the Admin User

After running the migration, you need to create the admin user manually in Supabase:

1. Go to Authentication > Users in your Supabase Dashboard
2. Click "Add user" > "Create new user"
3. Enter the following details:
   - **Email**: `shubham@admin.com`
   - **Password**: `Admin123!`
   - **Auto Confirm User**: Check this box
4. Click "Create user"

5. Go to SQL Editor and run this query to set the user as admin:

```sql
UPDATE users
SET role = 'admin', status = 'approved'
WHERE email = 'shubham@admin.com';
```

## API Keys Configuration

Add your API keys to the `.env` file:

```bash
VITE_OPENAI_API_KEY=your_openai_api_key_here
VITE_ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
```

### Getting API Keys:

**OpenAI API Key:**
1. Go to https://platform.openai.com/api-keys
2. Create a new API key
3. Copy and paste it into the .env file

**ElevenLabs API Key:**
1. Go to https://elevenlabs.io/
2. Sign up or log in
3. Go to Profile Settings > API Keys
4. Copy your API key and paste it into the .env file

## Running the Application

```bash
npm install
npm run dev
```

## Features Overview

### Admin Panel Features:
- **Dashboard**: Analytics, graphs, top users, total stats
- **User Management**: Approve/reject signups, manage users, assign managers
- **Module Management**: Create modules with 4 types of sub-modules:
  - Manual (text entry or PDF upload)
  - AI-Generated (using OpenAI)
  - Audio (text-to-speech via ElevenLabs)
  - Video (upload or link)
- **Quiz Generation**: AI-powered quiz creation based on module content
- **Leaderboard**: View and manage user rankings (Gold/Silver/Bronze)

### User Panel Features:
- **Dashboard**: Personal stats, reporting manager, rank, points
- **Courses**: Browse and complete learning modules
- **Notes**: Take notes per module
- **Quizzes**: Take AI-generated quizzes after modules
- **Leaderboard**: Live ranking among all users
- **Profile**: View performance, achievements, and analytics

### Ranking System:
Rankings are calculated based on:
- Hours spent per module
- Quiz scores
- Module completion count
- Daily login streaks
- Consistency

Users are assigned to tiers:
- **Gold**: Top 20%
- **Silver**: 20-50%
- **Bronze**: 50-100%

## Default Login Credentials

**Admin:**
- Email: `shubham@admin.com`
- Password: `Admin123!`

**Users:**
Users must sign up and wait for admin approval before accessing the system.

## Important Notes

1. **User Approval Flow**: New users who sign up will have status "pending" and cannot log in until an admin approves them. Upon approval, the approving admin becomes their reporting manager.

2. **API Keys Required**: To use AI content generation and audio features, you must configure the OpenAI and ElevenLabs API keys in the `.env` file.

3. **Database Security**: All tables have Row Level Security (RLS) enabled to ensure data protection.

## Troubleshooting

If you encounter issues:

1. **Database Connection**: Ensure your Supabase URL and Anon Key are correctly set in `.env`
2. **Admin Can't Log In**: Make sure you ran the UPDATE query to set the user as admin
3. **Users Can't See Content**: Check that their status is 'approved' in the database
4. **API Features Not Working**: Verify your OpenAI and ElevenLabs API keys are valid

## Tech Stack

- **Frontend**: React + TypeScript + Vite + Tailwind CSS
- **Backend**: Supabase (PostgreSQL + Authentication)
- **AI Integration**: OpenAI GPT-4 (content & quiz generation)
- **Audio**: ElevenLabs Text-to-Speech
- **Icons**: Lucide React
