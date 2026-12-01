# LocalListener backend

An off-the-shelf remote backend for LocalListener. Point the app at it under
**Settings → Advanced → Third-party backend** and your tracks and playlists
live on this server instead of the device.

## Run

```sh
cd src-backend
cargo run --release
```

The server listens on `http://0.0.0.0:8090` and stores everything under
`./data` (a `db.json` for metadata plus plain files for audio and artwork).

## Configuration

| Env var | Default | Meaning |
|---|---|---|
| `LOCALPLAYER_PORT` | `8090` | Listen port |
| `LOCALPLAYER_HOST` | `127.0.0.1` | Bind address. Use `0.0.0.0` only when intentionally serving other machines. |
| `LOCALPLAYER_DATA` | `./data` | Data directory |
| `LOCALPLAYER_TOKEN` | *(unset)* | Optional bearer token. When set, every request must send `Authorization: Bearer <token>`. The server logs a warning when unset. |
| `LOCALPLAYER_CORS_ORIGINS` | local app origins | Comma-separated browser origins allowed to call the API. |
| `LOCALPLAYER_AI_BACKEND` | *(unset)* | `anthropic` or `ollama`. Enables `/api/ai/*` so the app's metadata assistant can pick "3rd-party backend" and never touch an AI key itself. |
| `LOCALPLAYER_ANTHROPIC_KEY` | — | Required when `LOCALPLAYER_AI_BACKEND=anthropic`. |
| `LOCALPLAYER_ANTHROPIC_MODEL` | `claude-opus-4-8` | Model used for suggestions. |
| `LOCALPLAYER_OLLAMA_URL` | `http://localhost:11434` | Used when `LOCALPLAYER_AI_BACKEND=ollama`. |
| `LOCALPLAYER_OLLAMA_MODEL` | `llama3.2` | Model used for suggestions. |

CORS is restricted to the local app origins by default. Set
`LOCALPLAYER_CORS_ORIGINS` when serving the app from another explicitly trusted
origin. If the backend is bound beyond loopback, configure a token and HTTPS.

## API

The full endpoint reference is rendered inside the app
(**Settings → Advanced → API docs**). In short:

- `GET /api/health`
- `GET|POST /api/tracks`, `GET|PUT|DELETE /api/tracks/{id}`
- `GET|PUT /api/tracks/{id}/audio` — raw audio bytes
- `GET|PUT|DELETE /api/tracks/{id}/artwork` — square webp artwork
- `GET|POST /api/playlists`, `GET|PUT|DELETE /api/playlists/{id}`
- `GET|PUT|DELETE /api/playlists/{id}/artwork`
- `GET /api/ai/status`, `POST /api/ai/complete` — optional; active when
  `LOCALPLAYER_AI_BACKEND` is set. `complete` is a generic JSON-schema-
  constrained completion (`{prompt, schema}` in, matching JSON out) shared
  by every AI-backed feature in the app — metadata suggestions, tracklist
  parsing, bulk title guesses, theme generation — so the browser never
  holds an Anthropic key or reaches a local Ollama server directly.

Objects are stored generically: fields the server doesn't know about are
preserved verbatim, so newer app versions keep working against an older
server. `hasAudio` / `hasArtwork` are computed by the server; `DELETE
/api/tracks/{id}` also removes the track from every playlist.

This is a small, single-process server intended for personal use (a home
server, a VPS, a NAS). If you expose it to the internet, set
`LOCALPLAYER_TOKEN` and put it behind HTTPS (e.g. a reverse proxy).
