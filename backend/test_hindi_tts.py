
import wave
from pathlib import Path
from piper_tts import PiperVoice

# Load the Hindi Pratham voice
voice_path = Path("voices/hi_IN-pratham-medium.onnx")
voice = PiperVoice.load(str(voice_path))

# Hindi test sentence
text = "नमस्ते! मेरा नाम आपका वॉइस असिस्टेंट है। भारत की राजधानी नई दिल्ली है।"

# Generate audio
output_path = Path("hindi_test.wav")

with wave.open(str(output_path), "wb") as wav_file:
    voice.synthesize_wav(text, wav_file)

print(f"Audio generated successfully: {output_path.resolve()}")
