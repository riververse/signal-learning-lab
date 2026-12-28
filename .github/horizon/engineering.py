"""Small, inspectable topic filter and evidence checks around the upstream Horizon orchestrator."""
import re
from urllib.parse import urlsplit
from src.orchestrator import HorizonOrchestrator
from src.models import SourceType

# Broad feeds get a subject check before model inference. Specialist feeds keep their own scope.
DEV = re.compile(r'\b(?:MCP|FastMCP|codex|copilot|cod(e|ing) agents?|agentic (?:coding|development|engineering)|AI[- ](?:coding|assisted|pair|programming|developer|code)|CLI agents?|cursor|opencode|aider|claude code|qwen code|gemini CLI|github models|AI code review|code generation|agent sdk|model context protocol)\b|编程助手|代码生成|智能体开发',re.I)
EMBEDDED = re.compile(r'\b(?:embedded|firmware|MCUs?|microcontrollers?|Cortex-M\w*|RTOS|Zephyr|FreeRTOS|RISC-V|STM32\w*|ESP32\w*|RP2\d+|Pico [2W]|AVR|FPGA|sensors?|encoders?|IMU|gyroscopes?|magnetometers?|accelerometers?|ADC|analog|oscilloscope|oscilloscopes|logic analy[sz]er|signal processing|filters?|sampling|digital signal|voltage meter|motor control|real.time|functional safety|DMA|I2C|SPI|UART|RS-?485|BiSS|EtherCAT|CAN bus|PIO|jitter|watchdog)\b|传感器|嵌入式|编码器|单片机|功能安全',re.I)
PREVIEW = re.compile(r'\b(?:alpha|nightly|canary|preview|snapshot|prerelease)\b',re.I)
GENERAL_DEV = {'OpenAI News','GitHub Changelog','Simon Willison'}
AGENT_RELEASES = {'Codex releases','Claude Code releases','Qwen Code','OpenCode releases'}

TOOL_NAMES = {
    'Codex releases': 'Codex', 'Claude Code releases': 'Claude Code',
    'OpenCode releases': 'OpenCode', 'Qwen Code': 'Qwen Code'
}
TOOLS = re.compile(r'\b(?:Claude Code|Qwen Code|Gemini CLI|Copilot|Codex|OpenCode|Cursor|Aider)\b',re.I)


def tool_name(item):
    if item.profile!='dev':
        return None
    source=item.metadata.get('feed_name','')
    if source in TOOL_NAMES:
        return TOOL_NAMES[source].lower()
    match=TOOLS.search(item.title)
    return match[0].lower() if match else None


def route(item):
    name = item.metadata.get('feed_name','')
    title = item.title
    if item.source_type == SourceType.HACKERNEWS or name in GENERAL_DEV:
        if DEV.search(title): return 'dev', ''
        if EMBEDDED.search(title): return 'embedded', ''
        return None,'综合源标题未命中工程主题'
    if name == 'Hackaday' and not EMBEDDED.search(title):
        return None,'综合硬件源标题未命中嵌入式主题'
    if name in AGENT_RELEASES:
        if PREVIEW.search(title):return None,'预览或夜间构建'
        if re.search(r'\bSDK\b',title,re.I) and (item.content or '').count('Bundled CLI Version')>1:
            return None,'仅列出打包的 CLI 版本'
        if len((item.content or '').strip()) < 45:return None,'缺少改动说明'
    return item.profile,''

def release_key(item):
    """Collapse same-tool, same-version mirrors within the GitHub release feeds."""
    name=item.metadata.get('feed_name')
    if name in AGENT_RELEASES:
        tag=urlsplit(str(item.url)).path.rstrip('/').split('/')[-1]
        version=re.fullmatch(r'(?:desktop-|cli-)?v?(\d+\.\d+\.\d+)',tag)
        if version: return name,version[1]
    return None

def release_rank(item):
    tag=urlsplit(str(item.url)).path.rstrip('/').split('/')[-1]
    return (bool(re.fullmatch(r'v?\d+\.\d+\.\d+',tag)),len(item.content or ''))

def shortlist(items):
    rows=[]
    picked={}
    pending=[]
    for item in items:
        group,why=route(item)
        row=dict(title=item.title,source=item.metadata.get('feed_name',item.source_type.value),
                 published=item.published_at.isoformat(),group=group,score=None,result=why or '候选')
        rows.append(row)
        if not group:continue
        item.profile=group
        product=TOOL_NAMES.get(item.metadata.get('feed_name'))
        if product and product.lower() not in item.title.lower():
            item.title=f'{product} · {item.title}'
        key=release_key(item)
        if key is not None:
            if key in picked:
                prev,previous=picked[key]
                if release_rank(prev) >= release_rank(item):
                    row['result']='同一工具同一版本的重复发布'
                    continue
                previous['result']='同一工具同一版本的重复发布'
            picked[key]=item,row
        pending.append((item,row))
    return [(it,row) for it,row in pending if row['result']=='候选'],rows

def guard_sources(item):
    """Apply evidence requirements after inference and before all publication."""
    if not item.processing:
        return
    comments = any(c.text.strip() for c in item.comments)
    link_only = item.source_type == SourceType.HACKERNEWS and not (item.content or '').strip()
    for lang, artifact in item.processing.artifacts.items():
        if not comments:
            artifact.blocks = [b for b in artifact.blocks if b.id != 'discussion']
        if link_only:
            # The original title is firmer evidence than claims inferred from comments.
            artifact.title = item.title
            artifact.blocks = [b for b in artifact.blocks if b.id in {'summary','discussion'}]
            for block in artifact.blocks:
                if block.id == 'summary':
                    block.content = ('这条投稿只提供了标题和链接，未抓取链接内的正文。技术细节请查原文。'
                                     if lang == 'zh' else
                                     'Only the headline and URL were available for this submission. Check the linked source for technical details.')
                elif block.id == 'discussion':
                    block.title = '读者观点（模型归纳）' if lang == 'zh' else 'Reader opinions summarized by AI'


class EngineeringDigest(HorizonOrchestrator):
    async def enrich_items(self,items):
        result = await super().enrich_items(items)
        for item in items:
            guard_sources(item)
        return result
