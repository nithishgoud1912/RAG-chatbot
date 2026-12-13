"""Pydantic request and response schemas for auth and chat endpoints."""

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator


EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class SignUpRequest(BaseModel):
    """Payload for registering a new user account."""

    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not EMAIL_PATTERN.match(cleaned):
            raise ValueError("Please enter a valid email address.")
        return cleaned


class SignInRequest(BaseModel):
    """Payload for signing in with email and password."""

    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class UserDTO(BaseModel):
    """Public user profile returned to the client."""

    id: str
    name: str
    email: str


class AuthResponse(BaseModel):
    """JWT access token and authenticated user profile."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserDTO


class CreateChatRequest(BaseModel):
    """Optional title when starting a new chat."""

    title: str | None = Field(default=None, max_length=120)


class ChatRequest(BaseModel):
    """Payload for sending a message to an existing chat."""

    chat_id: str = Field(min_length=1, max_length=120)
    question: str = Field(min_length=1)


class MessageDTO(BaseModel):
    """Serialized conversation message returned to the UI."""

    id: str
    role: Literal["user", "assistant"]
    content: str


class ChatSummaryDTO(BaseModel):
    """Summary metadata for a user-owned chat."""

    chat_id: str
    title: str
    message_count: int
    last_message: str
    last_route: str | None
    updated_at: str
