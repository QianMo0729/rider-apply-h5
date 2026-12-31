"""English presentation of the same schema. Translate only descriptions, examples and labels."""

from .language import MESSAGES

LABELS = {
    "骑手报名 H5 依赖接口（mock）": "Rider application API (mock)",
    "按共用接口契约 v1 实现。每个接口带 `x-contract`：`v1` 为契约原文规定，`extension` 为契约未写明、由本任务提出的接口，集成时需与对应任务确认。": "Each operation identifies its owner and contract status. `v1` is required by shared contract v1. An `extension` is proposed here and needs agreement with the named team. Send `Accept-Language: en` for English or `zh-CN` for Chinese (default).",
    "任务 1 · Agent 会话": "Task 1 · Agent sessions",
    "创建会话（必须先有同意记录）": "Start a session after recording consent",
    "同一个键重复提交只生效一次，重复请求返回首次结果": "Reusing a key with the same request returns the original result without repeating its effects.",
    "没有权限，或尚未同意告知内容": "Access denied or missing consent",
    "参数不合法": "Invalid input",
    "任务 1": "Task 1",
    "发送一条消息": "Send a message",
    "会话令牌无效或授权已撤回": "Invalid token or withdrawn consent",
    "资源不存在": "Resource not found",
    "语音转文字": "Speech to text",
    "语音转文字（请求体为音频原始字节）": "Transcribe raw audio bytes (simulated result)",
    "发单方确认": "Pending client confirmation",
    "任务 3 · 站点与预约": "Task 3 · Stations and bookings",
    "按意向区域推荐站点，含距离、在招人数、可约时段": "List stations with distance, vacancies and interview times near the selected area",
    "任务 3": "Task 3",
    "预约到站面试": "Book a station interview",
    "状态冲突，例如时段约满": "Conflict, for example a full time slot",
    "查看预约": "View a booking",
    "改约：新时段占用成功后才释放旧时段": "Reserve the new time before releasing the old one",
    "取消预约，重复取消不报错": "Cancel a booking, safely repeatable",
    "任务 5 · 同意、权利与保险箱": "Task 5 · Consent, data rights and vault",
    "记录同意：版本号与同意时间": "Record the notice version and consent time",
    "任务 5": "Task 5",
    "查看我的信息（姓名、手机号已掩码）": "View my application with masked name and phone",
    "更正我的信息": "Correct my information",
    "下载信息副本（本人可见完整内容）": "Export my full data as the applicant",
    "撤回同意并立即删除全部信息，会话令牌随即失效": "Withdraw consent, delete data immediately and revoke the session",
    "姓名、手机号换令牌": "Tokenize a name or phone number",
    "令牌换明文：求职者令牌一律拒绝": "Detokenize a value (always denied for applicant tokens)",
    "站长虚拟号，不暴露真实号码": "Relay number that protects both parties’ phone numbers",
    "王**": "A**",
    "Exactly the four contract v1 keys. Policy sources are inlined in `reply` as 〔出处：《文档名》版本〕.": "The four v1 properties are unchanged. The English reply includes [Source: Document name v1.0] where applicable.",
    "候选人契约字段名": "Contract field name",
    "出生年月": "Birth month and year",
    "展示值，称呼已掩码": "Display value with the name masked",
    "1991 年 5 月": "1991-05",
    "扩展字段。缺省时 H5 用 session_id 作为会话令牌": "Optional extension. The H5 falls back to session_id as the session token.",
    "距离的起点：求职者填写的意向区域，不使用手机定位": "Distances use the selected area. The phone’s location is never requested.",
    "true 表示模拟识别结果，H5 会提示求职者核对": "True means the transcript is simulated. The H5 shows a warning before sending."
}


def translate_schema(value):
    if isinstance(value, dict):
        return {k: translate_schema(v) for k, v in value.items()}
    if isinstance(value, list):
        return [translate_schema(v) for v in value]
    if isinstance(value, str):
        return LABELS.get(value, MESSAGES.get(value, value))
    return value
