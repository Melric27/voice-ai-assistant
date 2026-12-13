
import wave
from pathlib import Path
from piper_tts import PiperVoice
import re

# Locate the voice model
BASE_DIR = Path(__file__).resolve().parent.parent
VOICE_PATH = BASE_DIR / "voices" / "en_US-lessac-medium.onnx"

# Load model once when the module is imported
voice = PiperVoice.load(str(VOICE_PATH))


def generate_speech(text: str, output_path: str):
    text = clean_text_for_speech(text)

    with wave.open(output_path, "wb") as wav_file:
        voice.synthesize_wav(text, wav_file)

    return output_path

def clean_text_for_speech(text: str):
    # Remove Markdown bold and italic markers
    text = re.sub(r"\*{1,3}(.*?)\*{1,3}", r"\1", text)
    text = re.sub(r"_{1,3}(.*?)_{1,3}", r"\1", text)

    # Remove headings and inline code markers
    text = re.sub(r"(?m)^\s*#+\s*", "", text)
    text = text.replace("`", "")

    # Remove Markdown link formatting, retaining link text
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)

    return text.strip()
