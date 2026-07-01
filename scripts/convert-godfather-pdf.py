#!/usr/bin/env python3
"""Convert The Godfather PDF screenplay into Story Creator JSON format."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

try:
    from pypdf import PdfReader
except ImportError:
    print("Install pypdf: pip3 install pypdf", file=sys.stderr)
    sys.exit(1)

SLUGLINE_RE = re.compile(r"^(INT\.|EXT\.|INT/EXT\.|EXT/INT\.|I/E\.)\s+", re.I)
FADE_RE = re.compile(r"^FADE\s+(IN|FROM BLACK)", re.I)
TRANSITION_RE = re.compile(r"^(CUT TO:|FADE OUT\.|DISSOLVE TO:)", re.I)
SCENE_HEADING_RE = re.compile(
    r".+[\u2013\u2014-]\s*(DAY|NIGHT|MORNING|EVENING|AFTERNOON|DUSK|DAWN|CONTINUOUS|LATER)\s*$",
    re.I,
)
PAGE_NUM_RE = re.compile(r"^\d{1,3}$")
SKIP_RE = re.compile(
    r"^(THE GODFATHER|Screenplay|by$|Based on|Francis Ford Coppola|Mario Puzo)",
    re.I,
)
ACTION_VERB_RE = re.compile(
    r"\b(breaks|gestures|taking|sips|walks|turns|gets|enters|exits|looks|stands|sits|whispers|kisses|arrives|leaves|picks|puts|moves|runs|goes|watches|dances|laughs|continues|meets|introduces|crumples|tosses|spits|smashes|rehearsing|collects|removes|tossing|handing|passes|pulls|places|reveals|stomps|crawls|pinches|motion)\b",
    re.I,
)
DIALOGUE_ACTION_SPLIT_RE = re.compile(
    r"^(.+?(?:\.\.\.|[.!?]))\s+([A-Z][a-z].+)$"
)


def normalize_slugline(text: str) -> str:
    return text.replace("\u2013", "-").replace("\u2014", "-").strip()


def is_subheader_line(line: str, after_transition: bool) -> bool:
    text = line.strip()
    if SCENE_HEADING_RE.match(text) and not SLUGLINE_RE.match(text):
        return True
    if after_transition and text.isupper():
        return True
    if text.isupper() and (
        " AT THE " in text
        or " AT A " in text
        or text.startswith("ANGLE:")
        or text.startswith("THE ")
        and any(w in text for w in ("GATHERS", "PORTRAIT", "HEAD TABLE", "RECEPTION", "OUTSIDE"))
    ):
        return True
    if text in {"OUTSIDE", "INSIDE"}:
        return after_transition
    return False


def is_character_line(line: str) -> bool:
    text = line.strip()
    if len(text) < 2 or len(text) > 40:
        return False
    if SLUGLINE_RE.match(text) or FADE_RE.match(text) or TRANSITION_RE.match(text):
        return False
    if SCENE_HEADING_RE.match(text):
        return False
    if is_subheader_line(text, False):
        return False
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return False
    upper = sum(c.isupper() for c in letters)
    if upper / len(letters) < 0.85:
        return False
    if not re.match(r"^[A-Z0-9]", text):
        return False
    if text.endswith(".") and not text.endswith("..."):
        return False
    words = text.split()
    if len(words) > 5 and "(" not in text:
        return False
    return True


def is_narrative_action(line: str) -> bool:
    text = line.strip()
    if not text or is_character_line(text):
        return False
    if SLUGLINE_RE.match(text) or TRANSITION_RE.match(text) or FADE_RE.match(text):
        return False
    if re.match(r"^The [A-Z]", text) and ACTION_VERB_RE.search(text):
        return True
    if re.match(r"^[A-Z][a-z]+,", text) and ACTION_VERB_RE.search(text):
        return True
    if re.match(r"^[A-Z][A-Z ]+ (arrives|continues|enters|take|takes)\b", text):
        return True
    if re.match(r"^[A-Z][a-z]+ (breaks|gestures|gets up|turns|walks|enters|exits|leaves|looks|stands|sits)\b", text):
        return True
    if re.match(r"^We (first |hear )", text, re.I):
        return True
    if re.match(r"^Reception continues", text, re.I):
        return True
    return False


def split_inline_dialogue_action(line: str) -> tuple[str, str | None]:
    match = re.match(r"^(.+?\.\.\.)\s+([A-Z][a-z].+)$", line.strip())
    if not match:
        return line, None
    dialogue, action = match.group(1).strip(), match.group(2).strip()
    if is_narrative_action(action):
        return dialogue, action
    return line, None


def new_id(counter: int) -> str:
    return f"sl-gf-{counter}"


def parse_lines(raw_lines: list[str]) -> list[dict]:
    lines: list[dict] = []
    counter = 0
    action_buf: list[str] = []
    dialogue_buf: list[str] = []
    mode = "action"
    after_transition = False
    i = 0

    def push(element: str, text: str) -> None:
        nonlocal counter, after_transition
        text = re.sub(r"\s+", " ", text).strip()
        if not text:
            return
        counter += 1
        lines.append({"id": new_id(counter), "element": element, "text": text})
        if element != "transition":
            after_transition = False

    def flush_action() -> None:
        nonlocal action_buf
        if action_buf:
            push("action", " ".join(action_buf))
            action_buf = []

    def flush_dialogue() -> None:
        nonlocal dialogue_buf
        if dialogue_buf:
            push("dialogue", " ".join(dialogue_buf))
            dialogue_buf = []

    def flush_all() -> None:
        flush_dialogue()
        flush_action()

    while i < len(raw_lines):
        line = raw_lines[i].strip()
        i += 1
        if not line or PAGE_NUM_RE.match(line) or SKIP_RE.match(line):
            continue

        if FADE_RE.match(line):
            flush_all()
            push("fade_in", "FADE IN:")
            mode = "action"
            continue

        if SLUGLINE_RE.match(line) or is_subheader_line(line, after_transition):
            flush_all()
            element = "scene_heading" if SLUGLINE_RE.match(line) or SCENE_HEADING_RE.match(line) else "subheader"
            push(element, normalize_slugline(line) if element == "scene_heading" else line)
            mode = "action"
            continue

        if TRANSITION_RE.match(line):
            flush_all()
            push("transition", line)
            mode = "action"
            after_transition = True
            continue

        if is_character_line(line):
            flush_all()
            push("character", line)
            mode = "after_character"
            continue

        if mode == "after_character":
            if line.startswith("("):
                paren = line
                while not paren.rstrip().endswith(")") and i < len(raw_lines):
                    paren += " " + raw_lines[i].strip()
                    i += 1
                push("parenthetical", paren)
                mode = "dialogue"
                continue
            mode = "dialogue"
            dialogue_part, action_part = split_inline_dialogue_action(line)
            dialogue_buf = [dialogue_part]
            if action_part:
                flush_dialogue()
                action_buf = [action_part]
                mode = "action"
            continue

        if mode == "dialogue":
            if (
                is_character_line(line)
                or SLUGLINE_RE.match(line)
                or is_subheader_line(line, after_transition)
                or TRANSITION_RE.match(line)
                or FADE_RE.match(line)
            ):
                flush_dialogue()
                mode = "action"
                i -= 1
                continue
            if is_narrative_action(line):
                flush_dialogue()
                action_buf = [line]
                mode = "action"
                continue
            dialogue_part, action_part = split_inline_dialogue_action(line)
            dialogue_buf.append(dialogue_part)
            if action_part:
                flush_dialogue()
                action_buf = [action_part]
                mode = "action"
            continue

        action_buf.append(line)

    flush_all()
    return lines


def extract_screenplay_text(pdf_path: Path) -> str:
    reader = PdfReader(str(pdf_path))
    text = "\n".join((page.extract_text() or "") for page in reader.pages)
    start = text.find("FADE FROM BLACK")
    if start < 0:
        start = text.find("FADE IN")
    if start < 0:
        raise ValueError("Could not find screenplay start in PDF")
    return text[start:]


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    pdf = Path("/Users/duydang/Downloads/the-godfather-1972.pdf")
    if len(sys.argv) > 1:
        pdf = Path(sys.argv[1])
    out = root / "src/shared/screenplay/samples/godfather-screenplay.json"

    raw = extract_screenplay_text(pdf)
    parsed = parse_lines(raw.splitlines())
    doc = {"v": 1, "lines": parsed}
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    scenes = sum(1 for line in parsed if line["element"] == "scene_heading")
    print(f"Wrote {len(parsed)} lines, {scenes} scenes -> {out}")


if __name__ == "__main__":
    main()
