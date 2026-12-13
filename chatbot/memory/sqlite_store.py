"""SQLite checkpointer configuration and thread helpers."""

from langchain_core.runnables import RunnableConfig
from langgraph.checkpoint.sqlite import SqliteSaver


def make_config(thread_id: str) -> RunnableConfig:
    """Create a LangGraph runnable config bound to a thread ID."""
    return {"configurable": {"thread_id": thread_id}}


def list_threads(checkpointer: SqliteSaver) -> list[str]:
    """Return persisted thread IDs ordered from most recently active to oldest."""
    return list(
        dict.fromkeys(
            cp.config["configurable"]["thread_id"]
            for cp in checkpointer.list(None)
        )
    )


def generate_thread_id(existing: list[str]) -> str:
    """Return the next unused default thread name (e.g. chat-1, chat-2)."""
    existing_set = set(existing)
    index = 1
    while f"chat-{index}" in existing_set:
        index += 1
    return f"chat-{index}"
