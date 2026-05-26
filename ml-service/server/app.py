from flask import Flask, jsonify
from flask_cors import CORS

print("Loading EduNexus ML service...", flush=True)

from routes.planner import planner_bp
from routes.quiz import quiz_bp

app = Flask(__name__)
CORS(app)

app.register_blueprint(planner_bp)
app.register_blueprint(quiz_bp)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "edunexus-ml"})


if __name__ == "__main__":
    print("ML service ready at http://127.0.0.1:5001", flush=True)
    print("Endpoints: GET /health  POST /plan  POST /quiz", flush=True)
    app.run(host="127.0.0.1", port=5001, debug=False, use_reloader=False)
