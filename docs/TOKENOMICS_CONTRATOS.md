# Etapa 4 — Tokenomics e Arquitetura de Contratos

Documento de design. Nenhum contrato é implantado no MVP: a camada Web3 fica atrás de um
adaptador (`Web3Adapter`) cuja implementação atual é simulada no backend. Os contratos abaixo
definem o alvo on-chain e, principalmente, as **invariantes** que o backend já respeita hoje.

---

## 1. Visão geral dos contratos

| Contrato | Responsabilidade | Estado |
| --- | --- | --- |
| `FCoin` (ERC-20) | Moeda do jogo. `mint` restrito a `MINTER_ROLE` (tesouraria de recompensas), `burn` público para o próprio saldo. | alvo |
| `PlayerNFT` (ERC-721) | Atleta tokenizado. Metadados imutáveis (atributos base, tier, seed) + estado mutável on-chain (idade, desgaste, contrato). | alvo |
| `X1Escrow` | Trava de aposta, liquidação por resultado assinado pelo backend, queima da taxa. | alvo |
| `Marketplace` | Venda/leilão de `PlayerNFT` com royalty + queima de taxa. | alvo |
| `AcademyMinter` | Gacha do centro de formação: consome `FCoin`, minta `PlayerNFT` com aleatoriedade verificável. | alvo |

Papéis: `ORACLE_ROLE` (assina resultados), `MINTER_ROLE`, `PAUSER_ROLE`, `TREASURY`.
Todos sob um `TimelockController` + multisig; nenhuma chave única pode mintar moeda.

---

## 2. `X1Escrow` — ciclo de vida

```text
   createMatch(matchId, stakeAmount, deadline)
            │  (backend, ORACLE_ROLE)
            ▼
   ┌──────────────┐  join(matchId) x2   ┌────────────┐
   │   CREATED    │ ──────────────────▶ │   LOCKED   │
   └──────────────┘   (transferFrom)    └────────────┘
            │                                 │
            │ deadline sem 2º jogador         │ settle(result, signature)
            ▼                                 ▼
   ┌──────────────┐                    ┌────────────┐
   │   CANCELED   │ ◀── timeout ─────  │  SETTLED   │
   │ (refund 100%)│                    │ (payout+🔥) │
   └──────────────┘                    └────────────┘
```

### 2.1 Estado

```solidity
struct Match {
    bytes32 id;            // keccak(matchId do backend) — idempotência
    address p1;
    address p2;
    uint128 stake;         // por jogador
    uint64  joinDeadline;  // cancelamento automático
    uint64  settleDeadline; // após isso, refund 100% (proteção contra oráculo offline)
    uint8   state;         // CREATED|LOCKED|SETTLED|CANCELED
}
```

### 2.2 Lock

1. Backend cria a partida com `matchId` determinístico (o mesmo do registro autoritativo).
2. Cada jogador chama `join(matchId)`; o contrato faz `FCoin.transferFrom(msg.sender, address(this), stake)`.
3. `LOCKED` só quando `p1 != p2` e ambos os stakes estão custodiados. Pote = `2 * stake`.
4. Enquanto `LOCKED`, ninguém saca. O saldo travado não conta para nenhuma outra operação.

### 2.3 Resultado assinado pelo backend

O simulador é autoritativo (Etapa 3) e nunca roda on-chain. Ele assina um resultado EIP-712:

```solidity
struct MatchResult {
    bytes32 matchId;
    uint8   homeGoals;
    uint8   awayGoals;
    address winner;    // address(0) = empate
    bytes32 logHash;   // keccak(logs minuto a minuto + seed) — auditoria
    uint64  nonce;     // == 1 por matchId, previne replay
    uint64  expiry;
}
```

`settle(result, signature)`:
1. `require(state == LOCKED)`.
2. `require(block.timestamp <= result.expiry)`.
3. `require(ecrecover(digest) has ORACLE_ROLE)` — `digest` inclui `chainId` e o endereço do contrato.
4. `require(!usedResult[matchId])` → marca antes de qualquer transferência (idempotência).
5. `require(result.winner == p1 || == p2 || == address(0))`.
6. Distribui, depois emite `Settled(matchId, winner, payout, burned, logHash)`.

Ordem obrigatória: **checks → state update → transfers** (guarda contra reentrância; `nonReentrant`
mesmo com ERC-20 confiável).

### 2.4 Distribuição e queima

```text
pot        = stake * 2
feeBps     = 500 … 1000   (5% … 10%, governança, teto rígido MAX_FEE_BPS = 1000)
fee        = pot * feeBps / 10_000
burn       = fee * burnShareBps / 10_000     // padrão 70% do fee é queimado
treasury   = fee - burn                      // custeia infra e recompensas
payout     = pot - fee                       // vencedor
```

- **Vitória:** `payout` ao vencedor, `burn` para `FCoin.burn`, `treasury` ao cofre.
- **Empate:** devolve `stake` a cada jogador e cobra `drawFeeBps` (padrão 100 = 1%) só para
  desincentivar o "empate combinado" de farm. Sem empate gratuito, sem punição desproporcional.
- **Cancelamento / oráculo offline após `settleDeadline`:** refund integral, taxa zero.
- Escala da taxa por stake é proibida (evita engenharia de aposta); o `feeBps` é global.

Invariante contábil verificada por teste de propriedade:
`payout + burn + treasury == pot` e `FCoin.balanceOf(escrow) == Σ stakes de partidas LOCKED`.

### 2.5 O que o backend já garante hoje (versão simulada)

- `matchId` único + flag `settled` → liquidação idempotente.
- Stake lido do registro do servidor, nunca do cliente.
- Taxa de 5% aplicada como queima contábil no ledger de moedas.
- `logHash` equivalente: seed + logs persistidos para auditoria do resultado.

---

## 3. Ciclo de vida do NFT — controle de hiperinflação

O risco não é o preço do atleta cair: é a **oferta crescer mais rápido que a demanda**. O desenho
ataca isso pelos dois lados (emissão limitada + destruição contínua).

### 3.1 Estados

```text
 SCOUTED ──mint──▶ ACTIVE ──idade/desgaste──▶ DECLINING ──▶ RETIRED (burn)
                     │                             │
                     ├── LISTED (marketplace) ─────┘
                     └── LOCKED (em partida X1 / contrato vigente)
```

- `ACTIVE`: jogável, pode ser listado e emprestado.
- `LOCKED`: não transferível durante partida ou janela de contrato — impede vender um atleta
  no meio de um X1.
- `DECLINING`: após `peakAge`, atributos aplicam decaimento determinístico por temporada.
- `RETIRED`: `burn` do token. Devolve ao dono um item de "legado" (bônus de formação), então
  aposentar é a escolha racional — a queima não é sentida como perda pura.

### 3.2 Freios de emissão

1. **Custo crescente de scout:** o preço em `FCoin` do gacha sobe por dono e por temporada
   (`cost = base * 1.15^scoutsNaTemporada`), com reset parcial. Farmar elenco fica caro rápido.
2. **Teto de elenco:** máximo de atletas por clube depende do nível do CT. Excedente exige
   venda, empréstimo ou aposentadoria — a oferta encontra um limite estrutural.
3. **Cota global por temporada:** `AcademyMinter` tem `maxMintsPerSeason` derivado do número de
   clubes ativos, não da demanda de compra. Sem cota, o gacha vira torneira infinita.
4. **Raridade por cota, não só por probabilidade:** tier Craque tem cota absoluta na temporada;
   esgotada, o roll alto rebaixa para Médio. Isso é o que preserva o valor do topo.
5. **Aleatoriedade verificável:** VRF (ou commit-reveal com `blockhash` futuro) para o tier —
   backend não escolhe quem sai.

### 3.3 Sumidouros permanentes (fora do escrow)

| Sumidouro | Efeito | Queima |
| --- | --- | --- |
| Salário/renovação de contrato | por temporada, proporcional ao valor do atleta | 100% |
| Recuperação de desgaste | opcional, evita declínio precoce | 100% |
| Taxa de transferência no marketplace | 5% do preço | 70% queima / 30% tesouraria |
| Upgrade de estádio/CT | progressão | 100% |
| Entrada de X1 | taxa da seção 2.4 | 70% queima |
| Aposentadoria | queima do NFT | remove oferta |

### 3.4 Envelhecimento e desgaste

- `age` avança por temporada (não por partida) → previsível para o mercado.
- `wear` cresce por minutos jogados; acima de um limiar, reduz stamina máxima permanentemente.
- Após `age > retireAge` ou `wear == MAX`, o atleta só sai de `DECLINING` via `RETIRED`.
- Metadados base (seed, tier, atributos de nascimento) são imutáveis; apenas o estado degrada.
  Assim o histórico do token permanece auditável.

### 3.5 Anti-abuso do marketplace

- Preço mínimo de listagem = piso de valor do tier (bloqueia lavagem a 1 moeda).
- Taxa cobrada no preço de venda, não no lucro — wash trading paga taxa e queima em cada volta.
- `LOCKED` bloqueia transferência durante partidas e por `N` horas após um X1 liquidado.
- Royalty do minter em toda revenda, também com parcela queimada.

---

## 4. Equilíbrio a monitorar

Métricas de saúde, avaliadas por temporada:

- `emissão/queima` de `FCoin` — meta entre 0.9 e 1.1; acima de 1.3 por duas temporadas, aumentar sumidouros.
- `NFTs mintados / NFTs queimados` — meta ≤ 1.0 em regime estável.
- Preço mediano por tier — queda > 30% em duas temporadas indica excesso de oferta: reduzir cota global.
- Volume de X1 e taxa efetiva queimada.

Alavancas de governança (todas com timelock): `feeBps` (5–10%), `burnShareBps`, `maxMintsPerSeason`,
cota de Craque, custo base do scout, `retireAge`.

---

## 5. Riscos e mitigação

| Risco | Mitigação |
| --- | --- |
| Oráculo comprometido assina resultado falso | multisig + `ORACLE_ROLE` rotativo, `logHash` público auditável, `settleDeadline` com refund |
| Oráculo offline | refund automático após `settleDeadline` |
| Replay de resultado | `usedResult[matchId]` + `nonce` + `expiry` + domínio EIP-712 com `chainId` |
| Conluio em X1 (dois wallets do mesmo dono) | taxa também no empate, pareamento por força de elenco, limites de frequência por wallet |
| Reentrância na distribuição | checks-effects-interactions + `nonReentrant` |
| Hiperinflação de atletas | cota global, teto de elenco, custo crescente, aposentadoria incentivada |
| Taxa abusiva por governança | `MAX_FEE_BPS = 1000` imutável no contrato |
