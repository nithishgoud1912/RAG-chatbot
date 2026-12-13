"""Graph routing function and node implementations."""

from typing import Literal

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from chatbot import config
from chatbot.graph.state import ChatState


def choose_route(question: str) -> Literal["web", "document"]:
    """Route questions containing 'latest' (case-insensitive) to web; otherwise document."""
    return "web" if "latest" in question.lower() else "document"


def build_prompt(state: ChatState) -> dict[str, str]:
    """Format the incoming question into a prompt for the LLM."""
    formatted = f"{config.SYSTEM_INSTRUCTION}\n\n{state['question']}"
    return {"prompt": formatted}


def web_tool(state: ChatState) -> dict[str, str]:
    """Placeholder node for the web search route."""
    return {"route": "web"}


def document_tool(state: ChatState) -> dict[str, str]:
    """Placeholder node for the document retrieval route."""
    return {"route": "document"}


def llm_call(state: ChatState) -> dict[str, list[BaseMessage]]:
    """Call the LLM with full conversation history and return the response message."""
    history = state.get("messages") or [HumanMessage(content=state["question"])]
    messages: list[BaseMessage] = [
        SystemMessage(content=config.SYSTEM_INSTRUCTION),
        *history,
    ]
    ai_message = config.llm.invoke(messages)
    return {"messages": [ai_message]}
