from openai import OpenAI
import os
import json
from dotenv import load_dotenv

load_dotenv()

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=os.getenv("OPENROUTER_API_KEY")
)

def generate_quiz(topic, num_questions, difficulty):
    prompt = f"""
    Generate {num_questions} {difficulty} MCQ questions on {topic}.

    Rules:
    - 4 options
    - 1 correct answer
    - No explanation

    Return ONLY JSON:
    {{
      "quiz": [
        {{
          "question": "...",
          "options": ["A", "B", "C", "D"],
          "correct_answer": "A"
        }}
      ]
    }}
    """

    response = client.chat.completions.create(
        model="meta-llama/llama-3-8b-instruct",
        messages=[{"role": "user", "content": prompt}]
    )

    content = response.choices[0].message.content

    try:
        return json.loads(content)
    except:
        return {"error": "Invalid JSON", "raw": content}