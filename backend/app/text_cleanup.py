import re

_FENCE_OPEN_RE = re.compile(r"(?m)^[ \t]*```[a-zA-Z0-9_+-]*[ \t]*$")
_FENCE_CLOSE_RE = re.compile(r"(?m)^[ \t]*```[ \t]*$")
_HEADING_RE = re.compile(r"(?m)^[ \t]*#{1,6}[ \t]+")
_BULLET_ASTERISK_RE = re.compile(r"(?m)^([ \t]*)\*[ \t]+")
_IMAGE_RE = re.compile(r"!\[([^\]]*)\]\([^)]+\)")
_LINK_RE = re.compile(r"\[([^\]]+)\]\([^)]+\)")
_ASTERISK_EMPHASIS_RE = re.compile(r"\*{1,3}(.+?)\*{1,3}", re.DOTALL)
_UNDERSCORE_EMPHASIS_RE = re.compile(r"(?<!\w)_{1,3}(.+?)_{1,3}(?!\w)", re.DOTALL)
_EDGE_ASTERISK_RE = re.compile(r"(?<!\S)\*(?=\S)|(?<=\S)\*(?!\S)")
_EXTRA_NEWLINES_RE = re.compile(r"\n{3,}")


def clean_markdown_text(text: str) -> str:
    """Strip Markdown formatting markers while preserving words, punctuation, and paragraph breaks."""
    if not text:
        return ""

    cleaned = text.replace("\r\n", "\n").replace("\r", "\n")

    # Remove fenced code block markers while keeping code content
    cleaned = _FENCE_OPEN_RE.sub("", cleaned)
    cleaned = _FENCE_CLOSE_RE.sub("", cleaned)

    # Remove inline backticks
    cleaned = cleaned.replace("`", "")

    # Remove Markdown images and links while keeping readable label text
    cleaned = _IMAGE_RE.sub(r"\1", cleaned)
    cleaned = _LINK_RE.sub(r"\1", cleaned)

    # Remove line-start Markdown heading markers and bullet asterisks
    cleaned = _HEADING_RE.sub("", cleaned)
    cleaned = _BULLET_ASTERISK_RE.sub(r"\1", cleaned)

    # Remove bold/italic markers (iteratively handles nested *** or ** inside *)
    for _ in range(2):
        cleaned = _ASTERISK_EMPHASIS_RE.sub(r"\1", cleaned)
        cleaned = _UNDERSCORE_EMPHASIS_RE.sub(r"\1", cleaned)

    # Remove any leftover bold ** or word-attached single * (keeps spaced math like "2 * 3")
    cleaned = cleaned.replace("**", "")
    cleaned = _EDGE_ASTERISK_RE.sub("", cleaned)

    # Preserve paragraph breaks while trimming trailing whitespace per line
    cleaned = "\n".join(line.rstrip() for line in cleaned.split("\n"))
    cleaned = _EXTRA_NEWLINES_RE.sub("\n\n", cleaned)

    return cleaned.strip()
