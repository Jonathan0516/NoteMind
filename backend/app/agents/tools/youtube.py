import re
import logging
import httpx
from agents import function_tool
from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api._errors import NoTranscriptFound, TranscriptsDisabled
from app.core.config import settings

_ytt = YouTubeTranscriptApi()

logger = logging.getLogger(__name__)

YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"


def _extract_video_id(url: str) -> str | None:
    for pattern in [r"(?:v=|youtu\.be/|embed/|shorts/)([A-Za-z0-9_-]{11})"]:
        m = re.search(pattern, url)
        if m:
            return m.group(1)
    return None


def _fetch_metadata(video_id: str) -> dict:
    """Fetch title, channel, duration, thumbnail via YouTube Data API v3."""
    try:
        resp = httpx.get(
            f"{YOUTUBE_API_BASE}/videos",
            params={
                "key": settings.youtube_api_key,
                "id": video_id,
                "part": "snippet,contentDetails",
            },
            timeout=10,
        )
        resp.raise_for_status()
        items = resp.json().get("items", [])
        if not items:
            return {"title": f"YouTube Video ({video_id})", "channel": "", "thumbnail_url": ""}
        snippet = items[0]["snippet"]
        return {
            "title": snippet.get("title", ""),
            "channel": snippet.get("channelTitle", ""),
            "thumbnail_url": snippet.get("thumbnails", {}).get("high", {}).get("url", ""),
        }
    except Exception as e:
        logger.warning("YouTube API metadata fetch failed: %s", e)
        return {"title": f"YouTube Video ({video_id})", "channel": "", "thumbnail_url": ""}


@function_tool
def get_youtube_transcript(url: str) -> dict:
    """Fetch the transcript/captions of a YouTube video. Returns video_id, title, channel, and full transcript text."""
    video_id = _extract_video_id(url)
    if not video_id:
        return {"error": f"Cannot extract video_id from URL: {url}"}

    metadata = _fetch_metadata(video_id)
    logger.info("Fetched metadata for %s: %s", video_id, metadata.get("title"))

    try:
        transcript_list = _ytt.list(video_id)

        transcript = None
        for lang in ["zh-Hans", "zh", "zh-TW", "en"]:
            try:
                transcript = transcript_list.find_transcript([lang])
                break
            except Exception:
                continue

        if transcript is None:
            all_langs = [t.language_code for t in transcript_list]
            if not all_langs:
                return {"error": "No transcripts available for this video", **metadata, "video_id": video_id}
            transcript = transcript_list.find_transcript(all_langs)

        segments = transcript.fetch()
        transcript_text = " ".join(s.text for s in segments)
        logger.info("Fetched transcript for %s (%d chars)", video_id, len(transcript_text))

    except (NoTranscriptFound, TranscriptsDisabled) as e:
        logger.warning("Transcript unavailable for %s: %s", video_id, e)
        return {"error": f"No transcript available: {e}", **metadata, "video_id": video_id}
    except Exception as e:
        logger.exception("Unexpected error fetching transcript for %s", video_id)
        return {"error": str(e), **metadata, "video_id": video_id}

    return {
        "video_id": video_id,
        "transcript": transcript_text,
        **metadata,
    }
