"""Application configuration, environment loading, and LLM initialization."""

import os
from pathlib import Path

from dotenv import load_dotenv
from langchain_groq import ChatGroq


ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = ROOT_DIR / "chatbot.db"
SYSTEM_INSTRUCTION = "Answer the query in a clear and concise manner."
DEFAULT_MODEL = "openai/gpt-oss-20b"

load_dotenv(ROOT_DIR / ".env")

if not os.getenv("GROQ_API_KEY"):
    raise RuntimeError("GROQ_API_KEY is missing or empty. Check your .env file.")

llm = ChatGroq(model=DEFAULT_MODEL)
