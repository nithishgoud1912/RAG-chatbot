"""Application entrypoint for the terminal chatbot."""

from chatbot.cli.runner import run_chat
from chatbot.graph.workflow import build_workflow, workflow

__all__ = ["build_workflow", "run_chat", "workflow"]


if __name__ == "__main__":
    run_chat()
