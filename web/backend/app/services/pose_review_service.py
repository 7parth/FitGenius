"""
Pose Review Service — provides AI-generated coaching feedback after each set.

Provider chain (in order of preference):
  1. Groq vision  (when image_frames are present and GROQ_API_KEY is set)
  2. Groq text    (when image_frames are absent and GROQ_API_KEY is set)
  3. OpenAI text  (when OPENAI_API_KEY is set)
  4. Offline      (deterministic fallback, always reachable)

Image frames are processed entirely in memory and discarded after the API call.
They are never written to any database, log file, or response payload.
"""

from __future__ import annotations

import json
import logging
from collections import Counter

from app.core.config import settings
from app.models.user import User
from app.schemas.pose_review import SetReviewRequest, SetReviewResponse

_logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# System prompt
# ---------------------------------------------------------------------------

_REVIEW_SYSTEM_PROMPT = """\
You are a fitness form coach. Use ONLY the structured data provided.
Never invent observations or measurements not present in the input.
Never provide medical diagnoses.
Return valid JSON with exactly these keys: summary, what_went_well, top_fix, next_set_goal, confidence.
All values must be plain strings — do NOT use arrays or lists for any field.
Values for confidence must be one of: "high", "medium", "low".
If total_reps < 3 or all reps are CANT_CHECK, set confidence to "low" and
acknowledge data insufficiency in summary.
If any fault text contains the word "pain" (case-insensitive), include this exact
sentence in summary: "If you're experiencing pain, stop immediately and consult a
healthcare professional."\
"""


# ---------------------------------------------------------------------------
# Message builders
# ---------------------------------------------------------------------------


def _build_text_messages(body: SetReviewRequest) -> list[dict]:
    """Return a [system, user] message list with a plain-text representation
    of the set data.  No image content is included.
    """
    rep_lines: list[str] = []
    for rep in body.reps:
        faults_str = ", ".join(rep.faults) if rep.faults else "none"
        cant_check_str = ", ".join(rep.cant_check_reasons) if rep.cant_check_reasons else "none"
        duration_str = f"{rep.duration_ms} ms" if rep.duration_ms is not None else "unknown"
        rep_lines.append(
            f"  Rep {rep.rep_number}: status={rep.status}, "
            f"min_angle={rep.min_angle:.1f}°, max_angle={rep.max_angle:.1f}°, "
            f"duration={duration_str}, faults=[{faults_str}], "
            f"cant_check=[{cant_check_str}]"
        )

    reps_block = "\n".join(rep_lines) if rep_lines else "  (no reps recorded)"

    text = (
        f"Exercise: {body.exercise_key}\n"
        f"Camera angle: {body.camera_angle}\n"
        f"Total reps: {body.total_reps}\n"
        f"Good reps: {body.good_reps}\n"
        f"Rep details:\n{reps_block}\n"
    )

    return [
        {"role": "system", "content": _REVIEW_SYSTEM_PROMPT},
        {"role": "user", "content": text},
    ]


def _build_vision_messages(body: SetReviewRequest) -> list[dict]:
    """Return a [system, user] message list that includes base64 image frames
    as ``image_url`` content parts (data URI format).

    The user message ``content`` is a list of content parts:
      - First part: the same plain-text context produced by ``_build_text_messages``.
      - Subsequent parts: one ``image_url`` part per frame in ``body.image_frames``.

    This matches the Groq vision API format used by ``qwen/qwen3.8-27b``.
    """
    # Extract the plain-text string from the text-only user message.
    text_messages = _build_text_messages(body)
    text_content: str = text_messages[1]["content"]

    content_parts: list[dict] = [{"type": "text", "text": text_content}]

    for frame in body.image_frames:
        content_parts.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/jpeg;base64,{frame}"},
            }
        )

    return [
        {"role": "system", "content": _REVIEW_SYSTEM_PROMPT},
        {"role": "user", "content": content_parts},
    ]


# ---------------------------------------------------------------------------
# Offline fallback (Task 4.3)
# ---------------------------------------------------------------------------

_PAIN_SAFETY_SENTENCE = "If you're experiencing pain, stop immediately and consult a healthcare professional."
_DEFAULT_TOP_FIX = "Focus on consistent depth and controlled movement."


def _coerce_response_data(data: dict) -> dict:
    """Coerce any list values in the five string fields to a single string.

    Some model responses return bullet-point lists for fields like
    ``what_went_well``.  We join them into a paragraph so Pydantic
    validation does not reject an otherwise correct response.
    """
    for key in ("summary", "what_went_well", "top_fix", "next_set_goal"):
        val = data.get(key)
        if isinstance(val, list):
            data[key] = " ".join(str(item).strip(" -•") for item in val if item)
    return data


def _offline_review(body: SetReviewRequest) -> SetReviewResponse:
    """Derive a deterministic review from fault frequency in body.reps.

    No network calls are made.  confidence is always "low", engine is "offline".
    """
    # 1. Collect all fault strings from every RepSummary.
    all_faults: list[str] = []
    for rep in body.reps:
        all_faults.extend(rep.faults)

    # 2. Count frequency per fault string.
    fault_counts: Counter[str] = Counter(all_faults)

    # 3. Most common fault → top_fix; default if none.
    if fault_counts:
        top_fix = fault_counts.most_common(1)[0][0]
    else:
        top_fix = _DEFAULT_TOP_FIX

    # 4. good_ratio with safe division.
    good_ratio = body.good_reps / body.total_reps if body.total_reps > 0 else 0.0

    # 5. Build human-readable fields.
    exercise_label = body.exercise_key.replace("_", " ")

    # summary base
    summary = f"Set complete: {body.good_reps}/{body.total_reps} good reps" f" for {exercise_label}."

    # Append pain safety sentence if any fault contains "pain" (case-insensitive).
    has_pain = any("pain" in fault.lower() for fault in all_faults)
    if has_pain:
        # summary already ends with a period — prepend a space
        summary = f"{summary} {_PAIN_SAFETY_SENTENCE}"

    # what_went_well
    if good_ratio >= 0.7:
        what_went_well = (
            f"Good rep consistency — {body.good_reps} of {body.total_reps}" " reps met form criteria."
        )
    else:
        what_went_well = f"You completed all {body.total_reps} reps — work on form next set."

    # next_set_goal
    if fault_counts:
        next_set_goal = f"Correct '{top_fix}' on every rep."
    else:
        next_set_goal = "Match or improve your rep depth and control."

    # 6. confidence is always "low" for offline.
    return SetReviewResponse(
        summary=summary,
        what_went_well=what_went_well,
        top_fix=top_fix,
        next_set_goal=next_set_goal,
        confidence="low",
        engine="offline",
    )


# ---------------------------------------------------------------------------
# Public entry point — provider chain (Task 4.4)
# ---------------------------------------------------------------------------


async def get_set_review(body: SetReviewRequest, user: User) -> SetReviewResponse:  # noqa: ARG001
    """Return an AI-generated coaching review for a completed set.

    Provider chain:
      1. Groq vision  — image_frames non-empty + GROQ_API_KEY present
      2. Groq text    — image_frames empty + GROQ_API_KEY present
      3. OpenAI text  — OPENAI_API_KEY present
      4. Offline      — always reachable
    """
    import pydantic

    # ------------------------------------------------------------------
    # Step 1: Groq vision
    # ------------------------------------------------------------------
    if body.image_frames and settings.GROQ_API_KEY:
        try:
            import groq as _groq

            client = _groq.AsyncGroq(api_key=settings.GROQ_API_KEY)
            completion = await client.chat.completions.create(
                model=settings.GROQ_VISION_MODEL,
                messages=_build_vision_messages(body),
                response_format={"type": "json_object"},
                max_tokens=600,
            )
            raw = completion.choices[0].message.content
            try:
                data = _coerce_response_data(json.loads(raw))
                return SetReviewResponse(**data, engine="groq-vision")
            except (json.JSONDecodeError, pydantic.ValidationError):
                _logger.warning("Groq vision: bad JSON/schema — raw=%s", raw)
        except Exception:
            _logger.exception("Groq vision provider failed")

    # ------------------------------------------------------------------
    # Step 2: Groq text
    # ------------------------------------------------------------------
    if not body.image_frames and settings.GROQ_API_KEY:
        try:
            import groq as _groq

            from app.services.coach_service import (
                _candidate_groq_models,
                _is_model_not_found_error,
            )

            client = _groq.AsyncGroq(api_key=settings.GROQ_API_KEY)
            for model_name in _candidate_groq_models(settings.GROQ_MODEL):
                try:
                    completion = await client.chat.completions.create(
                        model=model_name,
                        messages=_build_text_messages(body),
                        response_format={"type": "json_object"},
                        max_tokens=600,
                    )
                    raw = completion.choices[0].message.content
                    try:
                        data = _coerce_response_data(json.loads(raw))
                        return SetReviewResponse(**data, engine="groq-text")
                    except (json.JSONDecodeError, pydantic.ValidationError):
                        _logger.warning("Groq text: bad JSON/schema — raw=%s", raw)
                        break
                except Exception as exc:
                    if _is_model_not_found_error(exc):
                        _logger.warning("Groq text model %s unavailable; trying fallback", model_name)
                        continue
                    raise
        except Exception:
            _logger.exception("Groq text provider failed")

    # ------------------------------------------------------------------
    # Step 3: OpenAI text fallback
    # ------------------------------------------------------------------
    if settings.OPENAI_API_KEY:
        try:
            import openai as _openai

            client = _openai.AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
            completion = await client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=_build_text_messages(body),
                response_format={"type": "json_object"},
                max_tokens=600,
            )
            raw = completion.choices[0].message.content
            try:
                data = _coerce_response_data(json.loads(raw))
                return SetReviewResponse(**data, engine="openai")
            except (json.JSONDecodeError, pydantic.ValidationError):
                _logger.warning("OpenAI: bad JSON/schema — raw=%s", raw)
        except Exception:
            _logger.exception("OpenAI provider failed")

    # ------------------------------------------------------------------
    # Step 4: Offline fallback — always reachable
    # ------------------------------------------------------------------
    return _offline_review(body)
