/*
  # TasukeAi Database Schema

  ## Overview
  Complete database schema for the TasukeAi mutual help platform with AI recommendations and point system.

  ## Tables Created

  ### Core User Tables
  - `users` - Authentication and account data
    - id (uuid, primary key)
    - email (text, unique)
    - password_hash (text)
    - created_at (timestamptz)
    - is_active (boolean)

  - `profiles` - User profile information
    - user_id (uuid, primary key, FK to users)
    - name (text)
    - icon_url (text)
    - gender (text: male/female/hidden)
    - age_band (text: teens/20s/30s/40s/50s/60plus)
    - bio (text)
    - trust_level (int, default 1)
    - points (int, default 0)
    - skilled_genres (text[])

  ### Request/Post Tables
  - `posts` - Help requests
    - id (uuid)
    - owner_id (uuid, FK to users)
    - title, description (text)
    - is_meet (boolean) - face-to-face or remote
    - address, lat, lng (for face-to-face)
    - deadline (date)
    - min_reward (int, default 10)
    - extra_reward (int, default 0)
    - status (text: OPEN/MATCHED/IN_PROGRESS/COMPLETED/CANCELED/EXPIRED)
    - gender_display (text: male/female/hidden)
    - created_at, updated_at

  - `genres` - Help request categories
    - id (uuid)
    - name (text, unique)

  - `post_genres` - Many-to-many relationship
    - post_id, genre_id (composite PK)

  ### Application/Matching Tables
  - `applications` - Applications to help requests
    - id (uuid)
    - post_id, applicant_id (FK)
    - message (text)
    - status (text: PENDING/REJECTED/APPROVED)
    - created_at

  - `matches` - Approved matches
    - id (uuid)
    - post_id, helper_id (FK)
    - reserved_extra (int) - reserved points
    - started_at

  ### Chat Tables
  - `chats` - Chat threads
    - id (uuid)
    - post_id, helper_id (FK)
    - opened_at, closed_at

  - `messages` - Chat messages
    - id (uuid)
    - chat_id, sender_id (FK)
    - text, image_url
    - created_at

  ### Rating & Point Tables
  - `ratings` - User ratings after completion
    - id (uuid)
    - post_id, rater_id, ratee_id (FK)
    - score (int 1-5)
    - comment (text)
    - created_at

  - `point_transactions` - Point movement tracking
    - id (uuid)
    - user_id (FK)
    - delta (int) - positive or negative
    - reason (text: RESERVE/RELEASE/REWARD/EXCHANGE/INITIAL)
    - ref_id (uuid) - reference to related record
    - created_at

  - `badges` - Achievement badges
    - id (uuid)
    - code (text, unique)
    - name (text)
    - description (text)

  - `user_badges` - User badge ownership
    - user_id, badge_id (composite PK)
    - granted_at

  ## Security
  - RLS enabled on all tables
  - Policies for authenticated users to manage their own data
  - Proper ownership checks for sensitive operations
*/

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz DEFAULT now(),
  is_active boolean DEFAULT true
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own data"
  ON users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  icon_url text DEFAULT '',
  gender text DEFAULT 'hidden' CHECK (gender IN ('male', 'female', 'hidden')),
  age_band text DEFAULT '20s' CHECK (age_band IN ('teens', '20s', '30s', '40s', '50s', '60plus')),
  bio text DEFAULT '',
  trust_level int DEFAULT 1 CHECK (trust_level >= 1 AND trust_level <= 10),
  points int DEFAULT 0 CHECK (points >= 0),
  skilled_genres text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are viewable by everyone"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Genres table
CREATE TABLE IF NOT EXISTS genres (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE genres ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Genres are viewable by everyone"
  ON genres FOR SELECT
  TO authenticated
  USING (true);

-- Posts table
CREATE TABLE IF NOT EXISTS posts (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL CHECK (char_length(title) >= 1 AND char_length(title) <= 80),
  description text NOT NULL CHECK (char_length(description) >= 10 AND char_length(description) <= 2000),
  is_meet boolean DEFAULT false,
  address text DEFAULT '',
  lat numeric(10, 7),
  lng numeric(10, 7),
  deadline date NOT NULL,
  min_reward int DEFAULT 10 CHECK (min_reward = 10),
  extra_reward int DEFAULT 0 CHECK (extra_reward >= 0 AND extra_reward <= 100),
  status text DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'MATCHED', 'IN_PROGRESS', 'COMPLETED', 'CANCELED', 'EXPIRED')),
  gender_display text DEFAULT 'hidden' CHECK (gender_display IN ('male', 'female', 'hidden')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Posts are viewable by everyone"
  ON posts FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can create own posts"
  ON posts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own posts"
  ON posts FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can delete own posts"
  ON posts FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);

-- Post genres junction table
CREATE TABLE IF NOT EXISTS post_genres (
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE,
  genre_id uuid REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, genre_id)
);

ALTER TABLE post_genres ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Post genres are viewable by everyone"
  ON post_genres FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Post owners can manage post genres"
  ON post_genres FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = post_genres.post_id
      AND posts.owner_id = auth.uid()
    )
  );

-- Applications table
CREATE TABLE IF NOT EXISTS applications (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  applicant_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  message text DEFAULT '',
  status text DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'REJECTED', 'APPROVED')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Applications viewable by post owner and applicant"
  ON applications FOR SELECT
  TO authenticated
  USING (
    auth.uid() = applicant_id
    OR EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = applications.post_id
      AND posts.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can create applications"
  ON applications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = applicant_id);

CREATE POLICY "Post owners can update applications"
  ON applications FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = applications.post_id
      AND posts.owner_id = auth.uid()
    )
  );

-- Matches table
CREATE TABLE IF NOT EXISTS matches (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  helper_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  reserved_extra int DEFAULT 0 CHECK (reserved_extra >= 0),
  started_at timestamptz DEFAULT now()
);

ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Matches viewable by participants"
  ON matches FOR SELECT
  TO authenticated
  USING (
    auth.uid() = helper_id
    OR EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = matches.post_id
      AND posts.owner_id = auth.uid()
    )
  );

-- Chats table
CREATE TABLE IF NOT EXISTS chats (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  helper_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  opened_at timestamptz DEFAULT now(),
  closed_at timestamptz
);

ALTER TABLE chats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Chats viewable by participants"
  ON chats FOR SELECT
  TO authenticated
  USING (
    auth.uid() = helper_id
    OR EXISTS (
      SELECT 1 FROM posts
      WHERE posts.id = chats.post_id
      AND posts.owner_id = auth.uid()
    )
  );

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  chat_id uuid REFERENCES chats(id) ON DELETE CASCADE NOT NULL,
  sender_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  text text DEFAULT '',
  image_url text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Messages viewable by chat participants"
  ON messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chats
      WHERE chats.id = messages.chat_id
      AND (
        chats.helper_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM posts
          WHERE posts.id = chats.post_id
          AND posts.owner_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "Chat participants can create messages"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM chats
      WHERE chats.id = messages.chat_id
      AND (
        chats.helper_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM posts
          WHERE posts.id = chats.post_id
          AND posts.owner_id = auth.uid()
        )
      )
    )
  );

-- Ratings table
CREATE TABLE IF NOT EXISTS ratings (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  rater_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  ratee_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  score int NOT NULL CHECK (score >= 1 AND score <= 5),
  comment text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ratings viewable by everyone"
  ON ratings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can create ratings"
  ON ratings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = rater_id);

-- Point transactions table
CREATE TABLE IF NOT EXISTS point_transactions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  delta int NOT NULL,
  reason text NOT NULL CHECK (reason IN ('RESERVE', 'RELEASE', 'REWARD', 'EXCHANGE', 'INITIAL')),
  ref_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE point_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own transactions"
  ON point_transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Badges table
CREATE TABLE IF NOT EXISTS badges (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Badges are viewable by everyone"
  ON badges FOR SELECT
  TO authenticated
  USING (true);

-- User badges table
CREATE TABLE IF NOT EXISTS user_badges (
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  badge_id uuid REFERENCES badges(id) ON DELETE CASCADE,
  granted_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);

ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "User badges are viewable by everyone"
  ON user_badges FOR SELECT
  TO authenticated
  USING (true);

-- Insert default genres
INSERT INTO genres (name) VALUES
  ('掃除'),
  ('買い物'),
  ('翻訳'),
  ('IT相談'),
  ('ペット'),
  ('学習'),
  ('引越し'),
  ('料理'),
  ('修理'),
  ('相談')
ON CONFLICT (name) DO NOTHING;

-- Insert default badges
INSERT INTO badges (code, name, description) VALUES
  ('first_help', '初めての助け合い', '最初の依頼を完了しました'),
  ('helper_5', 'ヘルパー5', '5回の依頼を完了しました'),
  ('helper_20', 'ヘルパー20', '20回の依頼を完了しました'),
  ('trusted', '信頼の星', '信頼レベル5に到達しました'),
  ('popular', '人気者', '10件の応募を受けました')
ON CONFLICT (code) DO NOTHING;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_posts_owner_id ON posts(owner_id);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status);
CREATE INDEX IF NOT EXISTS idx_posts_deadline ON posts(deadline);
CREATE INDEX IF NOT EXISTS idx_posts_location ON posts(lat, lng) WHERE is_meet = true;
CREATE INDEX IF NOT EXISTS idx_applications_post_id ON applications(post_id);
CREATE INDEX IF NOT EXISTS idx_applications_applicant_id ON applications(applicant_id);
CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_point_transactions_user_id ON point_transactions(user_id);
