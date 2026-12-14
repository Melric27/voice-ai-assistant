
from fastapi import APIRouter, HTTPException

from app.conversation_service import (
    get_all_conversations,
    get_conversation_details,
    delete_conversation
)

router = APIRouter(
    prefix="/api/conversations",
    tags=["Conversations"]
)


# GET /api/conversations/
# Retrieve all conversations
@router.get("/")
def list_conversations():
    return {
        "conversations": get_all_conversations()
    }


# GET /api/conversations/{conversation_id}
# Retrieve one conversation and all its messages
@router.get("/{conversation_id}")
def retrieve_conversation(conversation_id: str):
    conversation = get_conversation_details(conversation_id)

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found."
        )

    return conversation


# DELETE /api/conversations/{conversation_id}
# Delete a conversation
@router.delete("/{conversation_id}")
def remove_conversation(conversation_id: str):
    deleted = delete_conversation(conversation_id)

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found."
        )

    return {
        "message": "Conversation deleted successfully.",
        "conversation_id": conversation_id
    }
