import os
import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== 这里改成你自己的配置 =====
FASTGPT_API_KEY = os.getenv("FASTGPT_API_KEY", "fastgpt-hwKROsFJLIh6WaHLAZGnaUAOuBT2xuB36pyTxHnHPNvhMaZ7mxz8")
FASTGPT_APP_ID = os.getenv("FASTGPT_APP_ID", "6af1981b62222ce8668d90af")
FASTGPT_BASE_URL = "https://cloud.fastgpt.cn/api/v1/chat/completions"


class CorrectRequest(BaseModel):
    content: str


@app.post("/api/correct")
def correct(req: CorrectRequest):
    question = req.content.strip()
    if not question:
        return {"correct": False, "score": 0, "feedback": "题目内容为空"}

    url = FASTGPT_BASE_URL
    headers = {
        "Authorization": f"Bearer {FASTGPT_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "appId": FASTGPT_APP_ID,
        "chatId": "correct-" + str(abs(hash(question))),
        "stream": False,
        "detail": False,
        "max_tokens": 4000,
        "messages": [
            {"role": "user", "content": question}
        ],
    }
    try:
        resp = requests.post(url, headers=headers, json=payload, timeout=60)
        resp.raise_for_status()
        data = resp.json()
    except requests.exceptions.Timeout:
        return {"correct": False, "score": 0, "feedback": "调用超时，请稍后重试"}
    except requests.exceptions.RequestException as e:
        return {"correct": False, "score": 0, "feedback": f"调用失败：{str(e)}"}

    try:
        # 🚨 核心修复点：FastGPT 返回的 choices 是一个列表，必须取第 0 个元素！
        answer = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as e:
        return {
            "correct": False,
            "score": 0,
            "feedback": f"解析失败：{e}｜原始返回：{str(data)[:300]}",
            "matched": False,
            "source": [],
        }

    # 🚨 优化点：根据大模型的回答动态给分（包含 ❌ 判为错，否则为对）
    score = 0 if "❌" in answer else 100
    is_correct = True if score == 100 else False

    return {
        "correct": is_correct,
        "score": score,
        "feedback": answer,
        "matched": False,
        "source": [],
    }