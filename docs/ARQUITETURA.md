# Football NFT — Arquitetura, Regras de Negócio e Tokenomics

Documento de referência (sem código). Escopo: jogo de gerenciamento tático de futebol
(estilo Brasfoot + Football Manager) com economia Web3: jogadores como NFTs e duelos X1
com aposta em escrow.

---

## 1. Visão do produto

- **Loop principal:** montar elenco → definir tática → disputar partidas (PvE e X1) → ganhar
  moedas e reputação → evoluir estádio/elenco → repetir.
- **Sessão curta:** uma partida simulada minuto a minuto (90 "ticks") com intervenção
  tática ao vivo (postura + intensidade).
- **Progressão longa:** temporada, ranking de reputação, valorização/envelhecimento do plantel.
- **Diferencial:** decisão tática importa mais que "pay to win" — vantagem de postura em
  pedra-papel-tesoura ampliado limita o peso do overall puro.

---

## 2. Arquitetura técnica

### 2.1 Camadas

```text
Cliente (React + TanStack Start)
  UI de clube / elenco / tática / partida ao vivo
  Simulador determinístico (replay a partir de seed)
        |
Server Functions (TanStack Start, runtime edge)
  Validação de ações, sorteio de seed, resolução oficial de partidas,
  escrow de X1, olheiro (gacha), transferências
        |
Lovable Cloud (Postgres + Auth + Storage + RLS)
  clubs, players, matches, match_events, wagers, ledger, seasons
        |
Camada Web3 (adaptador isolado)
  wallet link, mint/transfer de NFT, liquidação on-chain opcional
```

### 2.2 Princípios

- **Autoridade no servidor:** o cliente nunca decide resultado, recompensa ou raridade.
  O servidor sorteia a *seed*, roda a simulação canônica e persiste o resultado.
- **Simulação determinística:** `resultado = f(seed, forças dos setores, táticas por minuto)`.
  Mesma seed reproduz a mesma partida, permitindo replay barato no cliente e auditoria.
- **Web3 desacoplado:** toda a economia funciona com moeda interna e "NFT sombra"
  (registro no banco). O adaptador on-chain é plugável e opcional, para que o jogo seja
  jogável sem carteira.
- **Ledger em partida dobrada:** todo crédito/débito de moeda vira linha imutável em
  `ledger` (origem, destino, motivo, referência). Saldo do clube é derivado/reconciliado.

### 2.3 Modelo de dados (conceitual)

| Entidade | Conteúdo essencial |
| --- | --- |
| `club` | dono, nome, moedas, reputação, nível de estádio, tática atual |
| `player` | clube, posição, idade, tier, overall, atributos, stamina, desgaste, salário, valor, token opcional |
| `match` | tipo (PvE/X1), clubes, seed, placar, estatísticas, status |
| `match_event` | minuto, lado, tipo, texto (replay narrado) |
| `wager` | partida, valor apostado, estado do escrow, taxa, vencedor |
| `ledger` | valor, tipo (mint/burn/transfer), motivo, referências |
| `season` | janela temporal, tabela, prêmios |

### 2.4 Segurança

- RLS: cada dono lê/escreve apenas os próprios clubes e jogadores; partidas visíveis aos
  dois participantes; `ledger` é somente leitura para o usuário.
- Ações econômicas apenas via server functions autenticadas e idempotentes (chave de idempotência
  por ação para evitar duplo gasto por retry).
- Rate limit no olheiro e no X1; validação de propriedade do jogador antes de qualquer venda.
- Escrow nunca "confia" no cliente: liquidação só a partir do resultado persistido da partida.

---

## 3. Regras de negócio

### 3.1 Jogadores

- Posições: GOL, ZAG, LAT, MEI, ATA.
- Tiers e faixa de overall: base 40–62, médio 63–76, craque 77–92.
- Atributos: velocidade, finalização, passe, defesa, físico — enviesados pela posição.
- **Stamina (0–100):** cai por partida conforme intensidade e postura; recuperável com custo.
- **Desgaste (0–100):** permanente, cresce lentamente e reduz o rendimento efetivo.
- **Idade:** a cada temporada, jovens podem evoluir; após ~30 anos há declínio e maior risco de lesão.
- Rendimento efetivo = `overall × (stamina/100) × (1 − desgaste/250)`.

### 3.2 Tática

- Posturas: retranca, equilíbrio, ofensivo, contra-ataque, pressão alta.
- Vantagens (o de cima vence o de baixo): retranca e contra-ataque punem pressão alta e ofensivo;
  pressão alta pune equilíbrio e retranca; ofensivo pune retranca e equilíbrio; equilíbrio pune contra-ataque.
- Intensidade 1–10: amplia a força ofensiva e o consumo de stamina.
- Formações: 4-4-2, 4-3-3, 5-3-2, 3-5-2 — definem quantos titulares por setor.

### 3.3 Partida

- 90 minutos; a cada minuto, cada lado tem chance de criar oportunidade em função de
  ataque+meio próprios contra defesa+meio adversários, corrigida pela vantagem tática.
- Conversão depende do ataque contra o goleiro adversário; fator casa modesto.
- Posse é derivada da força de meio-campo ponderada pela postura.
- Eventos narrados alimentam o replay; troca de postura vale a partir do minuto seguinte.

### 3.4 Mercado e olheiro

- **Centro de formação (gacha):** 75% base, 20% médio, 5% craque; custo fixo em moedas.
- **Venda:** valor de mercado menos taxa da plataforma (parte queimada).
- **Transferência entre jogadores:** taxa percentual, sempre queimada.
- Limite de tamanho de elenco para impedir estoque infinito de NFTs.

### 3.5 X1 com escrow

1. Desafiante cria a aposta: valor é debitado e travado no escrow.
2. Oponente aceita: valor dele também é travado; partida agendada com seed do servidor.
3. Simulação canônica no servidor; empate resolve em prorrogação/pênaltis simulados.
4. Vencedor recebe o pote menos a taxa da plataforma; a taxa é queimada.
5. Timeout sem aceite ou falha de resolução devolve integralmente os valores travados.

---

## 4. Tokenomics

### 4.1 Ativos

- **Moeda interna (soft currency):** ganha jogando; usada em olheiro, recuperação, estádio, apostas.
- **Jogador-NFT:** ativo com escassez por tier, sujeito a envelhecimento e desgaste — não é ativo eterno.

### 4.2 Fontes (faucets)

| Fonte | Observação |
| --- | --- |
| Premiação de partida PvE | escalonada por dificuldade e reputação |
| Bilheteria | cresce com nível de estádio e reputação |
| Prêmios de temporada/ranking | orçamento fixo por temporada |
| Vitória em X1 | redistribuição entre jogadores, não emissão nova |

### 4.3 Sumidouros (sinks)

| Sumidouro | Efeito |
| --- | --- |
| Salários e manutenção de contrato | cobrança recorrente por rodada |
| Custo do olheiro | queima total |
| Taxa de transferência/venda | queima parcial |
| Taxa de entrada do X1 | queima total |
| Upgrade de estádio | queima total |
| Recuperação física | queima total |

### 4.4 Equilíbrio

- Meta: sinks ≥ faucets em regime, com folga pequena para progressão perceptível.
- Salários crescem de forma superlinear ao overall, penalizando acúmulo de craques.
- Envelhecimento e desgaste são o sink estrutural do lado dos NFTs (deflação de ativos).
- Métricas de acompanhamento: moeda emitida vs. queimada por dia, saldo médio por clube,
  preço médio por tier, taxa de retenção e volume de X1.

### 4.5 Antiabuso

- Detecção de conluio em X1 (pares recorrentes, resultados anômalos, contas novas).
- Cooldown entre apostas e teto de valor por reputação.
- Contas novas com faucet limitado até um mínimo de partidas PvE.

---

## 5. Roadmap

1. **MVP jogável (atual):** clube, elenco procedural, tática, olheiro 75/20/5, vendas com queima,
   estádio, partida ao vivo minuto a minuto — estado local.
2. **Backend:** Lovable Cloud com auth, persistência, ledger e simulação canônica no servidor.
3. **X1 com escrow:** matchmaking, aposta travada, liquidação e queima da taxa.
4. **Temporada:** liga, tabela, premiação, evolução/declínio por idade.
5. **Web3 opcional:** vínculo de carteira, mint dos jogadores, liquidação on-chain.

---

## 6. Riscos

- Inflação por faucets mal calibrados → mitigar com telemetria e ajuste de sinks.
- Percepção de pay-to-win → manter vantagem tática forte e teto de efeito do overall.
- Complexidade regulatória de apostas com valor real → manter moeda interna como padrão.
- Custo/latência on-chain → liquidação em lote e camada 2.
