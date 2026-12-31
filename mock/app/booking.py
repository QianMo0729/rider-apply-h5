"""Task 3 stand-in: station recommendation and interview booking."""

from datetime import datetime, time, timedelta
from math import asin, cos, radians, sin, sqrt
from uuid import UUID, uuid4

from fastapi import APIRouter

from .deps import CurrentSession, IdempotencyKey, errors, not_found, once, spec
from .models import BookingCreate, BookingOut, StationList
from .language import tr
from .store import CST, ApiException, Session, now, store

router = APIRouter(prefix="/api/v1", tags=["任务 3 · 站点与预约"])

# Fictional stations placed on empty desert coordinates, so navigation never points at a real address.
STATIONS = {
    s["id"]: s
    for s in [
        {"id": "st-donghu", "name": "东湖一站", "lat": 40.5080, "lng": 102.0085, "open_quota": 8, "address": "东湖街道示例路 1 号"},
        {"id": "st-beimen", "name": "北门站", "lat": 40.5260, "lng": 101.9870, "open_quota": 5, "address": "北门街道示例路 2 号"},
        {"id": "st-xiqiao", "name": "西桥站", "lat": 40.4915, "lng": 101.9560, "open_quota": 12, "address": "西桥街道示例路 3 号"},
        {"id": "st-nanshi", "name": "南市站", "lat": 40.4700, "lng": 102.0010, "open_quota": 3, "address": "南市街道示例路 4 号"},
        {"id": "st-gaoxin", "name": "高新站", "lat": 40.5150, "lng": 102.0600, "open_quota": 6, "address": "高新片区示例路 5 号"},
    ]
}
AREAS = {"东湖": (40.500, 102.000), "北门": (40.530, 101.990), "西桥": (40.495, 101.950), "南市": (40.465, 102.005), "高新": (40.512, 102.055)}
AREAS.update({en: AREAS[zh] for zh, en in zip(tuple(AREAS), ("east lake", "north gate", "west bridge", "south market", "tech park"))})
CENTER = (40.500, 101.990)
HOURS = (10, 14, 16)
CAPACITY = 3
NOTES = [
    "提前 10 分钟到，跟前台说来面试骑手",
    "带身份证原件，给站长当面核对",
    "有健康证就带上，没有也能面试",
    "面试约 20 分钟，不收任何费用",
]


def distance_m(a: tuple[float, float], b: tuple[float, float]) -> int:
    lat1, lng1, lat2, lng2 = map(radians, (*a, *b))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return round(2 * 6371000 * asin(sqrt(h)))


def origin(s: Session) -> tuple[float, float]:
    area = s.candidate["area_text"] or ""
    return next((xy for key, xy in AREAS.items() if key in area.casefold()), CENTER)


def slot_times() -> list[datetime]:
    today = now().date()
    return [
        datetime.combine(today + timedelta(days=d), time(h), CST) for d in range(1, 4) for h in HOURS
    ]


def remaining(s: Session, station_id: str, slot: datetime) -> int:
    # Tomorrow 14:00 starts out full, so the "full" state is always visible in the demo.
    full = slot == datetime.combine(now().date() + timedelta(days=1), time(14), CST)
    return 0 if full else CAPACITY - store.taken[(s.namespace, station_id, slot.isoformat())]


def quota(s: Session, station_id: str) -> int:
    used = sum(n for (ns, sid, _), n in store.taken.items() if ns == s.namespace and sid == station_id)
    return max(0, STATIONS[station_id]["open_quota"] - used)


def station_view(s: Session, station_id: str) -> dict:
    st = STATIONS[station_id]
    return {
        **st, "name": tr(st["name"]), "address": tr(st["address"]),
        "open_quota": quota(s, station_id), "distance_m": distance_m(origin(s), (st["lat"], st["lng"])),
    }


def booking_view(s: Session, b: dict) -> dict:
    st = station_view(s, b["station_id"])
    index = list(STATIONS).index(b["station_id"]) + 1
    return {
        **b,
        "station": st,
        "address": st["address"],
        "distance_m": st["distance_m"],
        "manager_virtual_phone": f"000-1807-{index:04d}",
        "arrival_notes": [tr(note) for note in NOTES],
    }


def current_booking(s: Session) -> dict | None:
    return booking_view(s, store.bookings[s.booking_id]) if s.booking_id else None


def reserve(s: Session, station_id: str, slot: datetime) -> str:
    if station_id not in STATIONS:
        raise not_found("站点不存在")
    if slot not in slot_times():
        raise ApiException(422, "slot_unavailable", "这个时间不能约，换一个吧")
    if remaining(s, station_id, slot) <= 0:
        raise ApiException(409, "slot_full", "这个时间刚被约满，换一个吧")
    if quota(s, station_id) <= 0:
        raise ApiException(409, "station_full", "这个站点招满了，换一个站点吧")
    key = slot.astimezone(CST).isoformat()
    store.taken[(s.namespace, station_id, key)] += 1
    return key


def release(s: Session, b: dict) -> None:
    store.taken[(s.namespace, b["station_id"], b["slot_start"].astimezone(CST).isoformat())] -= 1


def owned(s: Session, booking_id: UUID) -> dict:
    b = store.bookings.get(booking_id)
    if not b or b["candidate_id"] != s.candidate["id"]:
        raise not_found("没有找到这个预约")
    return b


def cancel(s: Session, b: dict) -> None:
    if b["status"] != "booked":
        return
    release(s, b)
    b["status"] = "cancelled"
    s.booking_id = None
    s.candidate["status"], s.candidate["station_id"] = "complete", None
    store.emit("booking.cancelled", s, {"booking_id": str(b["id"]), "station_id": b["station_id"]})


@router.get(
    "/stations/recommendations",
    response_model=StationList,
    responses=errors(401),
    summary="按意向区域推荐站点，含距离、在招人数、可约时段",
    openapi_extra=spec("extension", "任务 3"),
)
def recommend(s: CurrentSession):
    with store.lock:
        stations = [
            {**station_view(s, sid), "slots": [{"slot_start": t, "remaining": remaining(s, sid, t)} for t in slot_times()]}
            for sid in STATIONS
        ]
    stations.sort(key=lambda x: (x["open_quota"] == 0, x["distance_m"]))
    return {"origin_text": s.candidate["area_text"] or tr("你填的区域"), "stations": stations}


@router.post(
    "/bookings",
    status_code=201,
    response_model=BookingOut,
    responses=errors(401, 404, 409, 422),
    summary="预约到站面试",
    openapi_extra=spec("extension", "任务 3"),
)
def create_booking(body: BookingCreate, s: CurrentSession, idempotency_key: IdempotencyKey = None):
    def run():
        if s.ended_minor or len(s.collected) < 7:
            raise ApiException(409, "candidate_incomplete", "先把 7 项信息填完再约面试")
        if s.booking_id:
            raise ApiException(409, "booking_exists", "你已经约过面试了，可以改时间")
        reserve(s, body.station_id, body.slot_start)
        b = {
            "id": uuid4(),
            "candidate_id": s.candidate["id"],
            "station_id": body.station_id,
            "slot_start": body.slot_start.astimezone(CST),
            "status": "booked",
        }
        store.bookings[b["id"]] = b
        s.booking_id = b["id"]
        s.candidate["status"], s.candidate["station_id"] = "booked", body.station_id
        store.emit("booking.created", s, {"booking_id": str(b["id"]), "station_id": body.station_id})
        return booking_view(s, b)

    return once(str(s.id), idempotency_key, ("book", body), run)


@router.get(
    "/bookings/{booking_id}",
    response_model=BookingOut,
    responses=errors(401, 404),
    summary="查看预约",
    openapi_extra=spec("extension", "任务 3"),
)
def get_booking(booking_id: UUID, s: CurrentSession):
    return booking_view(s, owned(s, booking_id))


@router.patch(
    "/bookings/{booking_id}",
    response_model=BookingOut,
    responses=errors(401, 404, 409, 422),
    summary="改约：新时段占用成功后才释放旧时段",
    openapi_extra=spec("extension", "任务 3"),
)
def reschedule(booking_id: UUID, body: BookingCreate, s: CurrentSession, idempotency_key: IdempotencyKey = None):
    def run():
        b = owned(s, booking_id)
        if b["status"] != "booked":
            raise ApiException(409, "booking_not_active", "这个预约已经取消，请重新预约")
        if (b["station_id"], b["slot_start"]) != (body.station_id, body.slot_start):
            reserve(s, body.station_id, body.slot_start)
            release(s, b)
            store.emit("booking.cancelled", s, {"booking_id": str(b["id"]), "station_id": b["station_id"], "rescheduled": True})
            b.update(station_id=body.station_id, slot_start=body.slot_start.astimezone(CST))
            s.candidate["station_id"] = body.station_id
            store.emit("booking.created", s, {"booking_id": str(b["id"]), "station_id": body.station_id, "rescheduled": True})
        return booking_view(s, b)

    return once(str(s.id), idempotency_key, ("reschedule", booking_id, body), run)


@router.post(
    "/bookings/{booking_id}/cancel",
    response_model=BookingOut,
    responses=errors(401, 404),
    summary="取消预约，重复取消不报错",
    openapi_extra=spec("extension", "任务 3"),
)
def cancel_booking(booking_id: UUID, s: CurrentSession):
    with store.lock:
        b = owned(s, booking_id)
        cancel(s, b)
        return booking_view(s, b)
