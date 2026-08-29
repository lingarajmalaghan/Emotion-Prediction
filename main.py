from fastapi import FastAPI
import re
from pydantic import BaseModel,Field
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing.text import Tokenizer
from tensorflow.keras.preprocessing.sequence import pad_sequences
import pickle
import numpy as np
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi import HTTPException
from fastapi.responses import FileResponse






"""
1. We are going to make some constrints
A. Model Path (BiGRU model)
b. Tokenizer Path
c.Max sequence length (this is for padding)
d.Emotion labels
e. Emojis
"""

## Model Path
model_path = "Artifacts/BiGRU_model.keras"

## TOkenizer path
tokenizer_path = "Artifacts/tokenizer.pkl"

## Max Sequence lenght
max_sequence_length = 50

## Emotions labels
emotion_labels = ['sadness', 'joy', 'love', 'anger', 'fear', 'surprise']

## Emotion emojis
# E. Emotion emojis

EMOTION_EMOJIS = {
    "sadness": "😭",
    "joy": "😁",
    "love": "❤️",
    "anger": "😠",
    "fear": "😨",
    "surprise": "😮"
}

"""
2. Preprocessing the upcoming tasks
cleans raw texts so it matches the format used while training
A.convert text to lowercase
b.remove apostrohies
C.remove special characters and punctuations
d. remove extra spaces
"""
def preprocess_text(text:str) -> str:
    text = text.lower()
    text = re.sub(r"'", "",text)
    text = re.sub(r"[^a-z0-9\s]", " ",text)
    text = re.sub(r"\s+"," ", text).strip()
    return text


"""
3. Request Response schemas
A. text input how do u want
b. prediction respinse how its coming
c.health response(server health checking)
"""

class TextInput(BaseModel):
    text: str = Field(
        ...,
        min_length = 1,
        max_length = 2000,
        description = "The Sentence to analyze the emotion",
        json_schema_extra={"example": "I am feeling happy and excited"}
    )


class PredictionResponse(BaseModel):
    text:str  
    predicted_emotion : str
    confidence: float  ## this tells the prob of final output
    all_probabilities: dict[str, float]

class HealthResponse(BaseModel):
    status: str
    model_loaded: bool


"""
4. model loading and lifespan management
load the model once the server starts up
"""

dl_model = {}

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("loading the model and tokenizer")
    dl_model['BiGRU'] = load_model(model_path)
    
    with open(tokenizer_path, 'rb') as file:
        dl_model['Tokenizer'] = pickle.load(file)

    print("model loaded successfully....")

    yield # Pause, model is loaded and server is running and at this point model is waiting for the request

    dl_model.clear()

app = FastAPI(
    lifespan= lifespan
)

"""
5. Mount the static files to the FastAPI app
A. Enable CORS (cross origin Resource sharing) to allow requests from different origins
"""
app.add_middleware(
    CORSMiddleware,
    allow_origins = ["*"],
    allow_credentials = True,
    allow_methods = ["*"],
    allow_headers = ["*"]
)

app.mount('/static', StaticFiles(directory = 'static'), name = "static")


"""
6. API ENDPOINTS
a. Server UI at homepage('/')
b.helath check endpoint('/health')
c. Predict emotion endpoint('/predict)
"""

# A Server Ui  at homepage
@app.get('/', include_in_schema=False)
def server_ui():
    return FileResponse('static/index.html')

#B server helath check
@app.get('/health', response_model= HealthResponse)
def health_check():
    return HealthResponse(status="Server is running", model_loaded = bool(dl_model))

# c. Predict emotion endpoint('/predict)
@app.post('/predict', response_model = PredictionResponse)
def predict_emotion(text_input:TextInput):

    BiGRU_model = dl_model.get("BiGRU")
    tokenizer_model = dl_model.get("Tokenizer")

    if BiGRU_model is None or tokenizer_model is None:
        raise HTTPException(status_code=503, detail = "Model is not loaded yet. Please Try again later")

    #1. Clean the input text
    cleaned_text = preprocess_text(text_input.text)

    #2. convert the words into numeric using tokenizer
    
    tokenized_text = tokenizer_model.texts_to_sequences([cleaned_text])

    # 3.pad the words in order to get the uniform length
    padded_sequence = pad_sequences(
        tokenized_text, 
        maxlen = max_sequence_length,
        padding = "post",
        truncating = "post"

    )

    # 4. run the predictions using the BiGRU MOdel
    probabilities = BiGRU_model.predict(padded_sequence)[0]

    # 5. return the top emotion and full probability breakdown 
    top_emotion_index = int(np.argmax(probabilities))
    all_probabilities =  {
        label: float(prob) for prob, label in zip(probabilities, emotion_labels)
    }

    return PredictionResponse(
        text = text_input.text,
        predicted_emotion = emotion_labels[top_emotion_index],
        confidence = float(probabilities[top_emotion_index]),
        all_probabilities =  all_probabilities
    )
    
    
                            