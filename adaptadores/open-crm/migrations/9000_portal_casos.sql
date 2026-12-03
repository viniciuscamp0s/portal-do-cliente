-- 9000: portal do cliente, parte 1 (casos, linha do tempo e documentos). Camada em cima do OPEN-CRM.
-- Segue o padrão de custom/migrations: workspace_id em tudo, chave composta nas ligações e open_crm_proteger no fim.
-- Modelo genérico (qualquer CRM): docs/02-modelo-de-dados.md.

-- Um caso: o trabalho que o escritório faz para um cliente (um processo, uma declaração, um tratamento, um projeto).
create table casos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  contato_id uuid not null,
  negocio_id uuid,
  titulo text not null check (length(titulo) between 1 and 200),
  tipo text not null,
  status text not null default 'ativo' check (status in ('ativo', 'pausado', 'encerrado')),
  etapa text not null,
  etapa_ao_cliente text,
  proximo_passo_cliente text,
  proximo_prazo date,
  responsavel_id text,
  referencia_externa text,
  criado_por text references "user" ("id") on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  encerrado_em timestamptz,
  unique (workspace_id, id),
  check ((status = 'encerrado') = (encerrado_em is not null)),
  constraint casos_contato_fk foreign key (workspace_id, contato_id)
    references contatos (workspace_id, id) on delete cascade,
  constraint casos_negocio_fk foreign key (workspace_id, negocio_id)
    references negocios (workspace_id, id) on delete set null (negocio_id),
  constraint casos_responsavel_fk foreign key (workspace_id, responsavel_id)
    references membros (workspace_id, user_id) on delete set null (responsavel_id)
);
create index casos_contato_idx on casos (workspace_id, contato_id);
create index casos_ativos_idx on casos (workspace_id, status, proximo_prazo);
create unique index casos_referencia_unica on casos (workspace_id, referencia_externa) where referencia_externa is not null;
create trigger casos_atualizado before update on casos
  for each row execute function tocar_atualizado_em();
select open_crm_proteger('casos');

-- A linha do tempo do caso. Dois textos separados: o interno (técnico, completo) e o que o cliente lê.
create table caso_eventos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  caso_id uuid not null,
  em timestamptz not null,
  origem text not null check (origem in ('manual', 'conector', 'whatsapp')),
  conector text check (conector in ('datajud', 'djen', 'webhook', 'manual')),
  id_externo text,
  titulo_interno text not null check (length(titulo_interno) between 1 and 300),
  detalhe_interno text,
  texto_ao_cliente text check (length(texto_ao_cliente) <= 1000),
  visivel_ao_cliente boolean not null default false,
  revisado_por text references "user" ("id") on delete set null,
  revisado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (workspace_id, id),
  constraint caso_eventos_caso_fk foreign key (workspace_id, caso_id)
    references casos (workspace_id, id) on delete cascade,
  -- Evento de conector nasce invisível. Só aparece para o cliente com texto escrito e revisado por uma pessoa.
  check (not visivel_ao_cliente or (length(coalesce(texto_ao_cliente, '')) > 0 and revisado_em is not null)),
  check (origem <> 'conector' or conector is not null)
);
create unique index caso_eventos_externo_unico on caso_eventos (workspace_id, caso_id, conector, id_externo)
  where id_externo is not null;
create index caso_eventos_linha_idx on caso_eventos (workspace_id, caso_id, em desc);
select open_crm_proteger('caso_eventos');

-- Documentos: o checklist do caso (pendente até chegar) e os arquivos que vão e vêm.
create table caso_documentos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  caso_id uuid not null,
  nome text not null check (length(nome) between 1 and 200),
  item_checklist text,
  status text not null default 'pendente' check (status in ('pendente', 'recebido', 'conferido', 'recusado')),
  sentido text not null default 'do_cliente' check (sentido in ('do_cliente', 'para_cliente')),
  arquivo_ref text,
  tipo_mime text,
  tamanho_bytes bigint check (tamanho_bytes is null or tamanho_bytes between 0 and 52428800),
  enviado_por text check (enviado_por in ('cliente', 'equipe')),
  visivel_ao_cliente boolean not null default true,
  motivo_recusa text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (workspace_id, id),
  constraint caso_documentos_caso_fk foreign key (workspace_id, caso_id)
    references casos (workspace_id, id) on delete cascade,
  check (status = 'pendente' or arquivo_ref is not null),
  check (status <> 'recusado' or length(coalesce(motivo_recusa, '')) > 0)
);
create index caso_documentos_caso_idx on caso_documentos (workspace_id, caso_id, status);
create trigger caso_documentos_atualizado before update on caso_documentos
  for each row execute function tocar_atualizado_em();
select open_crm_proteger('caso_documentos');
