from flask import Flask
from flask_cors import CORS
from routes.planner import planner_bp
from routes.quiz import quiz_bp

app = Flask(__name__)
CORS(app)

app.register_blueprint(planner_bp)
app.register_blueprint(quiz_bp)

if __name__ == "__main__":
    app.run(debug=True, port=5000)