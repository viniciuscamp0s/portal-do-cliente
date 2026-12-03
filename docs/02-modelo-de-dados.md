# Modelo de dados

Seis tabelas guardam tudo o que o portal precisa saber sobre um caso. Este documento traz o modelo em SQL genérico
(Postgres 13 ou mais novo), que serve para qualquer CRM. Quem usa o OPEN-CRM tem a versão pronta, no padrão dele, em
`adaptadores/open-crm/migrations/`.

## A ideia em uma frase

O seu CRM continua dono do cadastro (contato, funil, responsável). O portal guarda só o que o CRM não tem: o caso, a
linha do tempo dele, os documentos, o login do cliente, o que é vigiado e a fila de mensagens.

Por isso as tabelas apontam para o CRM por **referência** (`contato_ref`, `negocio_ref`, `responsavel_ref`): o id que o
seu CRM usa, guardado em texto. Não há chave estrangeira para fora, porque quem manda no cadastro é o CRM.

## As seis tabelas

| Tabela | Uma linha por | Para que serve |
|---|---|---|
| `casos` | caso | O trabalho do escritório para um cliente: título, área, etapa, próximo passo, responsável, número do processo |
| `caso_eventos` | fato do caso | A linha do tempo. Dois textos separados: o interno e o que o cliente lê |
| `caso_documentos` | documento | O checklist (pendente até chegar) e os arquivos que vão e vêm |
| `caso_acessos` | tentativa de login | Código de 6 dígitos pelo WhatsApp ou link mágico por e-mail, com validade e limite de tentativas |
| `caso_monitoramentos` | coisa vigiada | Um processo no DataJud, uma OAB no DJEN, um sistema que manda webhook |
| `caso_mensagens` | mensagem ao cliente | A fila de envio ativo: rascunho, aprovada, agendada, enviada |

## Regras que o banco impõe sozinho

O banco recusa o que não pode acontecer, mesmo que o código do portal tenha um erro. Cada regra abaixo está no SQL
como `check`, chave estrangeira composta ou índice único.

| Regra | Onde |
|---|---|
| Evento que veio de conector nasce **invisível** ao cliente | `caso_eventos.visivel_ao_cliente` começa em falso |
| Evento só fica visível com texto ao cliente escrito **e** revisado por uma pessoa | `check` em `caso_eventos` (`texto_ao_cliente` e `revisado_em`) |
| O mesmo andamento lido duas vezes não duplica | Índice único em (`caso_id`, `conector`, `id_externo`) |
| Mensagem só vai para a fila de envio depois de aprovada | `check` em `caso_mensagens` (status `agendada` ou `enviada` pede `aprovada_em`) |
| A mesma mensagem não sai duas vezes (resumo da semana, lembrete) | Índice único em `chave_unica` |
| Documento marcado como recebido tem arquivo | `check` em `caso_documentos` |
| Documento recusado tem motivo | `check` em `caso_documentos` |
| No máximo 5 tentativas de código; o código expira | `check` em `caso_acessos` |
| Caso encerrado tem data de encerramento, e o contrário também | `check` em `casos` |
| Um escritório nunca enxerga o caso de outro | Chave composta (`tenant_id`, `id`) em todas as ligações; RLS opcional no fim do SQL |

## Como o cliente entra e o que ele enxerga

1. A pessoa informa o telefone. O portal procura o contato no CRM, cria uma linha em `caso_acessos` com o hash do código
   e manda os 6 dígitos pelo WhatsApp. O código vale 10 minutos.
2. Errou 5 vezes, o código morre e é preciso pedir outro.
3. Acertou, o portal abre uma sessão por cookie assinado (o modelo não guarda sessão: ela mora no cookie, com validade curta).
4. A tela mostra só `casos` do `contato_ref` daquela pessoa, só `caso_eventos` com `visivel_ao_cliente`, e só
   `caso_documentos` com `visivel_ao_cliente`. Os campos `titulo_interno`, `detalhe_interno` e tudo o que é interno
   nunca saem na resposta do servidor.

Detalhes da tela em `docs/03-portal-do-cliente.md`.

## O SQL

Conferido: o arquivo foi aplicado em um Postgres limpo e cada regra da tabela acima foi conferida
com uma tentativa que o banco recusa.

```sql
-- Portal do cliente: modelo de dados genérico (Postgres 13 ou mais novo).
-- Rode no mesmo banco do seu CRM (schema próprio "portal") ou em um banco à parte.
-- O CRM é externo a este modelo: contato, negócio e responsável entram como REFERÊNCIA (o id que o seu CRM usa, em texto),
-- sem chave estrangeira, porque quem manda no cadastro é o CRM.
-- tenant_id separa um escritório de outro. Instalação de um escritório só: use sempre o mesmo valor, ou apague a coluna.

create schema if not exists portal;

-- Um caso: o trabalho que o escritório faz para um cliente (um processo, uma declaração, um tratamento, um projeto).
create table portal.casos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  contato_ref text not null,                 -- id do contato (o cliente) no seu CRM
  negocio_ref text,                          -- id do negócio ou card no funil do seu CRM
  titulo text not null check (length(titulo) between 1 and 200),
  tipo text not null,                        -- área ou serviço, a chave do pacote (ex.: trabalhista)
  status text not null default 'ativo' check (status in ('ativo', 'pausado', 'encerrado')),
  etapa text not null,                       -- chave da etapa do funil (pacotes/<segmento>/funil.json)
  etapa_ao_cliente text,                     -- como o cliente lê a etapa, em linguagem simples
  proximo_passo_cliente text,                -- uma frase: o que acontece agora ou o que o cliente precisa fazer
  proximo_prazo date,                        -- próximo prazo ou audiência (uso interno e lembretes)
  responsavel_ref text,                      -- id de quem cuida do caso no seu CRM
  referencia_externa text,                   -- número do processo (CNJ) ou protocolo em outro sistema
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  encerrado_em timestamptz,
  unique (tenant_id, id),
  check ((status = 'encerrado') = (encerrado_em is not null))
);
create index casos_contato_idx on portal.casos (tenant_id, contato_ref);
create index casos_ativos_idx on portal.casos (tenant_id, status, proximo_prazo);
create unique index casos_referencia_unica on portal.casos (tenant_id, referencia_externa) where referencia_externa is not null;

-- A linha do tempo do caso. Dois textos separados: o interno (técnico, completo) e o que o cliente lê.
create table portal.caso_eventos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  caso_id uuid not null,
  em timestamptz not null,                   -- quando o fato aconteceu (não quando foi lançado)
  origem text not null check (origem in ('manual', 'conector', 'whatsapp')),
  conector text check (conector in ('datajud', 'djen', 'webhook', 'manual')),
  id_externo text,                           -- o "id" do evento que o conector entregou; evita duplicar
  titulo_interno text not null check (length(titulo_interno) between 1 and 300),
  detalhe_interno text,
  texto_ao_cliente text check (length(texto_ao_cliente) <= 1000),
  visivel_ao_cliente boolean not null default false,
  revisado_por_ref text,                     -- quem aprovou o texto ao cliente
  revisado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, caso_id) references portal.casos (tenant_id, id) on delete cascade,
  -- Evento de conector nasce invisível. Só aparece para o cliente com texto escrito e revisado por uma pessoa.
  check (not visivel_ao_cliente or (length(coalesce(texto_ao_cliente, '')) > 0 and revisado_em is not null)),
  check (origem <> 'conector' or conector is not null)
);
create unique index caso_eventos_externo_unico on portal.caso_eventos (tenant_id, caso_id, conector, id_externo) where id_externo is not null;
create index caso_eventos_linha_idx on portal.caso_eventos (tenant_id, caso_id, em desc);

-- Documentos: o checklist do caso (pendente até chegar) e os arquivos que vão e vêm.
create table portal.caso_documentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  caso_id uuid not null,
  nome text not null check (length(nome) between 1 and 200),
  item_checklist text,                       -- chave do documento no checklist do pacote
  status text not null default 'pendente' check (status in ('pendente', 'recebido', 'conferido', 'recusado')),
  sentido text not null default 'do_cliente' check (sentido in ('do_cliente', 'para_cliente')),
  arquivo_ref text,                          -- onde o arquivo está guardado (chave do seu armazenamento, nunca um link público)
  tipo_mime text,
  tamanho_bytes bigint check (tamanho_bytes is null or tamanho_bytes between 0 and 52428800),
  enviado_por text check (enviado_por in ('cliente', 'equipe')),
  visivel_ao_cliente boolean not null default true,
  motivo_recusa text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, caso_id) references portal.casos (tenant_id, id) on delete cascade,
  check (status = 'pendente' or arquivo_ref is not null),
  check (status <> 'recusado' or length(coalesce(motivo_recusa, '')) > 0)
);
create index caso_documentos_caso_idx on portal.caso_documentos (tenant_id, caso_id, status);

-- Login do cliente: um código de 6 dígitos pelo WhatsApp ou um link mágico por e-mail. Nunca senha.
-- Só guardamos o hash do código ou do token. Quem lê o banco não consegue entrar como o cliente.
create table portal.caso_acessos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  contato_ref text not null,
  canal text not null check (canal in ('whatsapp', 'email')),
  destino_mascarado text not null,           -- ex.: ******8888 ou a***@dominio.com.br (só para mostrar na tela)
  segredo_hash text not null,                -- sha256(código ou token + segredo do servidor)
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  tentativas integer not null default 0 check (tentativas between 0 and 5),
  usado_em timestamptz,
  ip_hash text,
  unique (tenant_id, id),
  check (expira_em > criado_em)
);
create index caso_acessos_contato_idx on portal.caso_acessos (tenant_id, contato_ref, criado_em desc);

-- O que o portal vigia sozinho: um processo no DataJud, uma OAB no DJEN, um sistema que manda webhook.
create table portal.caso_monitoramentos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  caso_id uuid not null,
  conector text not null check (conector in ('datajud', 'djen', 'webhook', 'manual')),
  referencia text not null,                  -- número do processo, OAB-12345-SP, protocolo...
  ativo boolean not null default true,
  ultima_leitura_em timestamptz,
  ultimo_hash text,                          -- resumo do último estado lido (muda quando algo novo chega)
  ultimo_erro text,
  erros_seguidos integer not null default 0 check (erros_seguidos >= 0),
  criado_em timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, caso_id, conector, referencia),
  foreign key (tenant_id, caso_id) references portal.casos (tenant_id, id) on delete cascade
);

-- Fila de mensagens para o cliente (envio ativo). Nada sai sem passar por aqui: é o rastro e a trava contra repetição.
create table portal.caso_mensagens (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  caso_id uuid not null,
  contato_ref text not null,
  evento_id uuid,                            -- o evento da linha do tempo que originou a mensagem, se houver
  modelo_id text,                            -- id da mensagem-modelo do pacote (mensagens.json)
  tipo text not null check (tipo in ('evento', 'resumo_semanal', 'lembrete_documento', 'lembrete_prazo', 'lembrete_reuniao', 'manual')),
  texto text not null check (length(texto) between 1 and 1500),
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovada', 'agendada', 'enviada', 'falhou', 'cancelada')),
  agendada_para timestamptz,                 -- sempre dentro do horário permitido (seg a sex 08h-18h, sáb 09h-12h, nunca domingo)
  enviada_em timestamptz,
  tentativas integer not null default 0 check (tentativas between 0 and 5),
  erro text,
  chave_unica text,                          -- ex.: resumo:<caso>:<semana>; impede a mesma mensagem duas vezes
  aprovada_por_ref text,
  aprovada_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, caso_id) references portal.casos (tenant_id, id) on delete cascade,
  foreign key (tenant_id, evento_id) references portal.caso_eventos (tenant_id, id) on delete set null (evento_id),
  check (status not in ('agendada', 'enviada') or aprovada_em is not null),
  check (status <> 'enviada' or enviada_em is not null)
);
create unique index caso_mensagens_chave_unica on portal.caso_mensagens (tenant_id, chave_unica) where chave_unica is not null;
create index caso_mensagens_fila_idx on portal.caso_mensagens (agendada_para) where status = 'agendada';
create index caso_mensagens_caso_idx on portal.caso_mensagens (tenant_id, caso_id, criado_em desc);

-- Atualiza atualizado_em sozinho.
create or replace function portal.tocar_atualizado_em() returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end
$$;
create trigger casos_atualizado before update on portal.casos for each row execute function portal.tocar_atualizado_em();
create trigger caso_documentos_atualizado before update on portal.caso_documentos for each row execute function portal.tocar_atualizado_em();

-- OPCIONAL, recomendado com mais de um escritório no mesmo banco: isolamento por linha (RLS).
-- O app grava o escritório da transação com:  select set_config('app.tenant_id', '<uuid>', true);
-- e conecta com um papel que NÃO é dono das tabelas (dono ignora RLS).
-- do $$
-- declare t text;
-- begin
--   foreach t in array array['casos', 'caso_eventos', 'caso_documentos', 'caso_acessos', 'caso_monitoramentos', 'caso_mensagens'] loop
--     execute format('alter table portal.%I enable row level security', t);
--     execute format('create policy escritorio_isolado on portal.%I using (tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid) with check (tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid)', t);
--   end loop;
-- end
-- $$;
```

## Como encaixar no seu CRM

| Seu CRM | O que fazer |
|---|---|
| Usa Postgres e deixa criar tabelas | Rode o SQL no mesmo banco. As tabelas ficam no schema `portal`, sem tocar nas dele |
| Tem Postgres, mas você não quer misturar | Crie um banco só para o portal e rode o SQL nele |
| Não deixa criar tabela (CRM de nuvem fechado) | Suba um Postgres pequeno (Supabase e Neon têm plano grátis) só para o portal. O CRM continua com o cadastro e conversa com o portal por API e webhook |
| Usa o OPEN-CRM | Copie `adaptadores/open-crm/migrations/` para `custom/migrations/` dele |

Depois de rodar, preencha `tenant_id` sempre com o mesmo valor (um escritório só) ou com o id de cada escritório (vários).

## Como os conectores falam com essas tabelas

Os conectores (`docs/05-conectores.md`) não gravam no banco. Eles entregam eventos em JSON por webhook, e um pequeno
receptor do seu lado faz isto, nessa ordem:

1. Acha o caso pela `referencia_externa` (o número do processo) em `casos`.
2. Insere em `caso_eventos` com `origem = 'conector'`, `conector`, `id_externo` (o `id` do evento) e `visivel_ao_cliente = false`.
   Se o índice único recusar, é repetição: ignore.
3. Avisa a equipe (tarefa no CRM) de que há andamento novo para revisar.
4. A pessoa escreve ou aprova o `texto_ao_cliente`, marca o evento como visível e, se quiser avisar pelo WhatsApp,
   cria a linha em `caso_mensagens` (modelo da `skill explicar-ao-cliente`).
