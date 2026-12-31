"""Synthetic policy knowledge base. Every document is made up for the demo."""

import re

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

QUESTION = re.compile(
    r"[?？]|怎么|什么|啥|咋|谁|哪|多少|干嘛|如何|是否|能否|有没有|(\S)不\1|几[点岁号]"
    r"|(?<![没做干送])多久|(吗|呢|么)[。！!]?$"
)
# 「什么时候都行」「哪里都可以」 use a question word but are answers.
ANY = re.compile(r"(什么|啥|哪|几)\S{0,3}(都|也)(行|可以|能|成|好|没问题)")


def is_question(text: str) -> bool:
    return bool(QUESTION.search(ANY.sub("", text)))


def lookup(text: str) -> tuple[str, str] | None:
    for pattern, answer, source in ENTRIES:
        if re.search(pattern, text):
            return answer, source
    return None
