# RAG Chatbot with Web Search

> **Motto:** Show where the answer came from. Say when the evidence runs out.

I'm building a terminal chatbot that can answer questions about one PDF and search the web when a question needs current information. My goal is to relearn LangChain and LangGraph by writing each piece myself. I want to be able to explain two things for every answer: which source the bot used and why it chose that route.

**Current stage:** The Python 3.12 virtual environment (`.venv`) is ready. The first coding milestone is one model call from `main.py`.

## What the chatbot will do

RAG stands for *retrieval-augmented generation*. If I ask “How many days can I borrow a book?”, the bot will look for the lending policy in the PDF. It will give the model the relevant passage so the answer uses the actual loan period.

| Route | When it applies | What I should see in the terminal |
| --- | --- | --- |
| `document` | A passage in the PDF supports the answer. | The route, the answer, and the PDF page with the supporting passage. |
| `web` | The question needs current or outside information, and a web source answers it. | The route, the answer, and the source URL. |
| `insufficient_evidence` | The available sources don't establish the answer. | The route and “I don't have enough evidence to answer that.” |

LangChain will retrieve passages and call the chat model. LangGraph will carry the question and evidence between steps and decide which step runs next. Finding a passage with similar wording is only the start. The passage needs to contain the fact the question asks for.

## Tech stack

| Piece | Tool or planned choice | Job |
| --- | --- | --- |
| Runtime and interface | Python 3.12, `.venv`, PowerShell terminal | Read a question and print the result. |
| Chat model | Groq through LangChain's `langchain-groq` package | Use `ChatGroq` for the first model call and later to phrase an answer from retrieved text. |
| Document loading | LangChain PDF loader and text splitter | Read one PDF, split long pages into passages, and keep each passage's page number. |
| Retrieval | Embedding model and a local vector store, to be chosen at the retrieval milestone | Represent passages and questions as vectors so the retriever can find passages with similar meanings. |
| Routing | LangGraph | Use shared state, nodes, and conditional edges to choose the document, web, or insufficient-evidence route. |
| Web search | Search API, provider to be chosen at the web milestone | Retrieve current public information and keep the URL alongside each result. |

## First exercise

From the project folder, activate the existing environment and install the Groq integration:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install langchain-groq
```

Create `main.py` beside `.venv`. Have a Groq API key ready and enter it using the hidden prompt shown in the docs. Write a script that asks “What is RAG in one sentence?” and prints the answer. The three pieces to look up are `ChatGroq`, `.invoke()`, and the returned message's `.content`. [LangChain's ChatGroq guide](https://docs.langchain.com/oss/python/integrations/chat/groq)

Run `python main.py`. Once the answer appears, replace the fixed question with `input()` and try a second question. That's the finish line for the first session.

## Build milestones

1. **Make one model call.** Complete the first exercise, then rebuild it from a blank file using what I remember.
2. **Practice routing.** Make a graph with two nodes and a simple rule I can test without a model. Print which node ran and explain what it read from state and what it updated. [LangGraph Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api)
3. **Retrieve from a few passages.** Start with short text I can inspect by eye. Print the retrieved passage before calling the model. Try one question the text answers and one it leaves open. [LangChain retrieval guide](https://docs.langchain.com/oss/python/langchain/retrieval)
4. **Load one PDF.** Replace the practice passages with text from a PDF. Check a retrieved passage and its page number against the original document.
5. **Connect the routes.** Add web search and run the three checks below. Consider a UI and chat history after the terminal version passes all three.

## How I'll know it works

For example, I could use a library handbook PDF that states the standard loan period. Each check has an outcome I can verify myself.

| Test question | Expected result |
| --- | --- |
| “According to the handbook, how long can I borrow a book?” | `document` and the exact loan period. The cited page contains the rule. |
| “What is the latest stable Python release?” | `web` and a version I can verify on the linked official Python release page. |
| “What title did I write on a slip of paper just now?” | `insufficient_evidence`. The title is private and absent from both sources, so the bot says it lacks evidence. |
