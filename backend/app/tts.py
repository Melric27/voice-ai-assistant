
import wave
from pathlib import Path
from piper_tts import PiperVoice

# Locate the voice model
BASE_DIR = Path(__file__).resolve().parent.parent
VOICE_PATH = BASE_DIR / "voices" / "en_US-lessac-medium.onnx"

# Load model once when the module is imported
voice = PiperVoice.load(str(VOICE_PATH))


def generate_speech(text: str, output_path: str):

    with wave.open(output_path, "wb") as wav_file:
        voice.synthesize_wav(text, wav_file)

    return output_path
