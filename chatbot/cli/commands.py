"""Slash command handlers and terminal display helpers."""

from langchain_core.messages import BaseMessage, HumanMessage
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph.state import CompiledStateGraph

from chatbot.memory.sqlite_store import (
    generate_thread_id,
    list_threads,
    make_config,
)


def print_help() -> None:
    """Display available terminal chat commands."""
    print(
        "Commands:\n"
        "  /new [thread_id]     Start a new conversation thread\n"
        "  /switch <thread_id>  Switch to another thread\n"
        "  /threads             List saved conversation threads\n"
        "  /history             Show messages in the current thread\n"
        "  /clear               Delete saved messages in the current thread\n"
        "  /help                Show this help message\n"
        "  /exit | exit | quit  Exit the chatbot"
    )


def print_threads(checkpointer: SqliteSaver, current_thread: str) -> None:
    """List saved threads from SQLite and indicate the active one."""
    threads = list_threads(checkpointer)
    if not threads:
        print(f"No saved threads yet (active: {current_thread}).")
        return
    print("--- Saved Threads ---")
    for tid in threads:
        marker = "*" if tid == current_thread else " "
        print(f" {marker} {tid}")
    if current_thread not in threads:
        print(f" * {current_thread} (unsaved)")
    print("-" * 21)


def print_history(compiled_workflow: CompiledStateGraph, thread_id: str) -> None:
    """Print saved conversation messages for the given thread."""
    snapshot = compiled_workflow.get_state(make_config(thread_id))
    messages: list[BaseMessage] = snapshot.values.get("messages", [])
    if not messages:
        print(f"No messages in thread '{thread_id}'.")
        return
    print(f"--- History ({thread_id}) ---")
    for msg in messages:
        role = "You" if isinstance(msg, HumanMessage) else "Assistant"
        print(f"{role}: {msg.content}")
    print("-" * 24)


def handle_command(
    raw: str,
    current_thread: str,
    compiled_workflow: CompiledStateGraph,
    checkpointer: SqliteSaver,
) -> tuple[str, bool]:
    """Process a slash/exit command. Returns (next_thread_id, should_continue)."""
    parts = raw.split(maxsplit=1)
    cmd = parts[0].lower()
    arg = parts[1].strip() if len(parts) > 1 else ""

    if cmd in {"/exit", "/quit", "exit", "quit"}:
        return current_thread, False
    if cmd == "/help":
        print_help()
    elif cmd == "/threads":
        print_threads(checkpointer, current_thread)
    elif cmd == "/history":
        print_history(compiled_workflow, current_thread)
    elif cmd == "/clear":
        checkpointer.delete_thread(current_thread)
        print(f"Cleared history for thread '{current_thread}'.")
    elif cmd == "/new":
        existing = list_threads(checkpointer)
        new_id = arg or generate_thread_id(existing)
        if new_id in existing:
            print(f"Thread '{new_id}' already exists; switched to it.")
        else:
            print(f"Started new thread: {new_id}")
        return new_id, True
    elif cmd == "/switch":
        if not arg:
            print("Usage: /switch <thread_id>")
        else:
            print(f"Switched to thread: {arg}")
            return arg, True
    else:
        print(f"Unknown command: {parts[0]}. Type /help for available commands.")

    return current_thread, True
