
from flask import Flask, jsonify

app = Flask(__name__)

@app.route("/")
def home():
    return jsonify({
        "message": "Personal Finance Analytics API is Running!"
    })

if __name__ == "__main__":
    app.run(port=5001, debug=True)
