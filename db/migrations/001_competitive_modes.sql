BEGIN;

ALTER TABLE scrims
  ADD COLUMN IF NOT EXISTS series_format VARCHAR(3) NOT NULL DEFAULT 'BO1',
  ADD COLUMN IF NOT EXISTS lobby_code VARCHAR(64),
  ADD COLUMN IF NOT EXISTS tournament_id BIGINT;
ALTER TABLE scrims DROP CONSTRAINT IF EXISTS scrims_series_format_check;
ALTER TABLE scrims ADD CONSTRAINT scrims_series_format_check CHECK (series_format IN ('BO1','BO3','BO5'));
ALTER TABLE scrims DROP CONSTRAINT IF EXISTS scrims_lobby_code_check;
ALTER TABLE scrims ADD CONSTRAINT scrims_lobby_code_check CHECK (lobby_code IS NULL OR lobby_code ~ '^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$');

ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_scrim_id_key;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS map_number INT NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX IF NOT EXISTS matches_scrim_map_number ON matches(scrim_id, map_number);

CREATE TABLE IF NOT EXISTS scrim_veto (
  scrim_id BIGINT PRIMARY KEY REFERENCES scrims(id) ON DELETE CASCADE,
  toss_winner_team_id BIGINT NOT NULL REFERENCES teams(id),
  first_advantage VARCHAR(12),
  first_team_id BIGINT REFERENCES teams(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (first_advantage IS NULL OR first_advantage IN ('FIRST_BAN','FIRST_PICK','FIRST_SIDE'))
);
CREATE TABLE IF NOT EXISTS scrim_veto_actions (
  id BIGSERIAL PRIMARY KEY,
  scrim_id BIGINT NOT NULL REFERENCES scrims(id) ON DELETE CASCADE,
  action_number INT NOT NULL,
  action_type VARCHAR(12) NOT NULL CHECK (action_type IN ('BAN','PICK','SIDE','DECIDER_SIDE')),
  team_id BIGINT NOT NULL REFERENCES teams(id),
  map_id BIGINT NOT NULL REFERENCES maps(id),
  side VARCHAR(8) CHECK (side IS NULL OR side IN ('ATTACK','DEFENSE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(scrim_id, action_number)
);

CREATE TABLE IF NOT EXISTS tournaments (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  organizer_id BIGINT NOT NULL REFERENCES users(id),
  team_capacity INT NOT NULL CHECK (team_capacity BETWEEN 2 AND 64),
  series_format VARCHAR(3) NOT NULL DEFAULT 'BO3' CHECK (series_format IN ('BO1','BO3','BO5')),
  grand_final_reset BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(12) NOT NULL DEFAULT 'REGISTRATION' CHECK (status IN ('REGISTRATION','SEEDED','COMPLETED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tournament_teams (
  tournament_id BIGINT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id BIGINT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  seed_number INT,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(tournament_id, team_id),
  UNIQUE(tournament_id, seed_number)
);
CREATE TABLE IF NOT EXISTS tournament_matches (
  id BIGSERIAL PRIMARY KEY,
  tournament_id BIGINT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  bracket_type VARCHAR(20) NOT NULL CHECK (bracket_type IN ('WINNERS','LOSERS','GRAND_FINAL','GRAND_FINAL_RESET')),
  round_number INT NOT NULL,
  match_number INT NOT NULL,
  team_a_id BIGINT REFERENCES teams(id),
  team_b_id BIGINT REFERENCES teams(id),
  winner_team_id BIGINT REFERENCES teams(id),
  status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SCHEDULED','IN_PROGRESS','COMPLETED','BYE')),
  scheduled_at TIMESTAMPTZ,
  scrim_id BIGINT UNIQUE REFERENCES scrims(id) ON DELETE SET NULL,
  winner_next_match_id BIGINT REFERENCES tournament_matches(id),
  winner_next_slot SMALLINT CHECK (winner_next_slot IN (0,1)),
  loser_next_match_id BIGINT REFERENCES tournament_matches(id),
  loser_next_slot SMALLINT CHECK (loser_next_slot IN (0,1)),
  reset_final BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tournament_id, bracket_type, round_number, match_number)
);
ALTER TABLE scrims DROP CONSTRAINT IF EXISTS scrims_tournament_id_fkey;
ALTER TABLE scrims ADD CONSTRAINT scrims_tournament_id_fkey
  FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS tournament_matches_tournament ON tournament_matches(tournament_id, bracket_type, round_number, match_number);

INSERT INTO audit_log(user_id, action, entity, detail)
SELECT NULL, 'SCHEMA_MIGRATION', 'database', 'Competitive modes schema migration 001 applied'
WHERE NOT EXISTS (SELECT 1 FROM audit_log WHERE action='SCHEMA_MIGRATION' AND detail='Competitive modes schema migration 001 applied');
COMMIT;
