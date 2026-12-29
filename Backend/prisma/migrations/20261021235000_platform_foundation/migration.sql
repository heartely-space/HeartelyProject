CREATE TABLE user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash varchar(128) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_sessions_user_expiry_idx ON user_sessions(user_id, expires_at);

CREATE TABLE email_verification_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash varchar(128) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_verification_tokens_user_expiry_idx ON email_verification_tokens(user_id, expires_at);

CREATE TABLE password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash varchar(128) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_reset_tokens_user_expiry_idx ON password_reset_tokens(user_id, expires_at);

CREATE TABLE couple_spaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now(),
  terminated_at timestamptz,
  terminated_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT couple_spaces_status_check CHECK (status IN ('PENDING', 'ACTIVE', 'TERMINATED')),
  CONSTRAINT couple_spaces_terminal_timestamp_check CHECK (
    (status = 'TERMINATED' AND terminated_at IS NOT NULL) OR
    (status <> 'TERMINATED' AND terminated_at IS NULL)
  )
);
CREATE INDEX couple_spaces_status_created_idx ON couple_spaces(status, created_at);

CREATE FUNCTION prevent_couple_reactivation() RETURNS trigger AS $$
BEGIN
  IF OLD.status = 'TERMINATED' AND NEW.status <> 'TERMINATED' THEN
    RAISE EXCEPTION 'A terminated Couple Space cannot be reactivated';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER couple_spaces_irreversible_termination
  BEFORE UPDATE ON couple_spaces
  FOR EACH ROW EXECUTE FUNCTION prevent_couple_reactivation();

CREATE TABLE couple_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_space_id uuid NOT NULL REFERENCES couple_spaces(id),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  joined_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT couple_members_status_check CHECK (status IN ('PENDING', 'ACTIVE', 'REVOKED')),
  UNIQUE (couple_space_id, user_id)
);
CREATE INDEX couple_members_user_status_idx ON couple_members(user_id, status);
CREATE UNIQUE INDEX one_active_couple_membership_per_user
  ON couple_members(user_id)
  WHERE status = 'ACTIVE' AND revoked_at IS NULL;
CREATE FUNCTION enforce_couple_member_limit() RETURNS trigger AS $$
BEGIN
  PERFORM id FROM couple_spaces WHERE id = NEW.couple_space_id FOR UPDATE;
  IF NEW.status = 'ACTIVE' AND NEW.revoked_at IS NULL AND
     (SELECT count(*) FROM couple_members
      WHERE couple_space_id = NEW.couple_space_id
        AND status = 'ACTIVE' AND revoked_at IS NULL
        AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)) >= 2 THEN
    RAISE EXCEPTION 'A Couple Space cannot have more than two active members';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER couple_members_limit
  BEFORE INSERT OR UPDATE OF status, revoked_at, couple_space_id ON couple_members
  FOR EACH ROW EXECUTE FUNCTION enforce_couple_member_limit();

CREATE TABLE couple_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_space_id uuid NOT NULL REFERENCES couple_spaces(id),
  created_by_user_id uuid NOT NULL REFERENCES users(id),
  accepted_by_user_id uuid REFERENCES users(id),
  token_hash varchar(128) NOT NULL UNIQUE,
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT couple_invitations_status_check CHECK (status IN ('PENDING', 'ACCEPTED', 'CONSUMED', 'REVOKED', 'EXPIRED'))
);
CREATE INDEX couple_invitations_space_status_expiry_idx ON couple_invitations(couple_space_id, status, expires_at);

CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_space_id uuid NOT NULL REFERENCES couple_spaces(id),
  sender_id uuid NOT NULL REFERENCES users(id),
  body text NOT NULL,
  client_id varchar(100),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX messages_client_idempotency_idx
  ON messages(couple_space_id, sender_id, client_id);
CREATE INDEX messages_space_created_idx ON messages(couple_space_id, created_at);

CREATE TABLE personal_reflections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX personal_reflections_user_updated_idx ON personal_reflections(user_id, updated_at DESC);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind varchar(80) NOT NULL,
  payload jsonb NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_created_idx ON notifications(user_id, created_at DESC);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_type varchar(100) NOT NULL,
  subject_type varchar(100) NOT NULL,
  subject_id varchar(100),
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_subject_created_idx ON audit_events(subject_type, subject_id, created_at);
CREATE INDEX audit_events_actor_created_idx ON audit_events(actor_id, created_at);
