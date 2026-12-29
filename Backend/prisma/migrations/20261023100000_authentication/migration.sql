ALTER TABLE users
  ADD COLUMN email_verified_at timestamptz;

ALTER TABLE user_sessions
  ADD COLUMN csrf_token varchar(43);

UPDATE user_sessions
SET csrf_token = repeat('0', 43)
WHERE csrf_token IS NULL;

ALTER TABLE user_sessions
  ALTER COLUMN csrf_token SET NOT NULL;

CREATE INDEX user_sessions_active_expiry_idx
  ON user_sessions(expires_at)
  WHERE revoked_at IS NULL;

CREATE INDEX email_verification_tokens_active_idx
  ON email_verification_tokens(expires_at)
  WHERE used_at IS NULL;

CREATE INDEX password_reset_tokens_active_idx
  ON password_reset_tokens(expires_at)
  WHERE used_at IS NULL;
