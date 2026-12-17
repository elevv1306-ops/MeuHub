-- Registro de avisos. A chave primária (cliente | mensalidade | mês) impede um segundo aviso para a mesma cobrança.
CREATE TABLE IF NOT EXISTS envios (
  charge_key  TEXT PRIMARY KEY,
  client_id   TEXT NOT NULL,
  mk          TEXT NOT NULL,
  to_phone    TEXT,
  status      TEXT NOT NULL CHECK (status IN ('reservado', 'enviado', 'falha')),
  message_id  TEXT,
  error       TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS envios_client ON envios (client_id);
