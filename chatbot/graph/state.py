"""LangGraph state definition for the chatbot."""

from typing import Annotated, Literal, NotRequired, TypedDict

from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages


class ChatState(TypedDict):
    """Shared state passed across graph nodes."""

    messages: NotRequired[Annotated[list[BaseMessage], add_messages]]
    question: str
    route: NotRequired[Literal["web", "document"]]
    prompt: NotRequired[str]
