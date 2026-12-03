import os
import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional  # 🚨 新增：用于定义可选字段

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


# 🚨 修改点 1：增加可选的 image 字段，接收前端传来的 Base64 图片
class CorrectRequest(BaseModel):
    content: str
    image: Optional[str] = None 


@app.post("/api/correct")
def correct(req: CorrectRequest):
    question = req.content.strip()
    image_base64 = req.image  # 获取图片数据

    # 如果既没有文字也没有图片，直接返回
    if not question and not image_base64:
        return {"correct": False, "score": 0, "feedback": "题目内容为空"}

    url = FASTGPT_BASE_URL
    headers = {
        "Authorization": f"Bearer {FASTGPT_API_KEY}",
        "Content-Type": "application/json",
    }
    
    # 🚨 修改点 2：处理多模态（文字+图片）请求格式
    if image_base64:
        # 如果前端传了 data:image/jpeg;base64,xxx 这种格式，我们需要截取逗号后面的部分
        if "," in image_base64:
            image_base64 = image_base64.split(",")[1]
            
        user_content = [
            {
                "type": "text",
                "text": question if question else "请根据图片内容解答这道物理题。"
            },
            {
                "type": "image_url",
                "image_url": {
                    "url": f"data:image/jpeg;base64,{image_base64}"
                }
            }
        ]
    else:
        # 如果只有文字，保持原样，发送纯字符串
        user_content = question

    payload = {
        "appId": FASTGPT_APP_ID,
        # 生成 chatId 时，用文字和图片数据的哈希，防止不同题目使用同一个会话上下文
        "chatId": "correct-" + str(abs(hash(str(user_content)))),
        "stream": False,
        "detail": False,
        "max_tokens": 4000,
        "messages": [
            {"role": "user", "content": user_content}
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