-- Shop items and user items for point exchange

CREATE TABLE IF NOT EXISTS shop_items (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  description text DEFAULT '',
  price int NOT NULL CHECK (price >= 0),
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE shop_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Shop items are viewable by everyone"
  ON shop_items FOR SELECT
  TO authenticated
  USING (true);

CREATE TABLE IF NOT EXISTS user_items (
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  item_id uuid REFERENCES shop_items(id) ON DELETE CASCADE,
  acquired_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

ALTER TABLE user_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "User items are viewable by owner"
  ON user_items FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Insert some default shop items
INSERT INTO shop_items (code, name, description, price, metadata) VALUES
  ('stamp_01', 'かわいいスタンプA', 'プロフィールやチャットで使える装飾スタンプ', 50, '{"type":"stamp"}'),
  ('title_bg_01', '称号背景: 森', 'プロフィールの称号背景を変更します', 200, '{"type":"title_bg"}'),
  ('icon_frame_01', '限定アイコンフレーム', 'アイコンにフレームを付けられます', 300, '{"type":"frame"}')
ON CONFLICT (code) DO NOTHING;
