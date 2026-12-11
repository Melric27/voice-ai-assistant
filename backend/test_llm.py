
from app.llm import generate_response

question = "Explain what an API is in simple terms."

print("User:", question)

answer = generate_response(question)

print("\nAssistant:", answer)
