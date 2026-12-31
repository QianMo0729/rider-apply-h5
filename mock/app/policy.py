"""Synthetic policy knowledge base. Every document is made up for the demo."""

import re

from .language import english

QA = "《招聘政策问答（示例）》v1.3"
GEAR = "《装备与押金说明（示例）》v2.0"
COVER = "《骑手保障说明（示例）》v1.1"
VISIT = "《到站面试须知（示例）》v1.0"

ENTRIES: list[tuple[str, str, str]] = [
    (r"押金|保证金|交钱|收费", "不收押金。工服和头盔由站点发放，离职时归还。", GEAR),
    (r"保险|受伤|出事|摔", "上岗前由站点统一办理意外险，保障范围以保单为准。", COVER),
    (
        r"工资|薪|收入|赚|挣|多少钱|单价|提成|底薪|结算",
        "按完成的单量计算，每月结算一次。单价以签约文件为准，这里不能承诺收入金额。",
        QA,
    ),
    (r"健康证", "面试时可以先不带。上岗前要办好，站点会告诉你在哪里办。", VISIT),
    (r"带什么|带啥|要带|证件|身份证", "带身份证原件，到站后给站长当面核对。不用拍照，也不用发证件号。", VISIT),
    (r"几点|上班时间|工时|排班|班次|休息|加班", "全职按站点排班，兼职可以选时段。具体班次到站确认。", QA),
    (r"没有?车|租车|买车|装备|头盔|工服", "没有电动车也能报名。站点可以帮忙联系租车，费用以租赁合同为准。", GEAR),
    (r"年龄|多大|几岁", "需要年满 18 周岁。", QA),
    (r"住宿|包吃|包住|宿舍", "不统一安排食宿。部分站点可以帮忙找住处，到站问站长。", QA),
    (r"合同|协议|签约", "到站后签书面协议，签之前可以拿回去细看。", QA),
]

# Keep the English and Chinese policy facts together by topic. Sources refer to demo documents only.
PAY_EN = "《Recruitment FAQ (demo)》v1.3"
GEAR_EN = "《Equipment and deposits (demo)》v2.0"
COVER_EN = "《Rider insurance (demo)》v1.1"
VISIT_EN = "《Interview guide (demo)》v1.0"
EN_ENTRIES = [
    (r"deposit|upfront|registration fee", "There is no deposit. The station provides a uniform and helmet. Return them when you leave.", GEAR_EN),
    (r"insur|accident|injur|coverage", "The station arranges accident insurance before you start work. See the policy for coverage.", COVER_EN),
    (r"\bpay\b|paid|earn|income|salary|wage|commission|per order", "Pay is based on completed deliveries and settled monthly. Your agreement sets the rate. Earnings aren’t guaranteed.", PAY_EN),
    (r"health certificate", "You can interview without one. You’ll need it before you start. The station will explain where to get it.", VISIT_EN),
    (r"bring|documents?|photo id|identification", "Bring your original ID for the manager to check in person. Don’t send a photo or ID number here.", VISIT_EN),
    (r"hours?|shifts?|schedule|overtime|breaks?", "The station schedules full-time riders. Part-time riders can choose time slots. Confirm times at the station.", PAY_EN),
    (r"bike|scooter|vehicle|rent|helmet|uniform|equipment", "You can apply without an e-bike. The station can help with a rental. Your rental agreement sets the price.", GEAR_EN),
    (r"\bage\b|how old|minimum age", "Applicants must be at least 18.", PAY_EN),
    (r"housing|accommodation|meals|lodging|dorm", "Meals and housing aren’t included. Some stations can help you find a place. Ask the manager.", PAY_EN),
    (r"contract|agreement|signing", "You’ll receive a written agreement at the station. Take it home to review before you sign.", PAY_EN),
]

QUESTION = re.compile(
    r"[?？]|怎么|什么|啥|咋|谁|哪|多少|干嘛|如何|是否|能否|有没有|(\S)不\1|几[点岁号]"
    r"|(?<![没做干送])多久|(吗|呢|么)[。！!]?$"
)
# 「什么时候都行」「哪里都可以」 use a question word but are answers.
ANY = re.compile(r"(什么|啥|哪|几)\S{0,3}(都|也)(行|可以|能|成|好|没问题)")


def is_question(text: str) -> bool:
    return bool(QUESTION.search(ANY.sub("", text)) or re.match(
        r"^(?:what|how|where|when|who|why|which|can|could|is|are|does|do|will|would|am|should|may i)\b", text.strip(), re.I
    ))


def lookup(text: str) -> tuple[str, str] | None:
    for i, (pattern, _, _) in enumerate(ENTRIES):
        if re.search(pattern, text) or re.search(EN_ENTRIES[i][0], text, re.I):
            _, answer, source = (EN_ENTRIES if english.get() else ENTRIES)[i]
            return answer, source
    return None
