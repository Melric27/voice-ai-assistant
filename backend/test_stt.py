
from app.stt import transcribe_audio

audio_path = input("Enter audio file path: ")

result = transcribe_audio(audio_path)

print("\nTranscription:", result["text"])
print("Detected language:", result["language"])
print("Language confidence:", result["language_probability"])
