"""LangGraph workflow construction and compilation."""

from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph

from chatbot.graph.nodes import (
    build_prompt,
    choose_route,
    document_tool,
    llm_call,
    web_tool,
)
from chatbot.graph.state import ChatState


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
