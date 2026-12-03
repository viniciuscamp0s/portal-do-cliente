-- 9001: portal do cliente, parte 2 (login do cliente, o que o portal vigia e a fila de mensagens).
-- Modelo genérico (qualquer CRM): docs/02-modelo-de-dados.md.

-- Login do cliente: um código de 6 dígitos pelo WhatsApp ou um link mágico por e-mail. Nunca senha.
-- Só guardamos o hash do código ou do token. Quem lê o banco não consegue entrar como o cliente.
create table caso_acessos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  contato_id uuid not null,
  canal text not null check (canal in ('whatsapp', 'email')),
  destino_mascarado text not null,
  segredo_hash text not null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  tentativas integer not null default 0 check (tentativas between 0 and 5),
  usado_em timestamptz,
  ip_hash text,
  unique (workspace_id, id),
  check (expira_em > criado_em),
  constraint caso_acessos_contato_fk foreign key (workspace_id, contato_id)
    references contatos (workspace_id, id) on delete cascade
);
create index caso_acessos_contato_idx on caso_acessos (workspace_id, contato_id, criado_em desc);
select open_crm_proteger('caso_acessos');

-- O que o portal vigia sozinho: um processo no DataJud, uma OAB no DJEN, um sistema que manda webhook.
create table caso_monitoramentos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  caso_id uuid not null,
  conector text not null check (conector in ('datajud', 'djen', 'webhook', 'manual')),
  referencia text not null,
  ativo boolean not null default true,
  ultima_leitura_em timestamptz,
  ultimo_hash text,
  ultimo_erro text,
  erros_seguidos integer not null default 0 check (erros_seguidos >= 0),
  criado_em timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, caso_id, conector, referencia),
  constraint caso_monitoramentos_caso_fk foreign key (workspace_id, caso_id)
    references casos (workspace_id, id) on delete cascade
);
select open_crm_proteger('caso_monitoramentos');

-- Fila de mensagens para o cliente (envio ativo). Nada sai sem passar por aqui: é o rastro e a trava contra repetição.
create table caso_mensagens (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  caso_id uuid not null,
  contato_id uuid not null,
  evento_id uuid,
  modelo_id text,
  tipo text not null check (tipo in ('evento', 'resumo_semanal', 'lembrete_documento', 'lembrete_prazo', 'lembrete_reuniao', 'manual')),
  texto text not null check (length(texto) between 1 and 1500),
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovada', 'agendada', 'enviada', 'falhou', 'cancelada')),
  agendada_para timestamptz,
  enviada_em timestamptz,
  tentativas integer not null default 0 check (tentativas between 0 and 5),
  erro text,
  chave_unica text,
  aprovada_por text references "user" ("id") on delete set null,
  aprovada_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (workspace_id, id),
  constraint caso_mensagens_caso_fk foreign key (workspace_id, caso_id)
    references casos (workspace_id, id) on delete cascade,
  constraint caso_mensagens_contato_fk foreign key (workspace_id, contato_id)
    references contatos (workspace_id, id) on delete cascade,
  constraint caso_mensagens_evento_fk foreign key (workspace_id, evento_id)
    references caso_eventos (workspace_id, id) on delete set null (evento_id),
  check (status not in ('agendada', 'enviada') or aprovada_em is not null),
  check (status <> 'enviada' or enviada_em is not null)
);
create unique index caso_mensagens_chave_unica on caso_mensagens (workspace_id, chave_unica) where chave_unica is not null;
create index caso_mensagens_fila_idx on caso_mensagens (agendada_para) where status = 'agendada';
create index caso_mensagens_caso_idx on caso_mensagens (workspace_id, caso_id, criado_em desc);
select open_crm_proteger('caso_mensagens');
