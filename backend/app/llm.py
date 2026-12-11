
import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

if not GROQ_API_KEY:
    raise ValueError("GROQ_API_KEY is missing.")

client = OpenAI(
    base_url="https://api.groq.com/openai/v1",
    api_key=GROQ_API_KEY
)

MODEL_NAME = "qwen/qwen3.8-27b"


def generate_response(user_message: str):

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a helpful, friendly AI voice assistant. "
                    "Give clear, natural and concise answers. "
                    "Respond in the language used by the user."
                )
            },
            {
                "role": "user",
                "content": user_message
            }
        ],
        max_tokens=300,
        temperature=0.7
    )

    return response.choices[0].message.content
