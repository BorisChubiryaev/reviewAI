from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from langchain_gigachat.chat_models import GigaChat
from langchain_core.messages import HumanMessage, SystemMessage
import json
import re
import os
from dotenv import load_dotenv
import urllib3

# Disable SSL warnings for corporate API
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

app = FastAPI(title="ReviewAI — GigaChat Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Models ────────────────────────────────────────────────────────────

class ReviewItem(BaseModel):
    id: str
    author: str
    rating: int
    text: str
    date: str
    store: str
    title: str | None = None
    version: str | None = None


class AnalyzeRequest(BaseModel):
    reviews: list[ReviewItem]


# ─── GigaChat helpers ──────────────────────────────────────────────────

def get_gigachat_model() -> GigaChat:
    token = os.getenv("GIGA_CHAT_TOKEN", "") or os.getenv("LLM_TOKEN", "")
    auth_url = os.getenv("GIGA_CHAT_AUTH_URL", "") or os.getenv("GIGA_CHAT_URL", "")
    model_name = os.getenv("GIGA_CHAT_MODEL", "GigaChat-2-Max")
    scope = os.getenv("GIGA_CHAT_SCOPE", "GIGACHAT_API_PERS")

    if not token:
        raise ValueError("GIGA_CHAT_TOKEN (или LLM_TOKEN) не задан")
    if not auth_url:
        raise ValueError("GIGA_CHAT_AUTH_URL (или GIGA_CHAT_URL) не задан")

    print(f"[gigachat] auth_url={auth_url}")
    print(f"[gigachat] scope={scope}")
    print(f"[gigachat] model={model_name}")

    return GigaChat(
        credentials=token,
        auth_url=auth_url,
        verify_ssl_certs=False,
        scope=scope,
        model=model_name,
    )


SYSTEM_PROMPT = """Ты — эксперт-аналитик мобильных приложений. Проанализируй отзывы пользователей и выяви основные проблемы.

Для каждой найденной проблемы укажи:
1. "title" — краткое название проблемы (до 10 слов)
2. "description" — подробное описание проблемы (2-3 предложения)
3. "criticality" — уровень критичности: "critical", "high", "medium" или "low"
4. "mention_count" — сколько отзывов упоминают эту проблему (целое число)
5. "example_reviews" — массив из 1-3 примеров отзывов (цитаты из исходных отзывов, каждое не длиннее 150 символов)

Критерии критичности:
- "critical": краш приложения, потеря данных, невозможно пользоваться приложением
- "high": ключевые функции не работают, серьёзные баги, проблемы с авторизацией или оплатой
- "medium": некритичные баги, неудобный интерфейс, медленная работа, проблемы с уведомлениями
- "low": пожелания пользователей, косметические проблемы, предложения по улучшению

Правила:
- Группируй похожие проблемы в одну категорию
- mention_count должен отражать реальное количество упоминаний среди предоставленных отзывов
- Если один отзыв содержит несколько проблем — отнеси его к каждой релевантной категории
- Анализируй только проблемы и жалобы, не включайте похвалу
- Старайся найти ВСЕ значимые проблемы, даже если о них упоминает мало людей

Ответ строго в формате JSON (без markdown-обёрток, без комментариев, только JSON):
{"problems": [{"title": "...", "description": "...", "criticality": "critical|high|medium|low", "mention_count": N, "example_reviews": ["...", "..."]}]}"""


def format_reviews_for_prompt(reviews: list[ReviewItem]) -> str:
    limited = reviews[:150]
    parts = []
    for i, r in enumerate(limited):
        stars = "★" * r.rating + "☆" * (5 - r.rating)
        text = r.text if len(r.text) <= 300 else r.text[:300] + "..."
        title = f" | {r.title}" if r.title else ""
        try:
            date = new_date(r.date)
        except Exception:
            date = r.date
        parts.append(f"[{i + 1}] {stars} | {r.author}{title} | {date}\n{text}")
    return "\n\n".join(parts)


def new_date(date_str: str) -> str:
    from datetime import datetime
    try:
        dt = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
        return dt.strftime("%d.%m.%Y")
    except Exception:
        return date_str


def extract_json(text: str) -> dict:
    """Extract JSON from LLM response, handling code blocks and extra text."""
    # Try code block first
    code_block_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if code_block_match:
        try:
            return json.loads(code_block_match.group(1).strip())
        except json.JSONDecodeError:
            pass

    # Try to find raw JSON object
    json_match = re.search(r"\{[\s\S]*\}", text)
    if json_match:
        try:
            return json.loads(json_match.group(0))
        except json.JSONDecodeError:
            pass

    raise ValueError(f"Не удалось распарсить JSON из ответа ИИ. Ответ: {text[:500]}")


# ─── Endpoints ─────────────────────────────────────────────────────────

@app.post("/analyze")
async def analyze_reviews(request: AnalyzeRequest):
    if not request.reviews:
        return {"success": False, "error": "Нет отзывов для анализа"}

    try:
        model = get_gigachat_model()
    except ValueError as e:
        return {"success": False, "error": str(e)}

    reviews_text = format_reviews_for_prompt(request.reviews)
    review_count = min(len(request.reviews), 150)

    user_prompt = (
        f"Отзывы пользователей приложения (всего {review_count} отзывов):\n\n"
        f"{reviews_text}\n\n"
        f"Проанализируй эти отзывы и найди все проблемы в приложении. "
        f"Верни ответ в формате JSON."
    )

    print(f"[analyze] Отправляю {review_count} отзывов в GigaChat...")

    messages = [
        SystemMessage(content=SYSTEM_PROMPT),
        HumanMessage(content=user_prompt),
    ]

    try:
        response = model.invoke(messages)
        content = response.content
    except Exception as e:
        print(f"[analyze] GigaChat error: {e}")
        return {"success": False, "error": f"Ошибка GigaChat: {str(e)}"}

    print(f"[analyze] Ответ получен ({len(content)} символов)")

    if not content:
        return {"success": False, "error": "Пустой ответ от GigaChat"}

    try:
        parsed = extract_json(content)
    except ValueError as e:
        print(f"[analyze] JSON parse error: {e}")
        return {"success": False, "error": "Не удалось распарсить ответ ИИ"}

    valid_criticalities = {"critical", "high", "medium", "low"}
    problems = []
    for idx, p in enumerate(parsed.get("problems", [])):
        problems.append({
            "id": f"problem-{idx + 1}",
            "title": p.get("title", "Без названия"),
            "description": p.get("description", ""),
            "criticality": (
                p["criticality"]
                if p.get("criticality") in valid_criticalities
                else "medium"
            ),
            "mentionCount": (
                p["mention_count"]
                if isinstance(p.get("mention_count"), int)
                else 1
            ),
            "exampleReviews": (
                p.get("example_reviews", [])[:3]
                if isinstance(p.get("example_reviews"), list)
                else []
            ),
        })

    # Sort by mention count descending
    problems.sort(key=lambda x: x["mentionCount"], reverse=True)

    print(f"[analyze] Найдено {len(problems)} проблем")
    return {"success": True, "problems": problems}


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("AI_SERVER_PORT", "8000"))
    print(f"[ai_server] Starting on port {port}...")
    uvicorn.run(app, host="0.0.0.0", port=port)
