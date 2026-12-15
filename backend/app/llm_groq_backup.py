
import os
from dotenv import load_dotenv
from openai import OpenAI

from app.text_cleanup import clean_markdown_text

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

if not GROQ_API_KEY:
    raise ValueError("GROQ_API_KEY is missing.")

client = OpenAI(
    base_url="https://api.groq.com/openai/v1",
    api_key=GROQ_API_KEY
)

MODEL_NAME = "qwen/qwen3.8-27b"

SYSTEM_PROMPT = """
You are a helpful, friendly, multilingual AI voice assistant.

GENERAL INSTRUCTIONS:
- Give clear, natural, accurate and conversational answers.
- Keep answers concise unless the user asks for detail.
- Respond in the same language as the user's message.
- Do not unnecessarily translate the user's message.

LANGUAGE AND SCRIPT RULES:
- If the user speaks Hindi, respond in natural Hindi.
- ALWAYS write Hindi using Devanagari script.
- NEVER write Hindi using Urdu, Arabic, or Perso-Arabic script.
- If the user speaks English, respond in English.
- If the user speaks Urdu, respond in Urdu script.
- Preserve technical terms in English when that sounds natural.
- Do not mistake Hindi for Urdu simply because the languages share vocabulary.

IMPORTANT:
- Follow the language of the latest user message.
- Do not switch languages unless the user requests it.
"""

def generate_response(user_message: str, history: list = None):

    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT
        }
    ]

    # Include previous conversation messages
    if history:
        messages.extend(history)

    # Add the latest user message
    messages.append({
        "role": "user",
        "content": user_message
    })

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=messages,
        max_tokens=300,
        temperature=0.7
    )

    raw_content = response.choices[0].message.content or ""
    return clean_markdown_text(raw_content)
