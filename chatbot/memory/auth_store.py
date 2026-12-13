"""SQLite storage for user accounts, JWT config, and per-user chat ownership."""

from contextlib import closing
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
import secrets
import sqlite3
import threading
import uuid


@dataclass(frozen=True)
class UserRecord:
    """Public user account fields."""

    id: str
    name: str
    email: str
    created_at: str


@dataclass(frozen=True)
class UserWithPassword:
    """User record including password hash for credential verification."""

    user: UserRecord
    password_hash: str


@dataclass(frozen=True)
class ChatRecord:
    """Chat metadata owned by a specific user."""

    chat_id: str
    user_id: str
    title: str
    created_at: str
    updated_at: str


def _utc_now() -> str:
    return datetime.now(UTC).isoformat()


def _summarize_title(question: str, max_length: int = 44) -> str:
    cleaned = " ".join(question.split())
    if not cleaned:
        return "New Chat"
    if len(cleaned) <= max_length:
        return cleaned
    return f"{cleaned[: max_length - 3].rstrip()}..."


class AuthStore:
    """Thread-safe SQLite repository for users and per-user chats."""

    def __init__(self, db_path: Path) -> None:
        self._conn = sqlite3.connect(str(db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._lock = threading.Lock()
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.executescript(
                """
                PRAGMA journal_mode=WAL;
                PRAGMA foreign_keys=ON;

                CREATE TABLE IF NOT EXISTS app_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS user_chats (
                    chat_id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_user_chats_user_updated
                ON user_chats (user_id, updated_at DESC);
                """
            )
            self._conn.commit()

    def close(self) -> None:
        """Close the underlying SQLite connection."""
        with self._lock:
            self._conn.close()

    def get_or_create_jwt_secret(self) -> str:
        """Fetch or generate a persistent fallback JWT signing secret."""
        with self._lock, closing(self._conn.cursor()) as cur:
            row = cur.execute(
                "SELECT value FROM app_settings WHERE key = 'jwt_secret'"
            ).fetchone()
            if row is not None:
                return str(row["value"])
            secret = secrets.token_hex(32)
            cur.execute(
                "INSERT INTO app_settings (key, value) VALUES ('jwt_secret', ?)",
                (secret,),
            )
            self._conn.commit()
            return secret

    def create_user(
        self,
        name: str,
        email: str,
        password_hash: str,
    ) -> UserRecord:
        """Create a new user account or raise ValueError if email already exists."""
        user_id = str(uuid.uuid4())
        normalized_email = email.strip().lower()
        clean_name = name.strip()
        now = _utc_now()
        try:
            with self._lock, closing(self._conn.cursor()) as cur:
                cur.execute(
                    """
                    INSERT INTO users (id, name, email, password_hash, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (user_id, clean_name, normalized_email, password_hash, now),
                )
                self._conn.commit()
        except sqlite3.IntegrityError as exc:
            raise ValueError("An account with this email already exists.") from exc
        return UserRecord(
            id=user_id,
            name=clean_name,
            email=normalized_email,
            created_at=now,
        )

    def get_user_by_email(self, email: str) -> UserWithPassword | None:
        """Look up a user and their password hash by normalized email."""
        normalized_email = email.strip().lower()
        with self._lock, closing(self._conn.cursor()) as cur:
            row = cur.execute(
                """
                SELECT id, name, email, password_hash, created_at
                FROM users
                WHERE email = ?
                """,
                (normalized_email,),
            ).fetchone()
        if row is None:
            return None
        return UserWithPassword(
            user=UserRecord(
                id=str(row["id"]),
                name=str(row["name"]),
                email=str(row["email"]),
                created_at=str(row["created_at"]),
            ),
            password_hash=str(row["password_hash"]),
        )

    def get_user_by_id(self, user_id: str) -> UserRecord | None:
        """Look up a user by ID."""
        with self._lock, closing(self._conn.cursor()) as cur:
            row = cur.execute(
                "SELECT id, name, email, created_at FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        if row is None:
            return None
        return UserRecord(
            id=str(row["id"]),
            name=str(row["name"]),
            email=str(row["email"]),
            created_at=str(row["created_at"]),
        )

    def create_chat(self, user_id: str, title: str | None = None) -> ChatRecord:
        """Create a new chat owned by the given user."""
        chat_id = f"chat-{uuid.uuid4().hex[:12]}"
        clean_title = (title or "").strip() or "New Chat"
        now = _utc_now()
        with self._lock, closing(self._conn.cursor()) as cur:
            cur.execute(
                """
                INSERT INTO user_chats (chat_id, user_id, title, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (chat_id, user_id, clean_title, now, now),
            )
            self._conn.commit()
        return ChatRecord(
            chat_id=chat_id,
            user_id=user_id,
            title=clean_title,
            created_at=now,
            updated_at=now,
        )

    def list_chats(self, user_id: str) -> list[ChatRecord]:
        """Return all chats owned by the user ordered newest-updated first."""
        with self._lock, closing(self._conn.cursor()) as cur:
            rows = cur.execute(
                """
                SELECT chat_id, user_id, title, created_at, updated_at
                FROM user_chats
                WHERE user_id = ?
                ORDER BY updated_at DESC, rowid DESC
                """,
                (user_id,),
            ).fetchall()
        return [
            ChatRecord(
                chat_id=str(row["chat_id"]),
                user_id=str(row["user_id"]),
                title=str(row["title"]),
                created_at=str(row["created_at"]),
                updated_at=str(row["updated_at"]),
            )
            for row in rows
        ]

    def get_chat(self, user_id: str, chat_id: str) -> ChatRecord | None:
        """Return a chat record only if it belongs to the specified user."""
        with self._lock, closing(self._conn.cursor()) as cur:
            row = cur.execute(
                """
                SELECT chat_id, user_id, title, created_at, updated_at
                FROM user_chats
                WHERE chat_id = ? AND user_id = ?
                """,
                (chat_id, user_id),
            ).fetchone()
        if row is None:
            return None
        return ChatRecord(
            chat_id=str(row["chat_id"]),
            user_id=str(row["user_id"]),
            title=str(row["title"]),
            created_at=str(row["created_at"]),
            updated_at=str(row["updated_at"]),
        )

    def touch_chat(
        self,
        user_id: str,
        chat_id: str,
        question: str,
    ) -> None:
        """Update updated_at and derive a title from the first question if untitled."""
        now = _utc_now()
        with self._lock, closing(self._conn.cursor()) as cur:
            row = cur.execute(
                "SELECT title FROM user_chats WHERE chat_id = ? AND user_id = ?",
                (chat_id, user_id),
            ).fetchone()
            if row is None:
                return
            current_title = str(row["title"])
            next_title = (
                _summarize_title(question)
                if current_title == "New Chat"
                else current_title
            )
            cur.execute(
                """
                UPDATE user_chats
                SET title = ?, updated_at = ?
                WHERE chat_id = ? AND user_id = ?
                """,
                (next_title, now, chat_id, user_id),
            )
            self._conn.commit()

    def delete_chat(self, user_id: str, chat_id: str) -> bool:
        """Delete a user-owned chat record and return whether it existed."""
        with self._lock, closing(self._conn.cursor()) as cur:
            cur.execute(
                "DELETE FROM user_chats WHERE chat_id = ? AND user_id = ?",
                (chat_id, user_id),
            )
            deleted = cur.rowcount > 0
            self._conn.commit()
        return deleted
