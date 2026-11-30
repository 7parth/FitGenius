from pydantic import BaseModel, Field


class CoachMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str
    ts: str


class SendMessageRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)
    conversation_id: str | None = None  # if None → new conversation


class SendMessageResponse(BaseModel):
    conversation_id: str
    reply: str
    conversation_title: str
    engine: str | None = "LangChain + Groq"
    model: str | None = "llama-3.3-70b-versatile"


class CoachEngineInfo(BaseModel):
    provider: str
    model: str
    status: str
    framework: str = "LangChain"
    active: bool
    description: str


class ConversationSummary(BaseModel):
    id: str
    title: str
    message_count: int
    last_message_at: str | None
    created_at: str

    model_config = {"from_attributes": True}


class ConversationDetailResponse(BaseModel):
    id: str
    title: str
    messages: list[CoachMessage]
    message_count: int
    created_at: str

    model_config = {"from_attributes": True}
