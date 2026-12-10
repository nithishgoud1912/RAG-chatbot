import os
from pathlib import Path
from typing import Annotated, Literal, NotRequired, TypedDict

from dotenv import load_dotenv
from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_groq import ChatGroq
from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.graph.state import CompiledStateGraph


load_dotenv()

if not os.getenv("GROQ_API_KEY"):
    raise RuntimeError("GROQ_API_KEY is missing or empty. Check your .env file.")

DB_PATH = Path(__file__).with_name("chatbot.db")
SYSTEM_INSTRUCTION = "Answer the query in a clear and concise manner."

llm = ChatGroq(model="openai/gpt-oss-20b")

class ChatState(TypedDict):
    messages: NotRequired[Annotated[list[BaseMessage], add_messages]]
    question: str
    route: NotRequired[Literal["web", "document"]]
    prompt: NotRequired[str]

def choose_route(question: str) -> Literal["web", "document"]:
    """Route questions containing 'latest' (case-insensitive) to web; otherwise document."""
    return "web" if "latest" in question.lower() else "document"


def build_prompt(state: ChatState) -> dict[str, str]:
    """Format the incoming question into a prompt for the LLM."""
    formatted = f"{SYSTEM_INSTRUCTION}\n\n{state['question']}"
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
        SystemMessage(content=SYSTEM_INSTRUCTION),
        *history,
    ]
    ai_message = llm.invoke(messages)
    return {"messages": [ai_message]}


def build_workflow(
    checkpointer: BaseCheckpointSaver | None = None,
) -> CompiledStateGraph:
    """Build and compile the chatbot LangGraph workflow."""
    graph = StateGraph(ChatState)

    graph.add_node("web_tool", web_tool)
    graph.add_node("document_tool", document_tool)
    graph.add_node("prompt", build_prompt)
    graph.add_node("llm_call", llm_call)

    graph.add_conditional_edges(
        START,
        lambda state: choose_route(state["question"]),
        {
            "web": "web_tool",
            "document": "document_tool",
        },
    )
    graph.add_edge("web_tool", "prompt")
    graph.add_edge("document_tool", "prompt")
    graph.add_edge("prompt", "llm_call")
    graph.add_edge("llm_call", END)

    return graph.compile(checkpointer=checkpointer)


workflow = build_workflow()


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


def run_chat() -> None:
    """Start the interactive SQLite-backed terminal chat loop."""
    with SqliteSaver.from_conn_string(str(DB_PATH)) as checkpointer:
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
            f"Chatbot ready (SQLite: {DB_PATH.name} | thread: {current_thread}, {status}). "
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


if __name__ == "__main__":
    run_chat()