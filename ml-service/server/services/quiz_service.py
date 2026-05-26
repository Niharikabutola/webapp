from openai import OpenAI
import os
import json
import re
import random
import uuid
from pathlib import Path
from dotenv import load_dotenv

_env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(_env_path)
load_dotenv()

# Each blueprint = unique question + 4 meaningfully different answers (not generic fillers)
QUESTION_BLUEPRINTS = [
    {
        "question": "What is the main learning goal when studying {topic}?",
        "correct": "Understand core ideas of {topic} and apply them in practice problems",
        "distractors": [
            "Memorize terms in {topic} without learning how they connect",
            "Skip fundamentals and only read advanced summaries of {topic}",
            "Avoid exercises because {topic} can be learned passively without practice",
        ],
    },
    {
        "question": "Which study habit helps most when learning {topic}?",
        "correct": "Practice small examples daily and review mistakes in {topic}",
        "distractors": [
            "Cram once before a test and never revisit {topic} material",
            "Copy answers without understanding reasoning in {topic}",
            "Study random unrelated topics instead of a planned {topic} path",
        ],
    },
    {
        "question": "A beginner asks where to start with {topic}. What do you recommend?",
        "correct": "Begin with official basics of {topic}, then solve guided exercises",
        "distractors": [
            "Start with expert-level projects before learning {topic} foundations",
            "Ignore structured lessons and guess concepts in {topic}",
            "Delay practice for weeks while only watching unrelated videos",
        ],
    },
    {
        "question": "Which statement about real-world use of {topic} is most accurate?",
        "correct": "{topic} is used to solve practical problems with clear steps and checks",
        "distractors": [
            "{topic} is only theoretical and never used outside classrooms",
            "{topic} replaces all other skills and makes planning unnecessary",
            "{topic} works the same in every field without context or adaptation",
        ],
    },
    {
        "question": "What is a common mistake students make in {topic}?",
        "correct": "Rushing through concepts without testing understanding of {topic}",
        "distractors": [
            "Practicing regularly with feedback on {topic} assignments",
            "Asking questions when a {topic} idea is unclear",
            "Connecting new {topic} lessons to previous knowledge",
        ],
    },
    {
        "question": "How should you check if you understood a lesson in {topic}?",
        "correct": "Explain the idea in your own words and solve a fresh {topic} problem",
        "distractors": [
            "Reread notes once and assume mastery of {topic}",
            "Only check if the font color in slides looks correct",
            "Compare your notes with a friend without doing any {topic} tasks",
        ],
    },
    {
        "question": "Which resource strategy is best for mastering {topic}?",
        "correct": "Combine reading, examples, and timed practice sets for {topic}",
        "distractors": [
            "Use a single short video and ignore practice in {topic}",
            "Collect bookmarks but never complete exercises in {topic}",
            "Switch topics every hour without finishing {topic} basics",
        ],
    },
    {
        "question": "During a difficult unit in {topic}, what should you do first?",
        "correct": "Identify the specific sub-skill in {topic} that failed and drill it",
        "distractors": [
            "Abandon {topic} entirely and switch to unrelated subjects",
            "Repeat the same wrong method faster without analysis",
            "Wait until exam week to think about weak areas in {topic}",
        ],
    },
    {
        "question": "Which answer shows strong problem-solving in {topic}?",
        "correct": "Break the problem into steps, solve, and verify results for {topic}",
        "distractors": [
            "Pick the first option that looks familiar in {topic} questions",
            "Skip verification because confidence is enough in {topic}",
            "Use random formulas without checking assumptions in {topic}",
        ],
    },
    {
        "question": "Why is spaced practice important for {topic}?",
        "correct": "It strengthens long-term memory and reveals gaps in {topic} knowledge",
        "distractors": [
            "It guarantees perfect scores without effort in {topic}",
            "It replaces the need to understand ideas in {topic}",
            "It only helps language subjects, not {topic}",
        ],
    },
    {
        "question": "Which mindset leads to better results in {topic}?",
        "correct": "Treat errors as feedback and revise methods while learning {topic}",
        "distractors": [
            "Hide mistakes and never review solutions in {topic}",
            "Believe ability in {topic} is fixed and cannot improve",
            "Focus on speed only and ignore accuracy in {topic}",
        ],
    },
    {
        "question": "What does effective revision look like for {topic}?",
        "correct": "Mix old and new {topic} questions under light time pressure",
        "distractors": [
            "Highlight entire pages without answering {topic} questions",
            "Reread introductions only and skip {topic} practice sets",
            "Study once at midnight with no sleep before a {topic} test",
        ],
    },
]


def _extract_json(content):
    if not content:
        return None
    text = content.strip()
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if fenced:
        text = fenced.group(1).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(text[start : end + 1])
        except json.JSONDecodeError:
            return None
    return None


def _tokens(text):
    return set(re.findall(r"[a-z0-9]+", str(text).lower()))


def _similarity(a, b):
    ta, tb = _tokens(a), _tokens(b)
    if not ta or not tb:
        return 1.0
    return len(ta & tb) / min(len(ta), len(tb))


def _is_bad_option(text):
    s = str(text).strip()
    if len(s) < 12:
        return True
    if re.match(r"^option\s*[1-4a-d]$", s, re.I):
        return True
    if s.lower() in {"a", "b", "c", "d"}:
        return True
    return False


def _options_distinct(options):
    if len(options) != 4:
        return False
    lowered = [o.lower().strip() for o in options]
    if len(set(lowered)) < 4:
        return False
    for i in range(4):
        for j in range(i + 1, 4):
            if _similarity(options[i], options[j]) > 0.45:
                return False
    return True


def _validate_question(item):
    question = (item.get("question") or "").strip()
    options = item.get("options") or []
    if len(question) < 15:
        return False
    if not isinstance(options, list) or len(options) != 4:
        return False
    if any(_is_bad_option(o) for o in options):
        return False
    if not _options_distinct(options):
        return False
    idx = item.get("correct_answer", 0)
    try:
        idx = int(idx)
    except (TypeError, ValueError):
        return False
    return 0 <= idx < 4


def _format_blueprint(blueprint, topic, rng):
    question = blueprint["question"].format(topic=topic)
    correct = blueprint["correct"].format(topic=topic)
    distractors = [d.format(topic=topic) for d in blueprint["distractors"]]
    options = [correct, distractors[0], distractors[1], distractors[2]]
    rng.shuffle(options)
    return {
        "question": question,
        "options": options,
        "correct_answer": options.index(correct),
    }


def generate_structured_quiz(topic, num_questions, variation_key=None):
    """Reliable quiz: unique questions, 4 different options each, correct index set."""
    safe_count = max(1, min(int(num_questions or 5), 15))
    rng = random.Random(variation_key or uuid.uuid4().hex)
    topic = (topic or "this subject").strip()

    pool = QUESTION_BLUEPRINTS.copy()
    rng.shuffle(pool)

    quiz = []
    used_questions = set()

    for blueprint in pool:
        if len(quiz) >= safe_count:
            break
        item = _format_blueprint(blueprint, topic, rng)
        q_key = item["question"].lower()
        if q_key in used_questions:
            continue
        if not _validate_question(item):
            continue
        used_questions.add(q_key)
        quiz.append(item)

    # If we need more, cycle with suffix to keep uniqueness
    idx = 0
    while len(quiz) < safe_count and idx < len(pool) * 3:
        blueprint = pool[idx % len(pool)]
        item = _format_blueprint(blueprint, topic, rng)
        item["question"] = item["question"] + f" (Part {len(quiz) + 1})"
        if _validate_question(item):
            quiz.append(item)
        idx += 1

    return {"quiz": quiz[:safe_count], "source": "structured"}


def _parse_llm_item(item, topic):
    question = (item.get("question") or "").strip()
    if not question:
        return None

    raw = item.get("options") or []
    if isinstance(raw, dict):
        raw = list(raw.values())

    options = []
    seen = set()
    for opt in raw:
        text = str(opt).strip()
        if _is_bad_option(text):
            continue
        key = text.lower()
        if key in seen:
            continue
        seen.add(key)
        options.append(text)

    if len(options) < 4:
        return None
    options = options[:4]
    if not _options_distinct(options):
        return None

    correct_raw = item.get("correct_answer", item.get("correctAnswer", 0))
    correct_text = None
    if isinstance(correct_raw, str) and len(correct_raw.strip()) > 1:
        correct_text = correct_raw.strip()
    elif isinstance(correct_raw, int) and raw and 0 <= correct_raw < len(raw):
        correct_text = str(raw[correct_raw]).strip()

    if correct_text:
        try:
            correct_index = options.index(
                next(o for o in options if o.lower() == correct_text.lower())
            )
        except StopIteration:
            return None
    else:
        try:
            correct_index = int(correct_raw)
        except (TypeError, ValueError):
            return None
        if correct_index < 0 or correct_index >= 4:
            return None

    result = {
        "question": question,
        "options": options,
        "correct_answer": correct_index,
    }
    return result if _validate_question(result) else None


def _try_llm_quiz(topic, safe_count, difficulty, seed):
    api_key = (os.getenv("OPENROUTER_API_KEY") or "").strip()
    if not api_key or api_key == "your_openrouter_key_here":
        return None

    prompt = f"""Create {safe_count} multiple-choice questions on "{topic}" ({difficulty}).
Return JSON only:
{{"quiz":[{{"question":"...?","options":["unique A","unique B","unique C","unique D"],"correct_answer":0}}]}}
Rules: 4 options must be different full sentences (15+ chars each). correct_answer is index 0-3."""

    client = OpenAI(
        base_url="https://openrouter.ai/api/v1",
        api_key=api_key,
        timeout=90.0,
    )
    response = client.chat.completions.create(
        model="google/gemma-2-9b-it:free",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.9,
        max_tokens=3000,
    )
    parsed = _extract_json(response.choices[0].message.content)
    if not parsed:
        return None

    raw = parsed.get("quiz") or parsed.get("questions") or []
    cleaned = []
    for item in raw:
        parsed_item = _parse_llm_item(item, topic)
        if parsed_item:
            cleaned.append(parsed_item)
    if len(cleaned) >= safe_count:
        return {"quiz": cleaned[:safe_count], "source": "llm"}
    return None


def generate_quiz(topic, num_questions, difficulty, variation_key=None):
    safe_count = max(1, min(int(num_questions or 5), 15))
    seed = variation_key or uuid.uuid4().hex
    topic = (topic or "General Knowledge").strip()

    # Primary: structured quiz (always high quality)
    structured = generate_structured_quiz(topic, safe_count, seed)

    # Optional: try LLM only if it passes full validation for ALL questions
    try:
        llm_result = _try_llm_quiz(topic, safe_count, difficulty, seed)
        if llm_result and len(llm_result.get("quiz", [])) == safe_count:
            all_valid = all(_validate_question(q) for q in llm_result["quiz"])
            if all_valid:
                return llm_result
    except Exception:
        pass

    return structured
