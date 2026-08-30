# ETAPA 3 — Modo X1 em tempo real

Simulação **100% autoritativa no servidor**. O cliente é um terminal: envia
comandos táticos e recebe sincronizações. Nenhum minuto, chance, gol ou
liquidação é calculado no navegador.

## 1. Transporte

| Ambiente | Transporte | Observação |
| --- | --- | --- |
| MVP atual | server functions (`sync` a cada tick + `command`) | mesma máquina de estado do WS |
| Produção | WebSocket 1 conexão por partida (`/api/public/x1/ws`) | Cloudflare Durable Object por `match_id` mantém o estado |

O protocolo abaixo é idêntico nos dois: o `sync` do MVP entrega o mesmo payload
`MATCH_SYNC` que o WebSocket empurraria.

## 2. Envelope

```jsonc
{ "v": 1, "type": "MATCH_SYNC", "match_id": "uuid", "seq": 42, "ts": 1730000000, "payload": { } }
```

- `seq` é monotônico **por partida** e emitido pelo servidor. O cliente descarta
  qualquer mensagem com `seq` menor que o último aplicado (proteção contra replay/reordem).
- Toda mensagem cliente→servidor carrega `match_id` + `session_token` (token
  opaco entregue no `MATCH_JOINED`, nunca o `user_id`).

## 3. Servidor → Cliente

| type | Quando | Payload |
| --- | --- | --- |
| `MATCH_JOINED` | handshake aceito | `session_token`, clubes, escrow, `kickoff_at` |
| `MATCH_SYNC` | a cada minuto simulado (tick de 400 ms) | `minute`, `score`, `shots`, `possession`, `events[]` novos |
| `TACTIC_ACK` | comando aceito | `command_id`, `applies_at_minute`, tática efetiva |
| `TACTIC_REJECTED` | comando inválido/abusivo | `command_id`, `reason` |
| `MATCH_END` | minuto 90 | placar final, `winner`, `payout`, `fee_burned` |
| `ERROR` | token inválido, partida inexistente | `code`, `message` |

`MATCH_SYNC` é cumulativo por design: se o cliente ficar offline, ao reconectar
recebe `MATCH_SYNC` completo (`events[]` desde `since_seq`) — nunca há
recuperação de estado a partir do cliente.

## 4. Cliente → Servidor

| type | Payload | Validação no servidor |
| --- | --- | --- |
| `JOIN` | `match_id`, `auth` | escrow travado e pertence ao jogador |
| `SET_POSTURE` | `posture` | valor no enum das 5 posturas |
| `SET_FORMATION` | `formation` | valor no enum (`4-4-2`,`4-3-3`,`5-3-2`,`3-5-2`,`5-4-1`) |
| `SET_INTENSITY` | `intensity` | inteiro 1–10 |
| `SUBSTITUTE` | `out_player_id`, `in_player_id` | ambos no elenco; `out` em campo; `in` no banco; máx. 3 substituições; bloqueado após o minuto 90 |
| `PING` | — | responde `PONG`; conexão sem ping por 30 s é encerrada |

Comandos entram numa fila e **só passam a valer no minuto seguinte** — nunca
retroagem sobre um minuto já simulado.

## 5. Trava de estado (anti-manipulação)

1. **Fonte única de verdade**: `minute`, `score`, `shots`, `events`, `seed` e o
   resultado vivem só no servidor. O cliente não envia nada disso; se enviar, é ignorado.
2. **RNG oculto**: a `seed` da partida nunca sai do servidor (o payload público
   é filtrado). Sem a seed o cliente não consegue prever nem refazer a simulação.
3. **Relógio do servidor**: o avanço de minutos é derivado de `kickoff_at` +
   tempo decorrido no servidor. Um cliente que chame `sync` 100×/s não acelera
   nem atrasa a partida (idempotente por minuto).
4. **Whitelist de comandos**: apenas os tipos e valores da tabela acima; qualquer
   outro campo é descartado antes da desserialização (sem `Object.assign` do payload).
5. **Rate limit**: máx. 1 comando tático a cada 800 ms por sessão; excedentes
   recebem `TACTIC_REJECTED` com `reason: "rate_limited"`.
6. **Escrow imutável**: `stake` é lido do registro da partida (travado no
   matchmaking), nunca do payload do cliente. Liquidação é idempotente por
   `idempotency_key` — reconexão ou duplo `MATCH_END` não paga duas vezes.
7. **Autorização por sessão**: o `session_token` amarra a conexão a um dos dois
   lados; comandos para o lado adversário são rejeitados.
8. **Elenco autoritativo**: em produção o elenco vem do banco (`players` do
   clube), não do payload — o cliente não pode inflar atributos.

## 6. Ciclo de uma partida

```text
JOIN ──▶ MATCH_JOINED (escrow travado, kickoff_at)
        │
        ├── tick 400ms ──▶ MATCH_SYNC (min 1..90, eventos narrados)
        │
        ├── SET_POSTURE / SUBSTITUTE ──▶ TACTIC_ACK (applies_at_minute = min+1)
        │
        └── min 90 ──▶ MATCH_END (placar, payout, taxa queimada) ──▶ conexão fechada
```

## 7. Falhas e reconexão

- Queda de conexão não pausa a partida: o relógio do servidor continua e o
  cliente recebe o estado completo ao reconectar (`JOIN` com `since_seq`).
- Abandono: sem reconexão até o minuto 90, o resultado simulado vale — não há W.O.
- Indisponibilidade do servidor antes do minuto 90: a partida é marcada
  `REFUNDED` e o escrow volta integral aos dois lados.
