
from app.tts import generate_speech

text = "Hello! I am your AI voice assistant. How can I help you today?"

output = generate_speech(
    text,
    "test_output.wav"
)

print("Speech generated successfully!")
print("Audio saved at:", output)
