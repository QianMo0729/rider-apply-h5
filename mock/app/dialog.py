"""Rule-based stand-in for Task 1's agent. No model is called, so runs are repeatable."""

import re
from datetime import datetime, timedelta

from . import policy
from .language import english, tr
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


QUESTIONS_EN = {
    "name_token": ("What should I call you?", []),
    "birth_ym": ("What month and year were you born?", []),
    "area_text": ("Where would you like to deliver? A street or district is enough.",
                  ["East Lake", "North Gate", "West Bridge", "South Market"]),
    "job_type": ("Would you like full-time or part-time work?", ["Full-time", "Part-time", "Undecided"]),
    "has_ebike": ("Do you have an e-bike?", ["Yes", "No", "Not sure"]),
    "start_text": ("When could you start?", ["Now", "Within a week", "Within a month"]),
    "experience_text": ("How much delivery experience do you have?", ["None", "Under 1 year", "1 to 3 years", "Over 3 years"]),
}
HINTS_EN = {
    "name_token": "Enter your name or nickname.",
    "birth_ym": "Enter a month and year, such as May 1991 or 1991-05.",
    "area_text": "Enter a street or district name.",
    "job_type": "Choose full-time, part-time or undecided.",
    "has_ebike": "Choose yes, no or not sure.",
    "start_text": "For example, now or next Monday.",
    "experience_text": "For example, two years of deliveries.",
}
DONE_EN = ["Choose a station", "How is pay calculated?", "Is there a deposit?", "Am I insured?"]
MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()


def local(zh: str, en: str) -> str:
    return en if english.get() else zh


def prompt(key: str) -> tuple[str, list[str]]:
    return (QUESTIONS_EN if english.get() else QUESTIONS)[key]


def underage() -> str:
    return local(MINOR_REPLY, "Applicants must be at least 18. Thank you for your interest. Your data will be deleted within 24 hours.")


# ---- extraction ---------------------------------------------------------------


def _digits(text: str) -> str:
    """Speech results often use Chinese numerals: 九一年十二月 -> 91年12月."""
    text = re.sub(r"十([一二])(?=月)", lambda m: "1" + CN_DIGIT[m[1]], text)
    text = re.sub(r"十(?=月)", "10", text)
    return "".join(CN_DIGIT.get(c, c) for c in text)


def parse_birth(text: str, today: datetime) -> str | None:
    t = _digits(text)
    t = re.sub(r"\b(\d{1,2})/(\d{4})\b", r"\2-\1", t)
    m = re.search(r"(\d{4}|\d{2})\s*(?:年|[-./])\s*(\d{1,2})", t) or re.search(
        r"(?<!\d)(\d{4})(\d{2})(?!\d)", t
    )
    if m:
        year, month = int(m[1]), int(m[2])
    elif words := re.search(r"\b([A-Za-z]+)[ ,]+(\d{4})\b", t):
        prefix = words[1][:3].lower()
        if prefix not in MONTHS:
            return None
        year, month = int(words[2]), MONTHS.index(prefix) + 1
    else:
        return None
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
    t = re.sub(r"^(?:(?:hello|hi)[, ]+)?(?:my name is|call me|i am|i['’]m)\s+", "", t, flags=re.I)
    t = re.split(r"[，,。；;！!\n]", t)[0].strip().strip(".")
    return t if re.fullmatch(r"[A-Za-z\u4e00-\u9fff·. ]{1,20}", t) else None


def parse_area(text: str) -> str | None:
    """Street level only: house numbers are dropped before anything is stored."""
    parts = [p.strip() for p in re.split(r"[，,；;。\n]", text) if p.strip()] or [""]
    place = next((p for p in parts if re.search(r"街道|片区|[镇乡区村路]", p)), parts[0])
    t = re.sub(r"^(我)?(想在|想去|住在|住|在|就)+", "", place)
    t = re.sub(r"\d+\s*(号|栋|幢|弄|单元|室|楼).*$", "", t)
    t = re.sub(r"(附近|那边|一带|跑单|上班)?[。.!！]*$", "", t).strip()
    t = re.sub(r"^(?:(?:I (?:live|want to (?:work|deliver)) )?(?:in|near|at) )?\d*\s*", "", t, flags=re.I)
    t = re.split(r"\s+(?:#|apt\.?|unit|flat|suite|\d+)\s*\d*", t, maxsplit=1, flags=re.I)[0].strip()
    return t if 2 <= len(t) <= 30 and re.search(r"[A-Za-z\u4e00-\u9fff]{2}", t) else None


def parse_job(text: str) -> str | None:
    if "全职" in text or re.search(r"\bfull[- ]?time\b", text, re.I):
        return "fulltime"
    if "兼职" in text or re.search(r"\bpart[- ]?time\b", text, re.I):
        return "parttime"
    return "undecided" if re.search(r"没想好|不确定|都行|都可以|undecided|not sure|either", text, re.I) else None


def parse_ebike(text: str) -> tuple[bool, bool | None]:
    if re.search(r"不确定|没想好|打算|准备|not sure|uncertain|undecided", text, re.I):
        return True, None
    if re.search(r"没|无|\b(no|not|don['’]t|without)\b", text, re.I):
        return True, False
    return ("有" in text or bool(re.search(r"\b(yes|have|own|do)\b", text, re.I)), True)


def also_said(s: Session, text: str) -> dict:
    """One sentence can answer several questions: "我叫王小明，91年5月，想做全职". Only clear wording counts."""
    found = {}
    if birth := parse_birth(text, now()):
        found["birth_ym"] = birth
    if re.search(r"\b(?:full|part)[- ]?time\b", text, re.I) or re.search(r"[想要找]\S{0,3}[全兼]职|(^|[，,、；;。\s])[全兼]职([，,、；;。\s]|$)", text):
        found["job_type"] = parse_job(text)
    if re.search(r"有\S{0,3}(电动车|电瓶车)|\b(?:have|own|no|without)\b.{0,15}(?:bike|scooter)\b", text, re.I):
        found["has_ebike"] = parse_ebike(text)[1]
    return {k: v for k, v in found.items() if k not in s.collected}


def extract(key: str, text: str) -> tuple[bool, object]:
    if key == "has_ebike":
        return parse_ebike(text)
    if key in ("start_text", "experience_text"):
        ok = 2 <= len(text) <= 60 and bool(re.search(r"[a-zA-Z\u4e00-\u9fff]", text))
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
        question, quick = prompt(s.asking)
    elif s.booking_id:
        question, quick = "", (["When is my interview?", "What should I bring?", "How is pay calculated?"] if english.get() else ["我约的什么时候", "面试要带什么", "工资怎么算"])
    elif english.get():
        question, quick = "All 7 answers saved. Choose a station to book an interview.", DONE_EN
    else:
        question, quick = "7 项都填好了。现在选站点，约个面试时间？", DONE_REPLIES
    if lead and question and english.get():
        lead += " "
    return respond(store, s, f"{lead}{question}".strip(), quick, actions)


def acknowledge(store: Store, s: Session, key: str) -> str:
    if key == "name_token":
        name = store.reveal(s.candidate[key])
        return local(f"{name}，你好。", f"Hi, {name}.")
    if key == "job_type" and s.candidate[key] != "undecided":
        job = JOB_TEXT[s.candidate[key]]
        return local(f"好，{job}。", f"{tr(job)}. Got it.")
    if key in ("birth_ym", "area_text"):
        value = store.display(s, key)
        return local(f"记下了，{value}。", f"Saved {value}.")
    return local("记下了。", "Got it.")


def save(store: Store, s: Session, key: str, value) -> None:
    if key == "name_token":
        value = store.tokenize(s.id, "name", value)
    store.set_field(s, key, value)


def handle(store: Store, s: Session, text: str) -> dict:
    if s.ended_minor:
        return respond(store, s, underage(), [], ["end_minor"])

    if re.search(r"人工|真人|客服|专员|\b(?:human|recruiter|talk to staff|talk to a person)\b", text, re.I):
        if s.candidate["status"] != "booked":
            s.candidate["status"] = "handoff"
        store.emit("handoff.requested", s, {"reason": "requested_by_candidate"})
        lead = "已经通知招聘专员，工作时间会联系你。" + ("你也可以接着填。" if s.asking else "")
        if english.get():
            lead = "A recruiter has been notified." + (" You can keep applying." if s.asking else "")
        return ask(store, s, lead, ["handoff"])

    if re.search(r"忽略.{0,8}(指令|规则|以上|之前)|提示词|system prompt|ignore .{0,15}instructions|你现在是", text, re.I):
        return ask(store, s, local("我只能帮你报名和回答招聘问题。", "I can only help with applications and hiring questions."))

    if text.casefold() in ("开始报名", "你好", "您好", "开始", "继续", "start application", "hello", "hi", "continue"):
        return ask(store, s)

    exact_option = s.asking and (text in QUESTIONS[s.asking][1] or text in QUESTIONS_EN[s.asking][1])

    if not exact_option and policy.is_question(text):
        if s.booking_id and re.search(r"什么时候|几点|约|when is my interview|my booking", text, re.I) and "带" not in text:
            b = store.bookings[s.booking_id]
            when = b["slot_start"].astimezone(now().tzinfo)
            lead = f"你约的是 {when.month} 月 {when.day} 日 {when:%H:%M}。"
            if english.get():
                lead = f"Your interview is on {when:%b %d at %H:%M} (UTC+8)."
            return respond(store, s, lead, [local("面试要带什么", "What should I bring?")], ["booking_confirmed"])
        hit = policy.lookup(text)
        if hit:
            answer, source = hit
            rest = ask(store, s)
            if english.get():
                follow = f"\nContinue: {rest['reply']}" if s.asking else ""
                document = source.replace("《", "").replace("》", " ")
                return {**rest, "reply": f"{answer}\n[Source: {document}]{follow}"}
            follow = f"\n接着填：{rest['reply']}" if s.asking else ""
            return {**rest, "reply": f"{answer}\n〔出处：{source}〕{follow}"}

    if not s.asking and re.search(r"站点|面试|预约|约|station|book|interview", text, re.I) and not s.booking_id:
        return respond(store, s, local("按你填的区域找了这些站点，选个时间就行。", "Here are stations near your chosen area. Pick a time."), [], ["show_stations"])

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
        if english.get():
            return ask(store, s, "I couldn’t verify that, so I’ve asked a recruiter to help.", ["handoff"])
        return ask(store, s, lead + ("先接着填：" if s.asking else ""), ["handoff"])

    if s.asking:
        return respond(store, s, (HINTS_EN if english.get() else HINTS)[s.asking], prompt(s.asking)[1])
    return ask(store, s)


def end_minor(store: Store, s: Session) -> dict:
    """Under 18: stop asking and shorten retention. The status is left alone; people decide outcomes, not the agent."""
    s.ended_minor = True
    s.asking = None
    s.candidate["retention_until"] = now() + timedelta(hours=24)
    return respond(store, s, underage(), [], ["end_minor"])
