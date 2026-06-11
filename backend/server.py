from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Form, Request, Response, BackgroundTasks, Cookie, Header
from fastapi.responses import FileResponse, JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import shutil
import base64
import asyncio
import tempfile
import subprocess
import httpx
import shutil as _shutil
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

# Prefer system ffmpeg; fall back to bundled binary if the system one is missing.
FFMPEG_BIN = _shutil.which("ffmpeg") or imageio_ffmpeg.get_ffmpeg_exe()
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone, timedelta

from emergentintegrations.llm.chat import LlmChat, UserMessage, FileContentWithMimeType
from emergentintegrations.llm.openai import OpenAITextToSpeech

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

UPLOAD_DIR = ROOT_DIR / "uploads"
OUTPUT_DIR = ROOT_DIR / "outputs"
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Keys
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

tts_client = OpenAITextToSpeech(api_key=EMERGENT_LLM_KEY)

# Voice catalog (OpenAI TTS voices via Emergent Universal Key)
VOICES = [
    {"id": "nova",    "name": "Nova",    "style": "Energetic creator",   "gender": "female"},
    {"id": "shimmer", "name": "Shimmer", "style": "Bright storyteller",  "gender": "female"},
    {"id": "alloy",   "name": "Alloy",   "style": "Neutral narrator",    "gender": "neutral"},
    {"id": "fable",   "name": "Fable",   "style": "Expressive narrator", "gender": "neutral"},
    {"id": "onyx",    "name": "Onyx",    "style": "Deep documentary",    "gender": "male"},
    {"id": "echo",    "name": "Echo",    "style": "Smooth, calm host",   "gender": "male"},
]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ============== Models ==============
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Project(BaseModel):
    model_config = ConfigDict(extra="ignore")
    project_id: str = Field(default_factory=lambda: f"proj_{uuid.uuid4().hex[:12]}")
    user_id: str
    title: str
    status: str = "uploading"  # uploading | analyzing | script_ready | rendering | ready | failed
    error: Optional[str] = None
    video_filename: Optional[str] = None  # source video
    output_filename: Optional[str] = None  # final video with voiceover
    audio_filename: Optional[str] = None  # generated audio
    script: Optional[str] = None
    voice_id: Optional[str] = None
    voice_name: Optional[str] = None
    duration: Optional[float] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class GenerateVoiceRequest(BaseModel):
    voice_id: str
    script: Optional[str] = None  # optional edited script


# ============== Auth helpers ==============
async def get_current_user(
    request: Request,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
) -> User:
    token = session_token
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    sess = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not sess:
        raise HTTPException(status_code=401, detail="Invalid session")
    expires_at = sess.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    user_doc = await db.users.find_one({"user_id": sess["user_id"]}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    return User(**user_doc)


@api_router.post("/auth/session")
async def auth_session(request: Request, response: Response):
    """Exchange Emergent session_id for our session_token, set httpOnly cookie."""
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")

    async with httpx.AsyncClient(timeout=15) as http:
        r = await http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session id")
    data = r.json()

    email = data["email"]
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": data.get("name"), "picture": data.get("picture")}}
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": data.get("name"),
            "picture": data.get("picture"),
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    session_token = data["session_token"]
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })

    response.set_cookie(
        key="session_token",
        value=session_token,
        max_age=7 * 24 * 60 * 60,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
    )
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if user_doc and isinstance(user_doc.get("created_at"), str):
        user_doc["created_at"] = datetime.fromisoformat(user_doc["created_at"])
    return {"user": user_doc, "session_token": session_token}


@api_router.get("/auth/me", response_model=User)
async def get_me(request: Request,
                 session_token: Optional[str] = Cookie(default=None),
                 authorization: Optional[str] = Header(default=None)):
    return await get_current_user(request=request, session_token=session_token, authorization=authorization)


@api_router.post("/auth/logout")
async def logout(response: Response,
                 session_token: Optional[str] = Cookie(default=None),
                 authorization: Optional[str] = Header(default=None)):
    token = session_token
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1]
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie(key="session_token", path="/")
    return {"ok": True}


# ============== Voices ==============
@api_router.get("/voices")
async def list_voices():
    return {"voices": VOICES}


# ============== Project endpoints ==============
def _chunk_text(text: str, limit: int = 3800):
    """Split text into chunks under `limit` chars, preferring sentence boundaries."""
    text = text.strip()
    if len(text) <= limit:
        return [text]
    import re
    sentences = re.split(r'(?<=[.!?])\s+', text)
    chunks, current = [], ""
    for s in sentences:
        if not s:
            continue
        if len(current) + len(s) + 1 <= limit:
            current = (current + " " + s).strip() if current else s
        else:
            if current:
                chunks.append(current)
            if len(s) <= limit:
                current = s
            else:
                # very long sentence — hard-split
                for i in range(0, len(s), limit):
                    chunks.append(s[i:i + limit])
                current = ""
    if current:
        chunks.append(current)
    return chunks


def _project_out(doc):
    if not doc:
        return None
    doc.pop("_id", None)
    for k in ("created_at", "updated_at"):
        v = doc.get(k)
        if isinstance(v, str):
            try:
                doc[k] = datetime.fromisoformat(v)
            except Exception:
                pass
    return doc


@api_router.post("/projects/upload")
async def upload_project(
    background_tasks: BackgroundTasks,
    request: Request,
    title: str = Form(...),
    video: UploadFile = File(...),
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)

    project_id = f"proj_{uuid.uuid4().hex[:12]}"
    ext = Path(video.filename or "video.mp4").suffix.lower() or ".mp4"
    if ext not in [".mp4", ".mov", ".webm", ".mkv", ".avi"]:
        ext = ".mp4"
    video_filename = f"{project_id}_src{ext}"
    video_path = UPLOAD_DIR / video_filename
    with video_path.open("wb") as f:
        shutil.copyfileobj(video.file, f)

    proj = Project(
        project_id=project_id,
        user_id=user.user_id,
        title=title,
        status="analyzing",
        video_filename=video_filename,
    )
    doc = proj.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    doc["updated_at"] = doc["updated_at"].isoformat()
    await db.projects.insert_one(doc)

    # Kick off async video analysis
    background_tasks.add_task(analyze_video_task, project_id, str(video_path))

    return _project_out(doc)


class YouTubeUploadRequest(BaseModel):
    title: str
    url: str


@api_router.post("/projects/upload-youtube")
async def upload_project_from_youtube(
    payload: YouTubeUploadRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)

    url = payload.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="YouTube URL required")
    if not any(host in url for host in ("youtube.com", "youtu.be", "m.youtube.com")):
        raise HTTPException(status_code=400, detail="Only YouTube links are supported")

    project_id = f"proj_{uuid.uuid4().hex[:12]}"
    video_filename = f"{project_id}_src.mp4"
    video_path = UPLOAD_DIR / video_filename

    proj = Project(
        project_id=project_id,
        user_id=user.user_id,
        title=payload.title.strip() or "YouTube clip",
        status="downloading",
        video_filename=video_filename,
    )
    doc = proj.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    doc["updated_at"] = doc["updated_at"].isoformat()
    await db.projects.insert_one(doc)

    background_tasks.add_task(download_youtube_then_analyze, project_id, url, str(video_path))

    return _project_out(doc)


async def download_youtube_then_analyze(project_id: str, url: str, video_path: str):
    try:
        logger.info(f"Downloading YouTube clip for {project_id}: {url}")
        import yt_dlp

        # Optional cookies file (Netscape format) for bypassing YouTube's
        # "Sign in to confirm you're not a bot" check from datacenter IPs.
        cookies_file = Path("/app/backend/yt_cookies.txt")

        def _download():
            ydl_opts = {
                # Prefer mp4 progressive; otherwise pick best video+audio and merge.
                "format": "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]/best",
                "outtmpl": video_path,
                "quiet": True,
                "no_warnings": True,
                "noplaylist": True,
                "max_filesize": 200 * 1024 * 1024,
                "merge_output_format": "mp4",
                # web / web_safari / mweb all go through the bgutil POT plugin
                # (running on http://127.0.0.1:4416) which is the only path
                # currently producing PO-tokenised download URLs that aren't
                # immediately 403'd by YouTube's anti-bot system.
                "extractor_args": {
                    "youtube": {
                        "player_client": ["web", "web_safari", "mweb"],
                    }
                },
                "http_headers": {
                    "User-Agent": (
                        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                        "AppleWebKit/605.1.15 (KHTML, like Gecko) "
                        "Version/17.5 Safari/605.1.15"
                    ),
                },
                "retries": 2,
                "fragment_retries": 2,
            }
            if cookies_file.exists():
                ydl_opts["cookiefile"] = str(cookies_file)
                logger.info(f"[{project_id}] using cookies from {cookies_file}")

            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                ydl.download([url])

        await asyncio.to_thread(_download)
        if not Path(video_path).exists():
            raise RuntimeError("Download produced no file")

        await db.projects.update_one(
            {"project_id": project_id},
            {"$set": {
                "status": "analyzing",
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }}
        )
        await analyze_video_task(project_id, video_path)
    except Exception as e:
        logger.exception(f"YouTube import failed for {project_id}: {e}")
        err = str(e)
        # YouTube actively blocks downloads from datacenter IPs. Surface a
        # crystal-clear, actionable message instead of a raw stack trace.
        bot_blocked = (
            "Sign in to confirm" in err
            or "confirm you" in err
            or "bot" in err.lower()
            or "403" in err
            or "Forbidden" in err
        )
        if bot_blocked:
            err = (
                "YouTube is blocking this download from our server IP "
                "(this happens with most cloud hosts now — it's not your URL). "
                "Workaround: download the video yourself (any browser extension) "
                "and use the file upload tab instead. "
                "Power-user: drop a YouTube cookies.txt at backend/yt_cookies.txt "
                "and the import will work."
            )
        elif "DRM" in err:
            err = "This video is DRM-protected and cannot be imported. Use the file upload instead."
        elif "unavailable" in err.lower() or "Private video" in err:
            err = "Video is unavailable, private, or region-locked. Try a different link."
        elif "Unsupported URL" in err:
            err = "That URL isn't a recognized YouTube link. Paste a full youtube.com or youtu.be URL."
        await db.projects.update_one(
            {"project_id": project_id},
            {"$set": {
                "status": "failed",
                "error": err[:500],
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }}
        )


async def analyze_video_task(project_id: str, video_path: str):
    try:
        logger.info(f"Analyzing video for {project_id}")
        mime = "video/mp4"
        if video_path.endswith(".webm"):
            mime = "video/webm"
        elif video_path.endswith(".mov"):
            mime = "video/quicktime"
        elif video_path.endswith(".mkv"):
            mime = "video/x-matroska"
        elif video_path.endswith(".avi"):
            mime = "video/x-msvideo"

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"vid-{project_id}",
            system_message=(
                "You are an expert presenter and scriptwriter for O*, a platform that turns silent videos into narrated presentations. "
                "You will be given a silent video. First, deeply understand the FULL CONTEXT of what is being shown — the subject, the technique, the domain, the purpose, the audience. "
                "Then write a presentation-style voiceover that EXPLAINS the subject as if you were the presenter, NOT a play-by-play commentator. "
                "GOOD example for a cooking clip: 'Carbonara is one of Rome's most iconic dishes — built around four ingredients: guanciale, eggs, pecorino, and freshly cracked black pepper. The trick most people miss is that the pan must be off the heat when the egg mixture goes in, or you end up with scrambled eggs instead of silk. Let's walk through it.' "
                "BAD example (avoid): 'Now they are cracking eggs. Now they are stirring. Now they pour the pasta in.' "
                "Match the tone to the content (warm and instructive for cooking, clear and confident for tech, articulate and inspired for design, etc.). "
                "Write the script as plain spoken sentences — no scene markers, brackets, timestamps, or stage directions. "
                "Pace it for the video's actual duration: roughly 2.5 spoken words per second of footage. "
                "Open with a strong framing line that names the subject and why it matters. End with a clean sign-off that wraps the idea. "
                "Do not invent specifics you cannot reasonably infer from the visuals — but DO bring in well-known general knowledge about the subject. "
                "Return ONLY the narration text — no preamble, no headings."
            ),
        ).with_model("gemini", "gemini-3.1-pro-preview")

        video_file = FileContentWithMimeType(file_path=video_path, mime_type=mime)
        response = await chat.send_message(UserMessage(
            text="Generate the voiceover narration script for this silent video.",
            file_contents=[video_file],
        ))
        script = response.strip() if isinstance(response, str) else str(response).strip()

        await db.projects.update_one(
            {"project_id": project_id},
            {"$set": {
                "script": script,
                "status": "script_ready",
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }}
        )
        logger.info(f"Script ready for {project_id}: {len(script)} chars")
    except Exception as e:
        logger.exception(f"Video analysis failed for {project_id}: {e}")
        await db.projects.update_one(
            {"project_id": project_id},
            {"$set": {
                "status": "failed",
                "error": str(e)[:500],
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }}
        )


@api_router.get("/projects")
async def list_projects(request: Request,
                        session_token: Optional[str] = Cookie(default=None),
                        authorization: Optional[str] = Header(default=None)):
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)
    cursor = db.projects.find({"user_id": user.user_id}, {"_id": 0}).sort("created_at", -1)
    items = await cursor.to_list(200)
    return [_project_out(d) for d in items]


@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, request: Request,
                      session_token: Optional[str] = Cookie(default=None),
                      authorization: Optional[str] = Header(default=None)):
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)
    doc = await db.projects.find_one({"project_id": project_id, "user_id": user.user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    return _project_out(doc)


@api_router.patch("/projects/{project_id}")
async def update_project(project_id: str, request: Request,
                         session_token: Optional[str] = Cookie(default=None),
                         authorization: Optional[str] = Header(default=None)):
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)
    body = await request.json()
    allowed = {k: v for k, v in body.items() if k in ("script", "title")}
    if not allowed:
        raise HTTPException(status_code=400, detail="Nothing to update")
    allowed["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.projects.update_one(
        {"project_id": project_id, "user_id": user.user_id},
        {"$set": allowed}
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Project not found")
    doc = await db.projects.find_one({"project_id": project_id}, {"_id": 0})
    return _project_out(doc)


@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, request: Request,
                         session_token: Optional[str] = Cookie(default=None),
                         authorization: Optional[str] = Header(default=None)):
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)
    doc = await db.projects.find_one({"project_id": project_id, "user_id": user.user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    for k in ("video_filename", "audio_filename", "output_filename"):
        fn = doc.get(k)
        if fn:
            for d in (UPLOAD_DIR, OUTPUT_DIR):
                p = d / fn
                if p.exists():
                    try:
                        p.unlink()
                    except Exception:
                        pass
    await db.projects.delete_one({"project_id": project_id, "user_id": user.user_id})
    return {"ok": True}


@api_router.post("/projects/{project_id}/generate-voice")
async def generate_voice(project_id: str, payload: GenerateVoiceRequest,
                         background_tasks: BackgroundTasks,
                         request: Request,
                         session_token: Optional[str] = Cookie(default=None),
                         authorization: Optional[str] = Header(default=None)):
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)
    proj = await db.projects.find_one({"project_id": project_id, "user_id": user.user_id}, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")

    voice = next((v for v in VOICES if v["id"] == payload.voice_id), None)
    if not voice:
        raise HTTPException(status_code=400, detail="Invalid voice_id")

    script = (payload.script or proj.get("script") or "").strip()
    if not script:
        raise HTTPException(status_code=400, detail="No script available yet")

    await db.projects.update_one(
        {"project_id": project_id},
        {"$set": {
            "status": "rendering",
            "script": script,
            "voice_id": voice["id"],
            "voice_name": voice["name"],
            "error": None,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }}
    )

    background_tasks.add_task(render_voiceover_task, project_id)
    return {"ok": True, "status": "rendering"}


async def render_voiceover_task(project_id: str):
    try:
        proj = await db.projects.find_one({"project_id": project_id}, {"_id": 0})
        if not proj:
            return
        script = proj["script"]
        voice_id = proj["voice_id"]
        video_filename = proj["video_filename"]
        video_path = UPLOAD_DIR / video_filename

        # 1. Generate TTS via OpenAI (Emergent Universal Key).
        # tts-1 (instead of tts-1-hd) is ~2-3x faster with very similar quality
        # for narration use-cases — big win on long scripts.
        # tts has a hard 4096-char limit per request, so we chunk by sentence and
        # run chunks in parallel.
        import time as _time
        t0 = _time.time()
        chunks = _chunk_text(script, limit=3800)
        logger.info(f"[{project_id}] TTS: {len(chunks)} chunk(s), {len(script)} chars")
        tts_calls = [
            tts_client.generate_speech(
                text=c, model="tts-1", voice=voice_id, response_format="mp3"
            )
            for c in chunks
        ]
        audio_parts = await asyncio.gather(*tts_calls)
        audio_bytes = b"".join(audio_parts)
        audio_filename = f"{project_id}_voice.mp3"
        audio_path = OUTPUT_DIR / audio_filename
        with audio_path.open("wb") as f:
            f.write(audio_bytes)
        logger.info(f"[{project_id}] TTS done in {_time.time()-t0:.1f}s "
                    f"({audio_path.stat().st_size/1024:.0f} KB)")

        # 2. Merge audio onto video with ffmpeg, prepending a 2.5s "O*" opening screen.
        output_filename = f"{project_id}_final.mp4"
        output_path = OUTPUT_DIR / output_filename

        # Pre-render the "O*" intro frame with PIL so we don't depend on ffmpeg's
        # `drawtext` filter (the bundled imageio-ffmpeg binary on aarch64 is built
        # without libfreetype/drawtext, which caused renders to fail with
        # `No such filter: 'drawtext'`).
        font_path = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
        intro_path = OUTPUT_DIR / f"{project_id}_intro.png"
        intro_img = Image.new("RGB", (1280, 720), "black")
        draw = ImageDraw.Draw(intro_img)
        try:
            font = ImageFont.truetype(font_path, 260)
        except Exception:
            font = ImageFont.load_default()
        bbox = draw.textbbox((0, 0), "O*", font=font)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]
        draw.text(
            ((1280 - text_w) / 2 - bbox[0], (720 - text_h) / 2 - bbox[1]),
            "O*",
            fill="white",
            font=font,
        )
        intro_img.save(intro_path)

        # Standardise final canvas to 1280x720 so concat works regardless of source resolution.
        # Intro: 2.5s of the rendered PNG with fade-in/out.
        # Audio: 2.5s silence, then TTS.
        filter_complex = (
            "[0:v]fps=30,format=yuv420p,setsar=1,"
            "fade=t=in:st=0:d=0.4,fade=t=out:st=2.0:d=0.5[intro];"
            "[1:v]scale=1280:720:force_original_aspect_ratio=decrease,"
            "pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30,format=yuv420p[v0];"
            "[intro][v0]concat=n=2:v=1:a=0[outv];"
            "anullsrc=cl=stereo:r=44100:d=2.5[silence];"
            "[silence][2:a]concat=n=2:v=0:a=1[outa]"
        )
        cmd = [
            FFMPEG_BIN, "-y",
            "-loop", "1", "-t", "2.5", "-framerate", "30", "-i", str(intro_path),
            "-i", str(video_path),
            "-i", str(audio_path),
            "-filter_complex", filter_complex,
            "-map", "[outv]",
            "-map", "[outa]",
            "-c:v", "libx264",
            "-preset", "ultrafast",  # was veryfast — ultrafast is 3-5x faster on aarch64 containers
            "-tune", "fastdecode",
            "-crf", "26",            # slightly looser quality for far smaller files + faster encode
            "-pix_fmt", "yuv420p",
            "-threads", "0",         # use all available CPU cores
            "-c:a", "aac",
            "-b:a", "160k",
            "-movflags", "+faststart",
            str(output_path),
        ]
        logger.info(f"[{project_id}] ffmpeg start: {' '.join(cmd[:6])} ...")
        t1 = _time.time()
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
        )
        _, stderr = await proc.communicate()
        logger.info(f"[{project_id}] ffmpeg done in {_time.time()-t1:.1f}s (rc={proc.returncode})")
        if proc.returncode != 0:
            raise RuntimeError(f"ffmpeg failed: {stderr.decode()[-500:]}")
        # Clean up the intro PNG; it's only needed during the encode.
        try:
            intro_path.unlink()
        except Exception:
            pass

        await db.projects.update_one(
            {"project_id": project_id},
            {"$set": {
                "status": "ready",
                "audio_filename": audio_filename,
                "output_filename": output_filename,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }}
        )
        logger.info(f"Render complete for {project_id}")
    except Exception as e:
        logger.exception(f"Render failed for {project_id}: {e}")
        await db.projects.update_one(
            {"project_id": project_id},
            {"$set": {
                "status": "failed",
                "error": str(e)[:500],
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }}
        )


# ============== File serving ==============
@api_router.get("/files/{kind}/{filename}")
async def serve_file(kind: str, filename: str, request: Request,
                     session_token: Optional[str] = Cookie(default=None),
                     authorization: Optional[str] = Header(default=None)):
    # kind: source | output | audio
    user = await get_current_user(request=request, session_token=session_token, authorization=authorization)
    if kind == "source":
        path = UPLOAD_DIR / filename
    elif kind in ("output", "audio"):
        path = OUTPUT_DIR / filename
    else:
        raise HTTPException(status_code=400, detail="Invalid kind")
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    # Ensure ownership
    proj = await db.projects.find_one({
        "user_id": user.user_id,
        "$or": [
            {"video_filename": filename},
            {"output_filename": filename},
            {"audio_filename": filename},
        ]
    }, {"_id": 0})
    if not proj:
        raise HTTPException(status_code=403, detail="Forbidden")
    return FileResponse(str(path))


@api_router.get("/")
async def root():
    return {"name": "O* — silent video to AI-narrated presentation", "ok": True}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
