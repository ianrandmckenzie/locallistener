//! LocalPlayer remote backend.
//!
//! Implements the API documented in the app under
//! Settings → Advanced → API docs: JSON CRUD for tracks and playlists plus
//! binary endpoints for audio and artwork. Objects are stored generically
//! (unknown fields round-trip untouched) in a single JSON file; audio and
//! artwork live as plain files next to it.
//!
//! Configuration (environment):
//!   LOCALPLAYER_PORT   listen port          (default 8090)
//!   LOCALPLAYER_DATA   data directory       (default ./data)
//!   LOCALPLAYER_TOKEN  bearer token; when set, every request must carry
//!                      `Authorization: Bearer <token>`

use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use axum::body::Bytes;
use axum::extract::{DefaultBodyLimit, Path, State};
use axum::http::{header, HeaderMap, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{json, Map, Value};
use tower_http::cors::{Any, CorsLayer};

const VERSION: &str = env!("CARGO_PKG_VERSION");

/// Optional AI provider the server proxies metadata suggestions through, so
/// the browser never needs its own key — see `ai_suggest` below and the
/// README for the `LOCALPLAYER_AI_BACKEND` env vars that configure this.
enum AiBackend {
    None,
    Anthropic { key: String, model: String },
    Ollama { url: String, model: String },
}

struct AppState {
    data_dir: PathBuf,
    token: Option<String>,
    db: Mutex<Db>,
    ai: AiBackend,
    http: reqwest::Client,
}

struct Db {
    tracks: Vec<Map<String, Value>>,
    playlists: Vec<Map<String, Value>>,
    next_id: u64,
}

type ApiError = (StatusCode, String);
type ApiResult<T> = Result<T, ApiError>;

fn bad_request(msg: &str) -> ApiError {
    (StatusCode::BAD_REQUEST, msg.to_string())
}

fn not_found() -> ApiError {
    (StatusCode::NOT_FOUND, "not found".to_string())
}

fn internal(err: impl std::fmt::Display) -> ApiError {
    (StatusCode::INTERNAL_SERVER_ERROR, err.to_string())
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("LOCALPLAYER_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8090);
    let data_dir = PathBuf::from(
        std::env::var("LOCALPLAYER_DATA").unwrap_or_else(|_| "data".to_string()),
    );
    let token = std::env::var("LOCALPLAYER_TOKEN").ok().filter(|t| !t.is_empty());
    let ai = load_ai_backend();

    std::fs::create_dir_all(data_dir.join("audio")).expect("create data dir");
    std::fs::create_dir_all(data_dir.join("artwork")).expect("create data dir");
    std::fs::create_dir_all(data_dir.join("artwork-playlist")).expect("create data dir");

    let db = load_db(&data_dir);
    let state = Arc::new(AppState {
        data_dir,
        token,
        db: Mutex::new(db),
        ai,
        http: reqwest::Client::new(),
    });

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::DELETE])
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/tracks", get(list_tracks).post(create_track))
        .route(
            "/api/tracks/{id}",
            get(get_track).put(update_track).delete(delete_track),
        )
        .route("/api/tracks/{id}/audio", get(get_audio).put(put_audio))
        .route(
            "/api/tracks/{id}/artwork",
            get(get_track_artwork).put(put_track_artwork).delete(delete_track_artwork),
        )
        .route("/api/playlists", get(list_playlists).post(create_playlist))
        .route(
            "/api/playlists/{id}",
            get(get_playlist).put(update_playlist).delete(delete_playlist),
        )
        .route(
            "/api/playlists/{id}/artwork",
            get(get_playlist_artwork).put(put_playlist_artwork).delete(delete_playlist_artwork),
        )
        .route("/api/ai/status", get(ai_status))
        .route("/api/ai/suggest", post(ai_suggest))
        .layer(DefaultBodyLimit::max(2 * 1024 * 1024 * 1024)) // 2 GiB uploads
        .layer(cors)
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    println!("LocalPlayer backend v{VERSION} listening on http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind");
    axum::serve(listener, app).await.expect("serve");
}

/* ----------------------------- AI provider ------------------------------- */

/// Reads which AI backend (if any) this server proxies metadata suggestions
/// through, from environment variables:
///   LOCALPLAYER_AI_BACKEND       "anthropic" | "ollama" (default: none)
///   LOCALPLAYER_ANTHROPIC_KEY    required for "anthropic"
///   LOCALPLAYER_ANTHROPIC_MODEL  default "claude-opus-4-8"
///   LOCALPLAYER_OLLAMA_URL       default "http://localhost:11434"
///   LOCALPLAYER_OLLAMA_MODEL     default "llama3.2"
fn load_ai_backend() -> AiBackend {
    match std::env::var("LOCALPLAYER_AI_BACKEND").ok().as_deref() {
        Some("anthropic") => {
            let key = std::env::var("LOCALPLAYER_ANTHROPIC_KEY").unwrap_or_default();
            if key.is_empty() {
                eprintln!("LOCALPLAYER_AI_BACKEND=anthropic but LOCALPLAYER_ANTHROPIC_KEY is unset; AI suggestions disabled");
                return AiBackend::None;
            }
            let model = std::env::var("LOCALPLAYER_ANTHROPIC_MODEL")
                .unwrap_or_else(|_| "claude-opus-4-8".to_string());
            AiBackend::Anthropic { key, model }
        }
        Some("ollama") => {
            let url = std::env::var("LOCALPLAYER_OLLAMA_URL")
                .unwrap_or_else(|_| "http://localhost:11434".to_string());
            let model = std::env::var("LOCALPLAYER_OLLAMA_MODEL")
                .unwrap_or_else(|_| "llama3.2".to_string());
            AiBackend::Ollama { url, model }
        }
        _ => AiBackend::None,
    }
}

fn metadata_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "title": { "type": "string" },
            "artist": { "type": "string" },
            "album": { "type": "string" }
        },
        "required": ["title", "artist", "album"],
        "additionalProperties": false
    })
}

/// Keeps only the three string fields the app expects, defaulting to "" so
/// a malformed model response never crashes the client.
fn normalize_suggestion(v: Value) -> Value {
    let field = |name: &str| v.get(name).and_then(Value::as_str).unwrap_or("").to_string();
    json!({ "title": field("title"), "artist": field("artist"), "album": field("album") })
}

async fn anthropic_suggest(client: &reqwest::Client, key: &str, model: &str, prompt: &str) -> ApiResult<Value> {
    let res = client
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", key)
        .header("anthropic-version", "2023-06-01")
        .json(&json!({
            "model": model,
            "max_tokens": 1024,
            "output_config": { "format": { "type": "json_schema", "schema": metadata_schema() } },
            "messages": [{ "role": "user", "content": prompt }],
        }))
        .send()
        .await
        .map_err(internal)?;
    if !res.status().is_success() {
        let detail = res.text().await.unwrap_or_default();
        return Err((StatusCode::BAD_GATEWAY, format!("Anthropic API error: {detail}")));
    }
    let body: Value = res.json().await.map_err(internal)?;
    if body.get("stop_reason").and_then(Value::as_str) == Some("refusal") {
        return Err((StatusCode::BAD_GATEWAY, "The AI declined to label this track.".to_string()));
    }
    let text = body
        .get("content")
        .and_then(Value::as_array)
        .and_then(|blocks| blocks.iter().find(|b| b.get("type").and_then(Value::as_str) == Some("text")))
        .and_then(|b| b.get("text"))
        .and_then(Value::as_str)
        .ok_or_else(|| (StatusCode::BAD_GATEWAY, "Anthropic returned no text.".to_string()))?;
    let parsed: Value = serde_json::from_str(text)
        .map_err(|e| (StatusCode::BAD_GATEWAY, format!("Could not parse AI response: {e}")))?;
    Ok(normalize_suggestion(parsed))
}

async fn ollama_suggest(client: &reqwest::Client, url: &str, model: &str, prompt: &str) -> ApiResult<Value> {
    let res = client
        .post(format!("{}/api/generate", url.trim_end_matches('/')))
        .json(&json!({
            "model": model,
            "prompt": prompt,
            "format": metadata_schema(),
            "stream": false,
        }))
        .send()
        .await
        .map_err(|e| (StatusCode::BAD_GATEWAY, format!("Could not reach Ollama at {url}: {e}")))?;
    if !res.status().is_success() {
        let detail = res.text().await.unwrap_or_default();
        return Err((StatusCode::BAD_GATEWAY, format!("Ollama error: {detail}")));
    }
    let body: Value = res.json().await.map_err(internal)?;
    let text = body
        .get("response")
        .and_then(Value::as_str)
        .ok_or_else(|| (StatusCode::BAD_GATEWAY, "Ollama returned no response.".to_string()))?;
    let parsed: Value = serde_json::from_str(text)
        .map_err(|e| (StatusCode::BAD_GATEWAY, format!("Could not parse AI response: {e}")))?;
    Ok(normalize_suggestion(parsed))
}

async fn ai_status(State(state): State<Arc<AppState>>, headers: HeaderMap) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let (available, backend) = match &state.ai {
        AiBackend::None => (false, "none"),
        AiBackend::Anthropic { .. } => (true, "anthropic"),
        AiBackend::Ollama { .. } => (true, "ollama"),
    };
    Ok(Json(json!({ "available": available, "backend": backend })))
}

async fn ai_suggest(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;

    let get_str = |key: &str| body.get(key).and_then(Value::as_str).unwrap_or("");
    let title = get_str("title");
    let artist = get_str("artist");
    let album = get_str("album");
    let duration = body.get("duration").and_then(Value::as_f64).unwrap_or(0.0);
    let is_mix = body.get("type").and_then(Value::as_str) == Some("mix");

    let prompt = format!(
        "You are labeling a music library. Infer the most likely song title, artist, and album for this audio track from the information below. Clean up filename artifacts (track numbers, underscores, extensions). If you recognize the song, fill in the artist/album from your knowledge; use an empty string for anything you cannot determine with reasonable confidence. Never invent placeholder values.\n\n\
        Current title (often the original filename): {title:?}\n\
        Known artist: {artist:?}\n\
        Known album: {album:?}\n\
        Duration: {} seconds{}",
        duration.round() as i64,
        if is_mix { "\nThis is a DJ mix / continuous set." } else { "" },
    );

    let suggestion = match &state.ai {
        AiBackend::None => {
            return Err((
                StatusCode::SERVICE_UNAVAILABLE,
                "No AI backend configured on this server. Set LOCALPLAYER_AI_BACKEND.".to_string(),
            ))
        }
        AiBackend::Anthropic { key, model } => anthropic_suggest(&state.http, key, model, &prompt).await?,
        AiBackend::Ollama { url, model } => ollama_suggest(&state.http, url, model, &prompt).await?,
    };
    Ok(Json(suggestion))
}

/* -------------------------------- storage ------------------------------- */

fn db_path(dir: &std::path::Path) -> PathBuf {
    dir.join("db.json")
}

fn load_db(dir: &std::path::Path) -> Db {
    let mut db = Db { tracks: Vec::new(), playlists: Vec::new(), next_id: 1 };
    if let Ok(raw) = std::fs::read_to_string(db_path(dir)) {
        if let Ok(Value::Object(root)) = serde_json::from_str::<Value>(&raw) {
            if let Some(Value::Array(items)) = root.get("tracks") {
                db.tracks = items
                    .iter()
                    .filter_map(|v| v.as_object().cloned())
                    .collect();
            }
            if let Some(Value::Array(items)) = root.get("playlists") {
                db.playlists = items
                    .iter()
                    .filter_map(|v| v.as_object().cloned())
                    .collect();
            }
            db.next_id = root.get("next_id").and_then(Value::as_u64).unwrap_or(1);
        }
    }
    db
}

fn persist(state: &AppState, db: &Db) -> ApiResult<()> {
    let root = json!({
        "tracks": db.tracks,
        "playlists": db.playlists,
        "next_id": db.next_id,
    });
    let tmp = state.data_dir.join("db.json.tmp");
    std::fs::write(&tmp, serde_json::to_vec_pretty(&root).map_err(internal)?)
        .map_err(internal)?;
    std::fs::rename(&tmp, db_path(&state.data_dir)).map_err(internal)?;
    Ok(())
}

fn media_path(state: &AppState, kind: &str, id: u64) -> PathBuf {
    state.data_dir.join(kind).join(id.to_string())
}

fn mime_path(state: &AppState, kind: &str, id: u64) -> PathBuf {
    state.data_dir.join(kind).join(format!("{id}.mime"))
}

fn write_media(state: &AppState, kind: &str, id: u64, bytes: &[u8], mime: &str) -> ApiResult<()> {
    std::fs::write(media_path(state, kind, id), bytes).map_err(internal)?;
    std::fs::write(mime_path(state, kind, id), mime).map_err(internal)?;
    Ok(())
}

fn read_media(state: &AppState, kind: &str, id: u64) -> Option<(Vec<u8>, String)> {
    let bytes = std::fs::read(media_path(state, kind, id)).ok()?;
    let mime = std::fs::read_to_string(mime_path(state, kind, id))
        .unwrap_or_else(|_| "application/octet-stream".to_string());
    Some((bytes, mime))
}

fn remove_media(state: &AppState, kind: &str, id: u64) {
    let _ = std::fs::remove_file(media_path(state, kind, id));
    let _ = std::fs::remove_file(mime_path(state, kind, id));
}

/* --------------------------------- auth --------------------------------- */

fn check_auth(state: &AppState, headers: &HeaderMap) -> ApiResult<()> {
    let Some(expected) = &state.token else { return Ok(()) };
    let provided = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "));
    if provided == Some(expected.as_str()) {
        Ok(())
    } else {
        Err((StatusCode::UNAUTHORIZED, "invalid or missing bearer token".to_string()))
    }
}

/* -------------------------------- helpers ------------------------------- */

fn obj_id(obj: &Map<String, Value>) -> u64 {
    obj.get("id").and_then(Value::as_u64).unwrap_or(0)
}

/// Adds the server-computed fields the app expects on every object.
fn decorate(state: &AppState, obj: &Map<String, Value>, is_track: bool) -> Value {
    let id = obj_id(obj);
    let mut out = obj.clone();
    if is_track {
        out.insert(
            "hasAudio".into(),
            Value::Bool(media_path(state, "audio", id).exists()),
        );
    }
    let art_kind = if is_track { "artwork" } else { "artwork-playlist" };
    out.insert(
        "hasArtwork".into(),
        Value::Bool(media_path(state, art_kind, id).exists()),
    );
    Value::Object(out)
}

/// Merges a JSON body over an existing object, keeping `id` authoritative
/// and dropping the server-computed fields if a client echoed them back.
fn merge_body(existing: &mut Map<String, Value>, body: Value) -> ApiResult<()> {
    let Value::Object(patch) = body else {
        return Err(bad_request("expected a JSON object"));
    };
    let id = existing.get("id").cloned();
    for (key, value) in patch {
        if key == "id" || key == "hasAudio" || key == "hasArtwork" {
            continue;
        }
        existing.insert(key, value);
    }
    if let Some(id) = id {
        existing.insert("id".into(), id);
    }
    Ok(())
}

fn content_type(headers: &HeaderMap, fallback: &str) -> String {
    headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or(fallback)
        .to_string()
}

fn binary_response(bytes: Vec<u8>, mime: String) -> Response {
    ([(header::CONTENT_TYPE, mime)], bytes).into_response()
}

/* ------------------------------- handlers ------------------------------- */

async fn health(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    Ok(Json(json!({ "status": "ok", "version": VERSION })))
}

async fn list_tracks(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let db = state.db.lock().unwrap();
    let list: Vec<Value> = db.tracks.iter().map(|t| decorate(&state, t, true)).collect();
    Ok(Json(Value::Array(list)))
}

async fn create_track(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let mut db = state.db.lock().unwrap();
    let mut obj = Map::new();
    obj.insert("id".into(), json!(db.next_id));
    db.next_id += 1;
    merge_body(&mut obj, body)?;
    db.tracks.push(obj.clone());
    persist(&state, &db)?;
    Ok(Json(decorate(&state, &obj, true)))
}

async fn get_track(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let db = state.db.lock().unwrap();
    let track = db.tracks.iter().find(|t| obj_id(t) == id).ok_or_else(not_found)?;
    Ok(Json(decorate(&state, track, true)))
}

async fn update_track(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
    Json(body): Json<Value>,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let mut db = state.db.lock().unwrap();
    let track = db
        .tracks
        .iter_mut()
        .find(|t| obj_id(t) == id)
        .ok_or_else(not_found)?;
    merge_body(track, body)?;
    let updated = track.clone();
    persist(&state, &db)?;
    Ok(Json(decorate(&state, &updated, true)))
}

async fn delete_track(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<StatusCode> {
    check_auth(&state, &headers)?;
    let mut db = state.db.lock().unwrap();
    let before = db.tracks.len();
    db.tracks.retain(|t| obj_id(t) != id);
    if db.tracks.len() == before {
        return Err(not_found());
    }
    // Also drop the id from every playlist, mirroring the app's local delete.
    for playlist in db.playlists.iter_mut() {
        if let Some(Value::Array(ids)) = playlist.get_mut("trackIds") {
            ids.retain(|v| v.as_u64() != Some(id));
        }
    }
    remove_media(&state, "audio", id);
    remove_media(&state, "artwork", id);
    persist(&state, &db)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn get_audio(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<Response> {
    check_auth(&state, &headers)?;
    let (bytes, mime) = read_media(&state, "audio", id).ok_or_else(not_found)?;
    Ok(binary_response(bytes, mime))
}

async fn put_audio(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
    body: Bytes,
) -> ApiResult<StatusCode> {
    check_auth(&state, &headers)?;
    let db = state.db.lock().unwrap();
    if !db.tracks.iter().any(|t| obj_id(t) == id) {
        return Err(not_found());
    }
    write_media(&state, "audio", id, &body, &content_type(&headers, "audio/mpeg"))?;
    Ok(StatusCode::NO_CONTENT)
}

async fn get_track_artwork(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<Response> {
    check_auth(&state, &headers)?;
    let (bytes, mime) = read_media(&state, "artwork", id).ok_or_else(not_found)?;
    Ok(binary_response(bytes, mime))
}

async fn put_track_artwork(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
    body: Bytes,
) -> ApiResult<StatusCode> {
    check_auth(&state, &headers)?;
    let db = state.db.lock().unwrap();
    if !db.tracks.iter().any(|t| obj_id(t) == id) {
        return Err(not_found());
    }
    write_media(&state, "artwork", id, &body, &content_type(&headers, "image/webp"))?;
    Ok(StatusCode::NO_CONTENT)
}

async fn delete_track_artwork(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<StatusCode> {
    check_auth(&state, &headers)?;
    remove_media(&state, "artwork", id);
    Ok(StatusCode::NO_CONTENT)
}

async fn list_playlists(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let db = state.db.lock().unwrap();
    let list: Vec<Value> = db.playlists.iter().map(|p| decorate(&state, p, false)).collect();
    Ok(Json(Value::Array(list)))
}

async fn create_playlist(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let mut db = state.db.lock().unwrap();
    let mut obj = Map::new();
    obj.insert("id".into(), json!(db.next_id));
    obj.insert("trackIds".into(), json!([]));
    db.next_id += 1;
    merge_body(&mut obj, body)?;
    db.playlists.push(obj.clone());
    persist(&state, &db)?;
    Ok(Json(decorate(&state, &obj, false)))
}

async fn get_playlist(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let db = state.db.lock().unwrap();
    let playlist = db.playlists.iter().find(|p| obj_id(p) == id).ok_or_else(not_found)?;
    Ok(Json(decorate(&state, playlist, false)))
}

async fn update_playlist(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
    Json(body): Json<Value>,
) -> ApiResult<Json<Value>> {
    check_auth(&state, &headers)?;
    let mut db = state.db.lock().unwrap();
    let playlist = db
        .playlists
        .iter_mut()
        .find(|p| obj_id(p) == id)
        .ok_or_else(not_found)?;
    merge_body(playlist, body)?;
    let updated = playlist.clone();
    persist(&state, &db)?;
    Ok(Json(decorate(&state, &updated, false)))
}

async fn delete_playlist(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<StatusCode> {
    check_auth(&state, &headers)?;
    let mut db = state.db.lock().unwrap();
    let before = db.playlists.len();
    db.playlists.retain(|p| obj_id(p) != id);
    if db.playlists.len() == before {
        return Err(not_found());
    }
    remove_media(&state, "artwork-playlist", id);
    persist(&state, &db)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn get_playlist_artwork(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<Response> {
    check_auth(&state, &headers)?;
    let (bytes, mime) = read_media(&state, "artwork-playlist", id).ok_or_else(not_found)?;
    Ok(binary_response(bytes, mime))
}

async fn put_playlist_artwork(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
    body: Bytes,
) -> ApiResult<StatusCode> {
    check_auth(&state, &headers)?;
    let db = state.db.lock().unwrap();
    if !db.playlists.iter().any(|p| obj_id(p) == id) {
        return Err(not_found());
    }
    std::fs::create_dir_all(state.data_dir.join("artwork-playlist")).map_err(internal)?;
    write_media(&state, "artwork-playlist", id, &body, &content_type(&headers, "image/webp"))?;
    Ok(StatusCode::NO_CONTENT)
}

async fn delete_playlist_artwork(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<u64>,
) -> ApiResult<StatusCode> {
    check_auth(&state, &headers)?;
    remove_media(&state, "artwork-playlist", id);
    Ok(StatusCode::NO_CONTENT)
}
