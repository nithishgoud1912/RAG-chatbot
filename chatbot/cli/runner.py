"""Streaming response output and main interactive chat loop."""

from langchain_core.messages import HumanMessage
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph.state import CompiledStateGraph

from chatbot import config
from chatbot.cli.commands import handle_command
from chatbot.graph.state import ChatState
from chatbot.graph.workflow import build_workflow
from chatbot.memory.sqlite_store import list_threads, make_config


def stream_reply(
    compiled_workflow: CompiledStateGraph,
    question: str,
    thread_id: str,
) -> None:
    """Run one turn through the workflow and stream route and assistant tokens."""
    payload: ChatState = {
        "question": question,
        "messages": [HumanMessage(content=question)],
    }
    started = False
    for mode, data in compiled_workflow.stream(
        payload,
        config=make_config(thread_id),
        stream_mode=["messages", "updates"],
    ):
        if mode == "updates" and isinstance(data, dict):
            for node_update in data.values():
                if isinstance(node_update, dict) and "route" in node_update:
                    print(f"[route: {node_update['route']}]")
        elif mode == "messages":
            message_chunk, _metadata = data
            if message_chunk.content:
                if not started:
                    print("Assistant: ", end="", flush=True)
                    started = True
                print(message_chunk.content, end="", flush=True)
    if started:
        print()


def run_chat() -> None:
    """Start the interactive SQLite-backed terminal chat loop."""
    with SqliteSaver.from_conn_string(str(config.DB_PATH)) as checkpointer:
        persistent_workflow = build_workflow(checkpointer=checkpointer)
        existing = list_threads(checkpointer)
        current_thread = existing[0] if existing else "default"

        saved_count = len(
            persistent_workflow.get_state(make_config(current_thread)).values.get(
                "messages", []
            )
        )
        status = f"resumed {saved_count} messages" if saved_count else "new session"
        print(
            f"Chatbot ready (SQLite: {config.DB_PATH.name} | thread: {current_thread}, {status}). "
            "Type /help for commands."
        )

        while True:
            try:
                user_input = input(f"\n[{current_thread}] You: ").strip()
            except (EOFError, KeyboardInterrupt):
                print("\nGoodbye!")
                break

            if not user_input:
                continue

            if user_input.startswith("/") or user_input.lower() in {"exit", "quit"}:
                current_thread, should_continue = handle_command(
                    user_input,
                    current_thread,
                    persistent_workflow,
                    checkpointer,
                )
                if not should_continue:
                    print("Goodbye!")
                    break
                continue

            try:
                stream_reply(persistent_workflow, user_input, current_thread)
            except Exception as exc:
                print(f"\n[error] {exc}")
