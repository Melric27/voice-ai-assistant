
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.llm import generate_response

router = APIRouter(
    prefix="/api/chat",
    tags=["Chat"]
)


class ChatRequest(BaseModel):
    message: str


@router.post("/")
def chat(request: ChatRequest):

    if not request.message.strip():
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    try:
        answer = generate_response(request.message)

        return {
            "success": True,
            "user_message": request.message,
            "assistant_response": answer
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"LLM error: {str(e)}"
        )
