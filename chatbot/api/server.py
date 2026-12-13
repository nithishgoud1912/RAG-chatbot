"""FastAPI server exposing JWT auth and SQLite-backed LangGraph chat endpoints."""

from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager
import json
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from langchain_core.messages import BaseMessage, HumanMessage
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph.state import CompiledStateGraph

from chatbot import config
from chatbot.api.dependencies import get_current_user
from chatbot.api.schemas import (
    AuthResponse,
    ChatRequest,
    ChatSummaryDTO,
    CreateChatRequest,
    MessageDTO,
    SignInRequest,
    SignUpRequest,
    UserDTO,
)
from chatbot.auth.security import (
    create_access_token,
    get_jwt_secret,
    hash_password,
    verify_password,
)
from chatbot.graph.state import ChatState
from chatbot.graph.workflow import build_workflow
from chatbot.memory.auth_store import AuthStore, ChatRecord, UserRecord
from chatbot.memory.sqlite_store import make_config


def _serialize_messages(messages: list[BaseMessage]) -> list[MessageDTO]:
    """Convert LangChain BaseMessage objects to UI-ready DTOs."""
    result: list[MessageDTO] = []
    for idx, msg in enumerate(messages):
        role: Literal["user", "assistant"] = (
            "user" if isinstance(msg, HumanMessage) else "assistant"
        )
        msg_id = str(getattr(msg, "id", None) or f"{role}-{idx}")
        result.append(
            MessageDTO(id=msg_id, role=role, content=str(msg.content))
        )
    return result


def _get_chat_summary(
    workflow: CompiledStateGraph,
    chat: ChatRecord,
) -> ChatSummaryDTO:
    """Build summary metadata for a user-owned chat from SQLite state."""
    values = workflow.get_state(make_config(chat.chat_id)).values
    messages: list[BaseMessage] = values.get("messages", [])
    last_message = str(messages[-1].content) if messages else ""
    last_route = values.get("route")
    return ChatSummaryDTO(
        chat_id=chat.chat_id,
        title=chat.title,
        message_count=len(messages),
        last_message=last_message,
        last_route=str(last_route) if last_route else None,
        updated_at=chat.updated_at,
    )


def _require_owned_chat(
    auth_store: AuthStore,
    user: UserRecord,
    chat_id: str,
) -> ChatRecord:
    """Verify the chat exists and belongs to the authenticated user."""
    chat = auth_store.get_chat(user.id, chat_id)
    if chat is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chat not found.",
        )
    return chat


def _format_sse(payload: dict[str, object]) -> str:
    """Encode a JSON event line following the Server-Sent Events protocol."""
    return f"data: {json.dumps(payload)}\n\n"


def _stream_chat_events(
    workflow: CompiledStateGraph,
    question: str,
    chat_id: str,
) -> Iterator[str]:
    """Yield SSE events for route updates, streamed tokens, and completion."""
    payload: ChatState = {
        "question": question,
        "messages": [HumanMessage(content=question)],
    }
    try:
        for mode, data in workflow.stream(
            payload,
            config=make_config(chat_id),
            stream_mode=["messages", "updates"],
        ):
            if mode == "updates" and isinstance(data, dict):
                for node_update in data.values():
                    if isinstance(node_update, dict) and "route" in node_update:
                        yield _format_sse(
                            {"type": "route", "route": node_update["route"]}
                        )
            elif mode == "messages":
                message_chunk, _metadata = data
                if message_chunk.content:
                    yield _format_sse(
                        {"type": "token", "content": str(message_chunk.content)}
                    )
        yield _format_sse({"type": "done", "chat_id": chat_id})
    except Exception as exc:
        yield _format_sse({"type": "error", "message": str(exc)})


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Manage SQLite checkpointer and auth store for the FastAPI lifecycle."""
    auth_store = AuthStore(config.DB_PATH)
    try:
        app.state.auth_store = auth_store
        app.state.jwt_secret = get_jwt_secret(auth_store)
        with SqliteSaver.from_conn_string(str(config.DB_PATH)) as checkpointer:
            app.state.checkpointer = checkpointer
            app.state.workflow = build_workflow(checkpointer=checkpointer)
            yield
    finally:
        auth_store.close()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    application = FastAPI(title="RAG Chatbot API", lifespan=lifespan)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @application.post(
        "/api/auth/signup",
        response_model=AuthResponse,
        status_code=status.HTTP_201_CREATED,
    )
    def sign_up(body: SignUpRequest, request: Request) -> AuthResponse:
        auth_store: AuthStore = request.app.state.auth_store
        jwt_secret: str = request.app.state.jwt_secret
        try:
            user = auth_store.create_user(
                name=body.name,
                email=body.email,
                password_hash=hash_password(body.password),
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=str(exc),
            ) from exc

        token = create_access_token(user, jwt_secret)
        return AuthResponse(
            access_token=token,
            user=UserDTO(id=user.id, name=user.name, email=user.email),
        )

    @application.post("/api/auth/signin", response_model=AuthResponse)
    def sign_in(body: SignInRequest, request: Request) -> AuthResponse:
        auth_store: AuthStore = request.app.state.auth_store
        jwt_secret: str = request.app.state.jwt_secret
        record = auth_store.get_user_by_email(body.email)
        if record is None or not verify_password(
            body.password, record.password_hash
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        token = create_access_token(record.user, jwt_secret)
        return AuthResponse(
            access_token=token,
            user=UserDTO(
                id=record.user.id,
                name=record.user.name,
                email=record.user.email,
            ),
        )

    @application.get("/api/auth/me", response_model=UserDTO)
    def get_me(current_user: UserRecord = Depends(get_current_user)) -> UserDTO:
        return UserDTO(
            id=current_user.id,
            name=current_user.name,
            email=current_user.email,
        )

    @application.get("/api/chats", response_model=list[ChatSummaryDTO])
    def get_chats(
        request: Request,
        current_user: UserRecord = Depends(get_current_user),
    ) -> list[ChatSummaryDTO]:
        auth_store: AuthStore = request.app.state.auth_store
        workflow: CompiledStateGraph = request.app.state.workflow
        return [
            _get_chat_summary(workflow, chat)
            for chat in auth_store.list_chats(current_user.id)
        ]

    @application.post(
        "/api/chats",
        response_model=ChatSummaryDTO,
        status_code=status.HTTP_201_CREATED,
    )
    def create_chat(
        body: CreateChatRequest,
        request: Request,
        current_user: UserRecord = Depends(get_current_user),
    ) -> ChatSummaryDTO:
        auth_store: AuthStore = request.app.state.auth_store
        workflow: CompiledStateGraph = request.app.state.workflow
        chat = auth_store.create_chat(current_user.id, title=body.title)
        return _get_chat_summary(workflow, chat)

    @application.get("/api/chats/{chat_id}/history")
    def get_history(
        chat_id: str,
        request: Request,
        current_user: UserRecord = Depends(get_current_user),
    ) -> dict[str, object]:
        auth_store: AuthStore = request.app.state.auth_store
        workflow: CompiledStateGraph = request.app.state.workflow
        chat = _require_owned_chat(auth_store, current_user, chat_id)
        values = workflow.get_state(make_config(chat.chat_id)).values
        messages = _serialize_messages(values.get("messages", []))
        return {
            "chat_id": chat.chat_id,
            "title": chat.title,
            "route": values.get("route"),
            "messages": [m.model_dump() for m in messages],
        }

    @application.post("/api/chats/{chat_id}/clear")
    def clear_chat_messages(
        chat_id: str,
        request: Request,
        current_user: UserRecord = Depends(get_current_user),
    ) -> dict[str, str]:
        auth_store: AuthStore = request.app.state.auth_store
        checkpointer: SqliteSaver = request.app.state.checkpointer
        _require_owned_chat(auth_store, current_user, chat_id)
        checkpointer.delete_thread(chat_id)
        return {"cleared": chat_id}

    @application.delete("/api/chats/{chat_id}")
    def delete_chat(
        chat_id: str,
        request: Request,
        current_user: UserRecord = Depends(get_current_user),
    ) -> dict[str, str]:
        auth_store: AuthStore = request.app.state.auth_store
        checkpointer: SqliteSaver = request.app.state.checkpointer
        _require_owned_chat(auth_store, current_user, chat_id)
        checkpointer.delete_thread(chat_id)
        auth_store.delete_chat(current_user.id, chat_id)
        return {"deleted": chat_id}

    @application.post("/api/chat")
    def chat(
        body: ChatRequest,
        request: Request,
        current_user: UserRecord = Depends(get_current_user),
    ) -> StreamingResponse:
        question = body.question.strip()
        if not question:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Question cannot be empty.",
            )
        auth_store: AuthStore = request.app.state.auth_store
        workflow: CompiledStateGraph = request.app.state.workflow
        owned = _require_owned_chat(auth_store, current_user, body.chat_id.strip())
        auth_store.touch_chat(current_user.id, owned.chat_id, question)
        return StreamingResponse(
            _stream_chat_events(workflow, question, owned.chat_id),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
            },
        )

    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("chatbot.api.server:app", host="127.0.0.1", port=8000, reload=False)
