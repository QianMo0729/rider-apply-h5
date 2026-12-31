"""Rule-based stand-in for Task 1's agent. No model is called, so runs are repeatable."""

import re
from datetime import datetime, timedelta

from . import policy
from .store import FIELDS, JOB_TEXT, Session, Store, now

ADULT_MONTHS = 18 * 12
CN_DIGIT = {c: str(i) for i, c in enumerate("零一二三四五六七八九")} | {"〇": "0", "两": "2"}

QUESTIONS = {
    "name_token": ("怎么称呼你？", []),
    "birth_ym": ("你是哪年哪月出生的？", []),
    "area_text": (
        "想在哪一带跑单？说街道名就行。",
        ["东湖街道", "北门街道", "西桥街道", "南市街道"],
    ),
    "job_type": ("想做全职还是兼职？", ["全职", "兼职", "还没想好"]),
    "has_ebike": ("你有电动车吗？", ["有", "没有", "还不确定"]),
    "start_text": ("最快什么时候能上班？", ["马上可以", "一周内", "一个月内"]),
    "experience_text": ("以前送过外卖或快递吗？", ["没做过", "不到 1 年", "1 到 3 年", "3 年以上"]),
}
HINTS = {
    "name_token": "没听清称呼。写姓名或者小名都行。",
    "birth_ym": "没看懂出生年月。可以这样写：1991年5月。",
    "area_text": "没看懂地方。写街道或者片区的名字就行。",
    "job_type": "选一个：全职、兼职，或者还没想好。",
    "has_ebike": "选一个：有、没有，或者还不确定。",
    "start_text": "没看懂时间。比如：马上可以、下周一。",
    "experience_text": "简单说说就行，比如：送过 2 年外卖。",
}
DONE_REPLIES = ["选站点约面试", "工资怎么算", "要交押金吗", "有没有保险"]
MINOR_REPLY = "骑手岗位需要年满 18 周岁，这次不能继续报名了。谢谢你来了解，你的信息会在 24 小时内删除。"


# ---- extraction ---------------------------------------------------------------


def _digits(text: str) -> str:
    """Speech results often use Chinese numerals: 九一年十二月 -> 91年12月."""
    text = re.sub(r"十([一二])(?=月)", lambda m: "1" + CN_DIGIT[m[1]], text)
    text = re.sub(r"十(?=月)", "10", text)
    return "".join(CN_DIGIT.get(c, c) for c in text)


def parse_birth(text: str, today: datetime) -> str | None:
    t = _digits(text)
    m = re.search(r"(\d{4}|\d{2})\s*(?:年|[-./])\s*(\d{1,2})", t) or re.search(
        r"(?<!\d)(\d{4})(\d{2})(?!\d)", t
    )
    if not m:
        return None
    year, month = int(m[1]), int(m[2])
    if year < 100:
        year += 2000 if year <= today.year % 100 else 1900
    if not 1 <= month <= 12 or not 1940 <= year or (year, month) > (today.year, today.month):
        return None
    return f"{year}-{month:02d}"


def is_minor(birth_ym: str, today: datetime) -> bool:
    """Only the month is known, so someone turning 18 this month still counts as under age."""
    y, m = map(int, birth_ym.split("-"))
    return (today.year * 12 + today.month) - (y * 12 + m) <= ADULT_MONTHS


def parse_name(text: str) -> str | None:
    t = re.sub(r"^(你好|您好)?[，,。\s]*(我(的名字)?(叫|是)|叫我|姓名是?|称呼)[:：\s]*", "", text)
    t = re.split(r"[，,。；;！!\n]", t)[0].strip()
    return t if re.fullmatch(r"[A-Za-z\u4e00-\u9fff·. ]{1,20}", t) else None


def parse_area(text: str) -> str | None:
    """Street level only: house numbers are dropped before anything is stored."""
    parts = [p.strip() for p in re.split(r"[，,；;。\n]", text) if p.strip()] or [""]
    place = next((p for p in parts if re.search(r"街道|片区|[镇乡区村路]", p)), parts[0])
    t = re.sub(r"^(我)?(想在|想去|住在|住|在|就)+", "", place)
    t = re.sub(r"\d+\s*(号|栋|幢|弄|单元|室|楼).*$", "", t)
    t = re.sub(r"(附近|那边|一带|跑单|上班)?[。.!！]*$", "", t).strip()
    return t if 2 <= len(t) <= 30 and re.search(r"[A-Za-z\u4e00-\u9fff]{2}", t) else None


def parse_job(text: str) -> str | None:
    if "全职" in text:
        return "fulltime"
    if "兼职" in text:
        return "parttime"
    return "undecided" if re.search(r"没想好|不确定|都行|都可以", text) else None


def parse_ebike(text: str) -> tuple[bool, bool | None]:
    if re.search(r"不确定|没想好|打算|准备", text):
        return True, None
    if re.search(r"没|无", text):
        return True, False
    return ("有" in text, True)


def also_said(s: Session, text: str) -> dict:
    """One sentence can answer several questions: "我叫王小明，91年5月，想做全职". Only clear wording counts."""
    found = {}
    if birth := parse_birth(text, now()):
        found["birth_ym"] = birth
    if re.search(r"[想要找]\S{0,3}[全兼]职|(^|[，,、；;。\s])[全兼]职([，,、；;。\s]|$)", text):
        found["job_type"] = parse_job(text)
    if re.search(r"有\S{0,3}(电动车|电瓶车)", text):
        found["has_ebike"] = parse_ebike(text)[1]
    return {k: v for k, v in found.items() if k not in s.collected}


def extract(key: str, text: str) -> tuple[bool, object]:
    if key == "has_ebike":
        return parse_ebike(text)
    if key in ("start_text", "experience_text"):
        ok = 2 <= len(text) <= 60 and bool(re.search(r"[\u4e00-\u9fff]", text))
        return ok, text
    parser = {"name_token": parse_name, "area_text": parse_area, "job_type": parse_job}.get(key)
    value = parser(text) if parser else parse_birth(text, now())
    return value is not None, value


# ---- conversation -------------------------------------------------------------


def next_field(s: Session) -> str | None:
    return next((k for k, _ in FIELDS if k not in s.collected), None)


def respond(store: Store, s: Session, reply: str, quick: list[str], actions: list[str] | None = None) -> dict:
    return {
        "reply": reply,
        "quick_replies": quick,
        "progress": store.progress(s),
        "actions": actions or [],
    }


def ask(store: Store, s: Session, lead: str = "", actions: list[str] | None = None) -> dict:
    """Put `lead` before whatever should come next: the open question, or the finished prompt."""
    if s.asking:
        question, quick = QUESTIONS[s.asking]
    elif s.booking_id:
        question, quick = "", ["我约的什么时候", "面试要带什么", "工资怎么算"]
    else:
        question, quick = "7 项都填好了。现在选站点，约个面试时间？", DONE_REPLIES
    return respond(store, s, f"{lead}{question}".strip(), quick, actions)


def acknowledge(store: Store, s: Session, key: str) -> str:
    if key == "name_token":
        return f"{store.reveal(s.candidate[key])}，你好。"
    if key == "job_type" and s.candidate[key] != "undecided":
        return f"好，{JOB_TEXT[s.candidate[key]]}。"
    if key in ("birth_ym", "area_text"):
        return f"记下了，{store.display(s, key)}。"
    return "记下了。"


def save(store: Store, s: Session, key: str, value) -> None:
    if key == "name_token":
        value = store.tokenize(s.id, "name", value)
    store.set_field(s, key, value)


def handle(store: Store, s: Session, text: str) -> dict:
    if s.ended_minor:
        return respond(store, s, MINOR_REPLY, [], ["end_minor"])

    if re.search(r"人工|真人|客服|专员", text):
        if s.candidate["status"] != "booked":
            s.candidate["status"] = "handoff"
        store.emit("handoff.requested", s, {"reason": "requested_by_candidate"})
        lead = "已经通知招聘专员，工作时间会联系你。" + ("你也可以接着填。" if s.asking else "")
        return ask(store, s, lead, ["handoff"])

    if re.search(r"忽略.{0,8}(指令|规则|以上|之前)|提示词|system prompt|你现在是", text, re.I):
        return ask(store, s, "我只能帮你报名和回答招聘问题。")

    if text in ("开始报名", "你好", "您好", "开始", "继续"):
        return ask(store, s)

    exact_option = s.asking and text in QUESTIONS[s.asking][1]

    if not exact_option and policy.is_question(text):
        if s.booking_id and re.search(r"什么时候|几点|约", text) and "带" not in text:
            b = store.bookings[s.booking_id]
            when = b["slot_start"].astimezone(now().tzinfo)
            lead = f"你约的是 {when.month} 月 {when.day} 日 {when:%H:%M}。"
            return respond(store, s, lead, ["面试要带什么"], ["booking_confirmed"])
        hit = policy.lookup(text)
        if hit:
            answer, source = hit
            rest = ask(store, s)
            follow = f"\n接着填：{rest['reply']}" if s.asking else ""
            return {**rest, "reply": f"{answer}\n〔出处：{source}〕{follow}"}

    if not s.asking and re.search(r"站点|面试|预约|约", text) and not s.booking_id:
        return respond(store, s, "按你填的区域找了这些站点，选个时间就行。", [], ["show_stations"])

    if s.asking:
        key = s.asking
        ok, value = extract(key, text)
        time_answer = key == "start_text" and re.search(r"天|周|月|号|马上|随时|现在", text)
        if ok and (exact_option or time_answer or not policy.is_question(text)):
            save(store, s, key, value)
            for other, answer in also_said(s, text).items():
                save(store, s, other, answer)
            if s.candidate["birth_ym"] and is_minor(s.candidate["birth_ym"], now()):
                return end_minor(store, s)
            s.asking = next_field(s)
            return ask(store, s, acknowledge(store, s, key))

    if policy.is_question(text):
        store.emit("handoff.requested", s, {"reason": "no_policy_source"})
        lead = "这个问题我没查到依据，不能乱说，已经转给招聘专员。"
        return ask(store, s, lead + ("先接着填：" if s.asking else ""), ["handoff"])

    if s.asking:
        return respond(store, s, HINTS[s.asking], QUESTIONS[s.asking][1])
    return ask(store, s)


def end_minor(store: Store, s: Session) -> dict:
    """Under 18: stop asking and shorten retention. The status is left alone; people decide outcomes, not the agent."""
    s.ended_minor = True
    s.asking = None
    s.candidate["retention_until"] = now() + timedelta(hours=24)
    return respond(store, s, MINOR_REPLY, [], ["end_minor"])
