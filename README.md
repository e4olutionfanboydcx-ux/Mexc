# Mexc

MCP-Anbindung an die MEXC-Kryptobörse für Claude Code.

## Gewählter MCP-Server: `ccxt-mcp`

Verglichen wurden mehrere MEXC-MCP-Optionen (Stand 09/2026):

| Server | Umfang | Bewertung |
|---|---|---|
| `RyanLisse/mexc-mcp-server` | 12 Tools, nur MEXC (Market, Trading, Account) | Solide, aber Nischenprojekt, keine Sicherheits-Tiers |
| `kukapay/mexc-announcements-mcp` | Nur Exchange-Announcements | Zu eng (kein Trading/Market Data) |
| `nayshins/mcp-server-ccxt` | Nur Marktdaten (7 Tools), 10 Börsen | Kein Trading/Account-Zugriff |
| **`ccxt-mcp` (offiziell, `ccxt/ccxt`)** | **~25 Tools über Market/Read/Trading/Funds/WebSocket-Tiers, 100+ Börsen inkl. MEXC** | **Gewählt** – am funktionsreichsten, offiziell vom CCXT-Team, aktiv gepflegt, granulares Opt-in-Sicherheitsmodell |

`ccxt-mcp` deckt für MEXC ab: Ticker/Orderbook/OHLCV/Trades (öffentlich), Kontostand/Orders/Positionen (Lesezugriff mit Keys), Order erstellen/ändern/stornieren, Leverage/Margin, Ein-/Auszahlungen, sowie Live-Streaming via `watch_*`-Tools.

## Konfiguration (`.mcp.json`)

Bereits im Repo hinterlegt (keine Secrets enthalten):

```json
{
  "mcpServers": {
    "ccxt": {
      "command": "npx",
      "args": ["-y", "ccxt-mcp"]
    }
  }
}
```

## MEXC-API-Keys hinterlegen (lokal, NICHT ins Repo committen)

API-Keys gehören niemals in den Chat oder ins Repo. Lege stattdessen lokal an:

`~/.config/ccxt-mcp/config.json` (Linux) bzw. `~/Library/Application Support/ccxt-mcp/config.json` (macOS):

```json
{
  "accounts": {
    "mexc-main": {
      "exchange": "mexc",
      "apiKey": "DEIN_MEXC_API_KEY",
      "secret": "DEIN_MEXC_SECRET",
      "trading": true
    }
  }
}
```

Alternativ per Umgebungsvariablen: `MEXC_APIKEY`, `MEXC_SECRET`.

- Ohne Keys: nur öffentliche Marktdaten (Ticker, Orderbook, OHLCV).
- `"trading": true` aktiviert Trading nur im Sandbox/Testnet-Modus.
- Für echtes Live-Trading zusätzlich `"trading": "live"` **und** `"maxOrderValue": <Zahl>` setzen (bewusste Sicherheitsschranke).
- Für Ein-/Auszahlungen: `"funds": "live"` + `"maxTransferValue": <Zahl>`.

## Hinweis zu diesem Sandbox-Environment

Ein Testaufruf aus dieser Remote-Session gegen `api.mexc.com` wurde vom Netzwerk-Egress-Proxy blockiert (Host nicht in der Allowlist). Für eine funktionierende Live-Verbindung muss `api.mexc.com` (ggf. auch `contract.mexc.com`, `wbs-api.mexc.com` für WebSocket) in den Netzwerk-Einstellungen des Environments freigegeben werden. Lokal (eigener Rechner) besteht diese Einschränkung nicht.
