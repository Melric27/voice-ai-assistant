
import os
import re
import logging

import httpx
from dotenv import load_dotenv
from openai import OpenAI

from app.text_cleanup import clean_markdown_text

load_dotenv()

logger = logging.getLogger(__name__)

# Provider configuration
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "ollama").lower()

OLLAMA_BASE_URL = os.getenv(
    "OLLAMA_BASE_URL",
    "http://localhost:11434"
).rstrip("/")

OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

GROQ_FALLBACK_ENABLED = (
    os.getenv("GROQ_FALLBACK_ENABLED", "true").lower() == "true"
)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL_NAME = "qwen/qwen3.8-27b"

groq_client = None

if GROQ_API_KEY:
    groq_client = OpenAI(
        base_url="https://api.groq.com/openai/v1",
        api_key=GROQ_API_KEY
    )


SYSTEM_PROMPT = """
You are Frond, a helpful, friendly, multilingual AI voice assistant.

GENERAL INSTRUCTIONS:
- Give clear, natural, accurate and conversational answers.
- Keep answers concise unless the user asks for detail.
- Never reveal internal reasoning or private notes.
- Never repeat sentences unnecessarily.
- Avoid repetitive or unfinished answers.

LANGUAGE RULES:
- Follow the response language explicitly specified in the latest user message.
- English MUST be written in English using the Latin alphabet.
- Hindi MUST be written in Devanagari script.
- Urdu MUST be written in Urdu script.
- Never answer an English question in Urdu or Hindi.
- Never answer a Hindi question in Urdu script.
- Preserve technical terms in English when appropriate.
"""


def _detect_response_language(message: str) -> str:
    """Identify the supported language using the input script."""

    if re.search(r"[\u0900-\u097F]", message):
        return "Hindi"

    if re.search(r"[\u0600-\u06FF]", message):
        return "Urdu"

    return "English"


def _build_messages(user_message: str, history: list = None):
    language = _detect_response_language(user_message)

    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT
        }
    ]

    if history:
        messages.extend(history)

    messages.append({
        "role": "user",
        "content": (
            f"IMPORTANT: Respond ONLY in {language}. "
            f"Use the correct writing script for {language}. "
            f"Do not switch languages.\n\n"
            f"User message: {user_message}"
        )
    })

    return messages, language


def _remove_thinking_content(content: str) -> str:
    content = re.sub(
        r"<think>.*?</think>",
        "",
        content,
        flags=re.DOTALL | re.IGNORECASE
    )

    return content.strip()


def _has_wrong_script(content: str, language: str) -> bool:
    """Check for obvious script mismatches."""

    has_devanagari = bool(
        re.search(r"[\u0900-\u097F]", content)
    )

    has_arabic = bool(
        re.search(r"[\u0600-\u06FF]", content)
    )

    if language == "English":
        return has_devanagari or has_arabic

    if language == "Hindi":
        return has_arabic

    if language == "Urdu":
        return has_devanagari

    return False


def _call_ollama(messages: list) -> str:
    """Generate a response using local Ollama."""

    payload = {
        "model": OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "options": {
            "temperature": 0.2,
            "num_predict": 200
        }
    }

    timeout = httpx.Timeout(180.0, connect=5.0)

    response = httpx.post(
        f"{OLLAMA_BASE_URL}/api/chat",
        json=payload,
        timeout=timeout
    )

    response.raise_for_status()

    data = response.json()

    content = data.get("message", {}).get("content", "")

    if not content or not content.strip():
        raise RuntimeError("Ollama returned an empty response.")

    return content.strip()


def _call_groq(messages: list) -> str:
    """Generate a response using Groq as fallback."""

    if not groq_client:
        raise RuntimeError(
            "Groq fallback requested, but GROQ_API_KEY is not configured."
        )

    response = groq_client.chat.completions.create(
        model=GROQ_MODEL_NAME,
        messages=messages,
        max_tokens=300,
        temperature=0.2
    )

    return response.choices[0].message.content or ""


def generate_response(user_message: str, history: list = None) -> str:

    messages, language = _build_messages(user_message, history)

    if LLM_PROVIDER == "ollama":

        try:
            raw_content = _call_ollama(messages)

            if _has_wrong_script(raw_content, language):
                logger.warning(
                    "Ollama returned the wrong script. Retrying locally."
                )

                retry_messages = messages[:-1] + [
                    {
                        "role": "system",
                        "content": (
                            f"Your previous response used the wrong script. "
                            f"Respond ONLY in {language}. "
                            f"Do not use any other language or script. "
                            f"Give a short, direct answer."
                        )
                    },
                    messages[-1]
                ]

                raw_content = _call_ollama(retry_messages)

            if _has_wrong_script(raw_content, language):
                raise RuntimeError(
                    f"Ollama repeatedly returned the wrong script "
                    f"for {language}."
                )

            logger.info("LLM provider: local Ollama")

        except Exception as ollama_error:

            logger.warning("Ollama failed: %s", ollama_error)

            if not GROQ_FALLBACK_ENABLED or not groq_client:
                raise RuntimeError(
                    "Local Ollama failed and Groq fallback is unavailable."
                ) from ollama_error

            logger.warning("Switching to Groq cloud fallback.")

            raw_content = _call_groq(messages)

    elif LLM_PROVIDER == "groq":

        raw_content = _call_groq(messages)
        logger.info("LLM provider: Groq")

    else:
        raise ValueError(
            f"Unsupported LLM_PROVIDER: {LLM_PROVIDER}"
        )

    final_answer = _remove_thinking_content(raw_content)
    final_answer = clean_markdown_text(final_answer)

    if not final_answer:
        raise RuntimeError("LLM returned an empty answer.")

    return final_answer
