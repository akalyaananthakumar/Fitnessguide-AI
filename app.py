from flask import Flask, render_template, request, jsonify
from google import genai
from google.genai import types
from dotenv import load_dotenv

import firebase_admin
from firebase_admin import credentials, firestore

import os
import uuid
from datetime import datetime, timezone

from chatbot_config import APP_NAME, SYSTEM_PROMPT


# =========================================================
# LOAD ENVIRONMENT VARIABLES
# =========================================================

load_dotenv()


# =========================================================
# FLASK APP
# =========================================================

app = Flask(__name__)


# =========================================================
# GEMINI CONFIGURATION
# =========================================================

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    raise RuntimeError(
        "GEMINI_API_KEY is missing. "
        "Add it to your environment variables."
    )


client = genai.Client(
    api_key=GEMINI_API_KEY
)


MODEL_NAME = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.1-flash-lite"
)


# =========================================================
# FIREBASE / FIRESTORE CONFIGURATION
# =========================================================

firebase_db = None


try:

    # -----------------------------------------------------
    # Use existing Firebase app if already initialized
    # -----------------------------------------------------

    if not firebase_admin._apps:

        firebase_config_path = os.getenv(
            "FIREBASE_CREDENTIALS",
            "firebase_config.json"
        )

        if not os.path.exists(firebase_config_path):

            raise FileNotFoundError(
                f"Firebase credentials file not found: "
                f"{firebase_config_path}"
            )

        cred = credentials.Certificate(
            firebase_config_path
        )

        firebase_admin.initialize_app(cred)


    firebase_db = firestore.client()

    print("Firebase Firestore connected successfully.")


except Exception as error:

    print(
        "Firebase initialization failed:"
    )

    print(
        str(error)
    )


# =========================================================
# HOME PAGE
# =========================================================

@app.route("/")
def home():

    return render_template(
        "index.html",
        app_name=APP_NAME
    )


# =========================================================
# CHAT API
# =========================================================

@app.route("/api/chat", methods=["POST"])
def chat():

    try:

        # -------------------------------------------------
        # READ JSON REQUEST
        # -------------------------------------------------

        data = request.get_json(
            silent=True
        )

        if data is None:

            return jsonify({
                "success": False,
                "error": "Invalid or empty JSON request."
            }), 400


        # -------------------------------------------------
        # GET USER MESSAGE
        # -------------------------------------------------

        user_message = data.get(
            "message",
            ""
        )


        if not isinstance(
            user_message,
            str
        ):

            return jsonify({
                "success": False,
                "error": "Message must be text."
            }), 400


        user_message = user_message.strip()


        if not user_message:

            return jsonify({
                "success": False,
                "error": "Please enter a message."
            }), 400


        # Limit message size
        user_message = user_message[:4000]


        # -------------------------------------------------
        # GET CHAT HISTORY
        # -------------------------------------------------

        history = data.get(
            "history",
            []
        )


        if not isinstance(
            history,
            list
        ):

            history = []


        # Limit history
        history = history[-20:]


        # -------------------------------------------------
        # BUILD GEMINI CONVERSATION
        # -------------------------------------------------

        contents = []


        for item in history:

            if not isinstance(
                item,
                dict
            ):

                continue


            role = item.get(
                "role"
            )

            text = item.get(
                "text"
            )


            if not isinstance(
                text,
                str
            ):

                continue


            text = text.strip()


            if not text:
                continue


            if role == "user":

                contents.append(

                    types.Content(

                        role="user",

                        parts=[
                            types.Part(
                                text=text
                            )
                        ]

                    )

                )


            elif role == "assistant":

                contents.append(

                    types.Content(

                        role="model",

                        parts=[
                            types.Part(
                                text=text
                            )
                        ]

                    )

                )


        # -------------------------------------------------
        # ADD CURRENT USER MESSAGE
        # -------------------------------------------------

        contents.append(

            types.Content(

                role="user",

                parts=[
                    types.Part(
                        text=user_message
                    )
                ]

            )

        )


        # -------------------------------------------------
        # CALL GEMINI
        # -------------------------------------------------

        response = client.models.generate_content(

            model=MODEL_NAME,

            contents=contents,

            config=types.GenerateContentConfig(

                system_instruction=SYSTEM_PROMPT,

                temperature=0.7,

                max_output_tokens=1200

            )

        )


        # -------------------------------------------------
        # GET AI RESPONSE
        # -------------------------------------------------

        ai_response = getattr(
            response,
            "text",
            None
        )


        if not ai_response:

            return jsonify({

                "success": False,

                "error":
                    "Gemini returned an empty response."

            }), 500


        ai_response = ai_response.strip()


        # -------------------------------------------------
        # SAVE CHAT TO FIRESTORE
        # -------------------------------------------------

        conversation_id = data.get(
            "conversation_id"
        )


        if not conversation_id:

            conversation_id = str(
                uuid.uuid4()
            )


        if firebase_db is not None:

            try:

                conversation_ref = (
                    firebase_db
                    .collection("conversations")
                    .document(conversation_id)
                )


                conversation_ref.set(

                    {

                        "app_name": APP_NAME,

                        "updated_at":
                            datetime.now(
                                timezone.utc
                            ),

                    },

                    merge=True

                )


                conversation_ref.collection(
                    "messages"
                ).add(

                    {

                        "user_message":
                            user_message,

                        "ai_response":
                            ai_response,

                        "timestamp":
                            datetime.now(
                                timezone.utc
                            )

                    }

                )


            except Exception as firestore_error:

                print(
                    "Firestore save error:"
                )

                print(
                    str(firestore_error)
                )


        # -------------------------------------------------
        # SEND RESPONSE
        # -------------------------------------------------

        return jsonify({

            "success": True,

            "response": ai_response,

            "conversation_id":
                conversation_id

        })


    # =====================================================
    # ERROR HANDLING
    # =====================================================

    except Exception as error:

        print(
            "\n=============================="
        )

        print(
            "GEMINI / SERVER ERROR:"
        )

        print(
            str(error)
        )

        print(
            "==============================\n"
        )


        return jsonify({

            "success": False,

            "error":
                "Unable to generate a response. "
                "Please try again."

        }), 500


# =========================================================
# HEALTH CHECK
# =========================================================

@app.route("/health")
def health():

    return jsonify({

        "status": "healthy",

        "app": APP_NAME,

        "gemini_model": MODEL_NAME,

        "firestore":
            firebase_db is not None

    })


# =========================================================
# RUN APPLICATION
# =========================================================

if __name__ == "__main__":

    app.run(

        host="0.0.0.0",

        port=int(
            os.environ.get(
                "PORT",
                5000
            )
        ),

        debug=False

    )
    