from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class TopicGuideUpdate(BaseModel):
    topic: str = Field(min_length=1, max_length=100)
    how_to_spot: str = Field(default="", max_length=10000)
    key_idea: str = Field(default="", max_length=10000)

    @field_validator("topic")
    @classmethod
    def topic_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Topic cannot be blank")
        return value


class TopicGuideOut(BaseModel):
    topic: str
    how_to_spot: str
    key_idea: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
