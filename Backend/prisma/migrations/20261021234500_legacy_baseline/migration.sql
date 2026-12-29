CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name varchar(160) NOT NULL,
 email varchar(320) NOT NULL UNIQUE,
 password_hash varchar(255) NOT NULL,
 role varchar(30) NOT NULL,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE check_ins (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id),
 connection_level varchar(40) NOT NULL,
 note text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE stories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 author_id uuid NOT NULL REFERENCES users(id),
 title varchar(180) NOT NULL,
 body text NOT NULL,
 category varchar(80) NOT NULL,
 visibility varchar(30) NOT NULL,
 anonymous boolean NOT NULL DEFAULT false,
 status varchar(30) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_stories_feed ON stories(status,created_at DESC);
CREATE TABLE comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 story_id uuid NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
 author_id uuid NOT NULL REFERENCES users(id),
 body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reactions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 story_id uuid NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(story_id,user_id)
);
CREATE TABLE reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reporter_id uuid NOT NULL REFERENCES users(id),
 story_id uuid REFERENCES stories(id) ON DELETE SET NULL,
 reason varchar(160) NOT NULL,
 details text,
 status varchar(30) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE privacy_settings (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 anonymous_by_default boolean NOT NULL DEFAULT false,
 allow_community_messages boolean NOT NULL DEFAULT true
);
CREATE TABLE certificates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 certificate_number varchar(40) NOT NULL UNIQUE,
 partner_one varchar(120) NOT NULL,
 partner_two varchar(120) NOT NULL,
 relationship_start_date date,
 issued_date date NOT NULL,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 promise_json text
);
