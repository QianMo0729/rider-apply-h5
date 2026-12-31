"""Request/response models.

Field names and enums marked "contract v1" come from the shared contract and must not change.
Everything else is this task's proposal and is tagged `x-contract: extension` in the OpenAPI document.
"""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints

BirthYm = Annotated[str, StringConstraints(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Channel = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{1,64}$")]

JobType = Literal["fulltime", "parttime", "undecided"]
HealthCert = Literal["none", "holding", "processing", "unknown"]
CandidateStatus = Literal[
    "new", "collecting", "complete", "booked", "interviewed", "hired", "rejected", "handoff"
]
BookingStatus = Literal["booked", "cancelled", "done", "no_show"]
Action = Literal["show_stations", "booking_confirmed", "handoff", "end_minor"]


class ApiError(BaseModel):
    """Contract v1 error body."""

    code: str = Field(examples=["slot_full"])
    message: str = Field(examples=["这个时间刚被约满，换一个吧"])


# ---- Task 1: agent session -------------------------------------------------


class SessionCreate(BaseModel):
    """The contract does not define a request body. These fields are ignored by services that do not need them."""

    consent_id: UUID | None = None
    consent_version: str | None = None
    consent_at: AwareDatetime | None = None
    source_channel: Channel = "direct"


class SessionCreated(BaseModel):
    session_id: UUID
    session_token: str = Field(description="扩展字段。缺省时 H5 用 session_id 作为会话令牌")
    candidate_id: UUID


class MessageIn(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class ProgressField(BaseModel):
    key: str = Field(examples=["birth_ym"], description="候选人契约字段名")
    label: str = Field(examples=["出生年月"])
    value: str = Field(examples=["1991 年 5 月"], description="展示值，称呼已掩码")


class Progress(BaseModel):
    done: int = Field(ge=0)
    total: int = Field(ge=1)
    fields: list[ProgressField]


class MessageOut(BaseModel):
    """Exactly the four contract v1 keys. Policy sources are inlined in `reply` as 〔出处：《文档名》版本〕."""

    model_config = ConfigDict(extra="forbid")

    reply: str
    quick_replies: list[str]
    progress: Progress
    actions: list[Action]


# ---- Task 3: stations and bookings -----------------------------------------


class Station(BaseModel):
    id: str
    name: str
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    open_quota: int = Field(ge=0)


class Slot(BaseModel):
    slot_start: AwareDatetime
    remaining: int = Field(ge=0)


class StationOption(Station):
    address: str
    distance_m: int = Field(ge=0)
    slots: list[Slot]


class StationList(BaseModel):
    origin_text: str = Field(description="距离的起点：求职者填写的意向区域，不使用手机定位")
    stations: list[StationOption]


class BookingCreate(BaseModel):
    station_id: str
    slot_start: AwareDatetime


class BookingCore(BaseModel):
    id: UUID
    candidate_id: UUID
    station_id: str
    slot_start: AwareDatetime
    status: BookingStatus


class BookingOut(BookingCore):
    station: Station
    address: str
    distance_m: int
    manager_virtual_phone: str = Field(description="站长虚拟号，不暴露真实号码")
    arrival_notes: list[str]


# ---- Task 5: consent, rights, vault ----------------------------------------


class ConsentIn(BaseModel):
    consent_version: str = Field(min_length=1, max_length=32)
    consent_at: AwareDatetime
    source_channel: Channel = "direct"


class ConsentOut(ConsentIn):
    consent_id: UUID
    received_at: datetime


class Candidate(BaseModel):
    """Contract v1 candidate. Real name and phone never appear here, only vault tokens."""

    id: UUID
    name_token: str | None
    phone_token: str | None
    birth_ym: BirthYm | None
    area_text: str | None
    job_type: JobType | None
    has_ebike: bool | None
    start_text: str | None
    experience_text: str | None
    health_cert: HealthCert
    source_channel: str
    station_id: str | None
    status: CandidateStatus
    consent_version: str
    consent_at: datetime
    retention_until: datetime
    created_at: datetime
    updated_at: datetime


class Masked(BaseModel):
    name: str | None = Field(examples=["王**"])
    phone: str | None = Field(examples=["138****8000"])


class MyRecord(BaseModel):
    candidate: Candidate
    masked: Masked
    progress: Progress
    booking: BookingOut | None


class CandidatePatch(BaseModel):
    """Corrections. Name and phone are changed by token: tokenize first, then send the token."""

    model_config = ConfigDict(extra="forbid")

    name_token: str | None = None
    phone_token: str | None = None
    birth_ym: BirthYm | None = None
    area_text: ShortText | None = None
    job_type: JobType | None = None
    has_ebike: bool | None = None
    start_text: ShortText | None = None
    experience_text: ShortText | None = None


class ExportMessage(BaseModel):
    role: Literal["user", "agent"]
    text: str
    at: datetime


class ExportOut(BaseModel):
    generated_at: datetime
    name: str | None
    phone: str | None
    candidate: Candidate
    booking: BookingOut | None
    messages: list[ExportMessage]


class WithdrawOut(BaseModel):
    receipt_id: str
    withdrawn_at: datetime
    deleted: list[str]


class TokenizeIn(BaseModel):
    type: Literal["name", "phone"]
    value: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class TokenizeOut(BaseModel):
    token: str


class DetokenizeIn(BaseModel):
    token: str
    reason: str = Field(min_length=1)


# ---- Speech to text ----------------------------------------------------------


class Transcript(BaseModel):
    text: str
    simulated: bool = Field(default=False, description="true 表示模拟识别结果，H5 会提示求职者核对")
