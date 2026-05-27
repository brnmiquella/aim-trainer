# Aim Trainer — Design Spec
**Data:** 2026-05-27

## Visão Geral

Aim trainer web para treino de mira, estilo aimtrainer.io. Compartilhável com amigos via link (deploy Railway/Render). Sem login — usuário digita um apelido antes de jogar. Ranking por modo de jogo, top 10.

---

## Arquitetura

```
D:\claude\aim-trainer\
├── server.js              ← Express + SQLite, serve arquivos estáticos
├── database.js            ← inicialização do banco SQLite
├── routes/
│   └── scores.js          ← rotas GET/POST do ranking
├── public/
│   ├── index.html         ← menu + seleção de modo + campo de apelido
│   ├── game.html          ← arena de jogo
│   ├── leaderboard.html   ← ranking por modo
│   ├── style.css          ← tema Red Tactical (dark + vermelho)
│   └── game.js            ← lógica de alvos, timer, pontuação
└── package.json
```

**Stack:**
- Backend: Node.js + Express
- Banco: SQLite via `better-sqlite3`
- Frontend: HTML/CSS/JS vanilla (sem framework)
- Deploy: Railway ou Render (grátis)

---

## Frontend — Telas

### 1. Menu (`index.html`)
- Logo / título "AIM TRAINER"
- Campo de texto: apelido (obrigatório, max 20 chars)
- Seleção de modo: 3 cards clicáveis (Precision / Reflex / Moving Targets)
- Botão "JOGAR" (desabilitado até preencher apelido + selecionar modo)
- Link para ranking

### 2. Arena (`game.html`)
- **HUD fixo no topo:** `[⏱ 00:60] — [SCORE: 0] — [ACC: 0%]`
- Fundo preto, cursor crosshair
- Alvos: círculos vermelhos com glow
- Clique no alvo: +10 pontos, alvo some com animação
- Clique fora do alvo: -0 pontos, conta como erro
- Alvo some sozinho após o tempo-limite (conta como miss)
- Ao terminar: modal com resultado (score, accuracy, hits, misses) + botão "SALVAR NO RANKING"
- **Accuracy** = `Math.round((hits / (hits + misses)) * 100)` — misses incluem cliques errados e alvos que sumiram sozinhos

### 3. Ranking (`leaderboard.html`)
- Tabs: Precision | Reflex | Moving Targets
- Tabela: posição, apelido, score, accuracy, data
- Top 10 por modo
- Botão "JOGAR DE NOVO"

---

## Modos de Jogo

| Modo | Alvos | Tamanho | Tempo de vida | Movimento |
|---|---|---|---|---|
| **Precision** | 1 por vez | Grande (60px) | 2s | Parado |
| **Reflex** | 1 por vez | Pequeno (30px) | 0,8s | Parado |
| **Moving Targets** | 2-3 simultâneos | Médio (40px) | 2s | Sim (começa 2px/frame, +0,2px a cada 10s) |

**Duração de cada rodada:** 60 segundos fixo.

---

## Backend — API

### `POST /api/scores`
```json
{ "nickname": "andro", "mode": "reflex", "score": 480, "accuracy": 82 }
```
Salva no banco. Retorna `{ success: true }`.

### `GET /api/scores/:mode`
Retorna top 10 do modo especificado:
```json
[{ "nickname": "andro", "score": 480, "accuracy": 82, "created_at": "2026-05-27" }]
```

---

## Banco de Dados — SQLite

```sql
CREATE TABLE scores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname   TEXT NOT NULL,
  mode       TEXT NOT NULL CHECK(mode IN ('precision','reflex','moving')),
  score      INTEGER NOT NULL,
  accuracy   INTEGER NOT NULL,
  created_at TEXT DEFAULT (date('now'))
);
```

---

## Visual — Tema Red Tactical

- Fundo: `#0a0a0a`
- Alvos: `#cc2200` com `box-shadow: 0 0 10px rgba(200,34,0,0.6)`
- Acento / borda HUD: `#cc2200`
- Texto primário: `#ffffff`
- Texto secundário: `#888888`
- Fonte: `monospace` (Courier New ou system-mono)
- Cursor na arena: `crosshair`

---

## Deploy

1. Subir repositório no GitHub
2. Conectar ao Railway ou Render
3. Configurar `start` script: `node server.js`
4. Variável de ambiente: `PORT` (Railway injeta automaticamente)
5. SQLite persiste no disco do serviço (Railway suporta volume)
