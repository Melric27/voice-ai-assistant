
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.llm import generate_response
from app.conversation_service import (
    create_conversation,
    conversation_exists,
    get_conversation_history,
    save_message
)

router = APIRouter(
    prefix="/api/chat",
    tags=["Chat"]
)


class ChatRequest(BaseModel):
    message: str
    conversation_id: str | None = None


@router.post("/")
def chat(request: ChatRequest):

    if not request.message.strip():
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    try:
        conversation_id = request.conversation_id

        # Create a new conversation if no ID is provided
        if conversation_id is None:
            conversation_id = create_conversation()

        # Validate an existing conversation
        elif not conversation_exists(conversation_id):
            raise HTTPException(
                status_code=404,
                detail="Conversation not found."
            )

        # Retrieve previous conversation history
        history = get_conversation_history(conversation_id)

        # Generate response using previous messages
        answer = generate_response(
            request.message,
            history=history
        )

        # Save the latest user and assistant messages
        save_message(
            conversation_id,
            "user",
            request.message
        )

        save_message(
            conversation_id,
            "assistant",
            answer
        )

        return {
            "success": True,
            "conversation_id": conversation_id,
            "user_message": request.message,
            "assistant_response": answer
        }

    except HTTPException:
        raise

    except Exception as e:
        import traceback
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=f"Chat error: {str(e)}"
        )
