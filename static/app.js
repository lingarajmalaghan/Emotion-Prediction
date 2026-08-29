const textInput = document.getElementById("textInput");
const charCount = document.getElementById("charCount");
const clearBtn = document.getElementById("clearBtn");
const analyzeBtn = document.getElementById("analyzeBtn");

const emptyState = document.getElementById("emptyState");
const predictionContent = document.getElementById("predictionContent");

const emotionEmoji = document.getElementById("emotionEmoji");
const predictedEmotion = document.getElementById("predictedEmotion");
const confidenceValue = document.getElementById("confidenceValue");
const confidenceRing = document.getElementById("confidenceRing");
const analyzedText = document.getElementById("analyzedText");
const probabilityBars = document.getElementById("probabilityBars");

const copyBtn = document.getElementById("copyBtn");
const toast = document.getElementById("toast");

const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");


/* ==========================================
   EMOTION EMOJIS
========================================== */

const fallbackEmojis = {
    sadness: "😭",
    joy: "😁",
    love: "❤️",
    anger: "😠",
    fear: "😨",
    surprise: "😮"
};


/* ==========================================
   CHARACTER COUNTER
========================================== */

textInput.addEventListener("input", () => {

    const length = textInput.value.length;

    charCount.textContent = `${length} / 2000`;

});


/* ==========================================
   CLEAR BUTTON
========================================== */

clearBtn.addEventListener("click", () => {

    textInput.value = "";

    charCount.textContent = "0 / 2000";

    textInput.focus();

});


/* ==========================================
   EXAMPLE SENTENCES
========================================== */

document.querySelectorAll(".example-chip").forEach(chip => {

    chip.addEventListener("click", () => {

        textInput.value = chip.textContent;

        textInput.dispatchEvent(new Event("input"));

        textInput.focus();

    });

});


/* ==========================================
   CTRL + ENTER / CMD + ENTER
========================================== */

textInput.addEventListener("keydown", (event) => {

    if (
        (event.ctrlKey || event.metaKey) &&
        event.key === "Enter"
    ) {

        event.preventDefault();

        analyzeEmotion();

    }

});


/* ==========================================
   ANALYZE BUTTON
========================================== */

analyzeBtn.addEventListener("click", analyzeEmotion);


/* ==========================================
   ANALYZE EMOTION
========================================== */

async function analyzeEmotion() {

    const text = textInput.value.trim();


    // Check empty input
    if (!text) {

        showToast("Please enter some text first.");

        textInput.focus();

        return;

    }


    // Show loading state
    setLoading(true);


    try {

        /*
        Send request to FastAPI

        POST /predict

        Body:

        {
            "text": "your sentence"
        }
        */

        const response = await fetch("/predict", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                text: text
            })

        });


        /*
        Convert response to JSON
        */

        const data = await response.json();


        /*
        If FastAPI returns an error
        */

        if (!response.ok) {

            throw new Error(
                data.detail || "Prediction failed."
            );

        }


        /*
        Display prediction
        */

        showPrediction(data);


    } catch (error) {

        console.error("Prediction error:", error);

        showToast(
            error.message ||
            "Unable to connect to the prediction API."
        );


    } finally {

        // Remove loading state
        setLoading(false);

    }

}


/* ==========================================
   DISPLAY PREDICTION
========================================== */

function showPrediction(data) {

    /*
    Hide empty state
    */

    emptyState.classList.add("hidden");


    /*
    Show prediction section
    */

    predictionContent.classList.remove("hidden");


    /*
    Get prediction information
    */

    const emotion =
        data.predicted_emotion || "unknown";


    const emoji =
        data.emoji ||
        fallbackEmojis[emotion] ||
        "✦";


    const confidence =
        Number(data.confidence || 0);


    /*
    Display emoji
    */

    emotionEmoji.textContent = emoji;


    /*
    Display emotion
    */

    predictedEmotion.textContent = emotion;


    /*
    Display confidence
    */

    confidenceValue.textContent =
        `${(confidence * 100).toFixed(1)}%`;


    /*
    Display original text
    */

    analyzedText.textContent =
        data.text || textInput.value;


    /*
    Calculate circle progress

    100% = 360 degrees

    Example:

    80% = 288 degrees
    */

    const degrees =
        Math.max(
            0,
            Math.min(100, confidence * 100)
        ) * 3.6;


    confidenceRing.style.setProperty(
        "--progress",
        `${degrees}deg`
    );


    /*
    Display all emotion probabilities
    */

    renderProbabilities(
        data.all_probabilities || {}
    );

}


/* ==========================================
   RENDER PROBABILITY BARS
========================================== */

function renderProbabilities(probabilities) {

    /*
    Clear old probability bars
    */

    probabilityBars.innerHTML = "";


    /*
    Convert object into array

    Example:

    {
        joy: 0.85,
        sadness: 0.05,
        fear: 0.03
    }

    becomes:

    [
        ["joy", 0.85],
        ["sadness", 0.05],
        ["fear", 0.03]
    ]
    */

    const entries =
        Object.entries(probabilities);


    /*
    Sort highest probability first
    */

    entries.sort(
        (a, b) => b[1] - a[1]
    );


    /*
    Create a row for every emotion
    */

    entries.forEach(
        ([label, value], index) => {

            const percentage =
                Math.max(
                    0,
                    Math.min(
                        100,
                        Number(value) * 100
                    )
                );


            /*
            Create probability row
            */

            const row =
                document.createElement("div");


            row.className = "prob-row";


            /*
            Add HTML
            */

            row.innerHTML = `

                <div class="prob-meta">

                    <span>
                        ${escapeHtml(label)}
                    </span>

                    <span>
                        ${percentage.toFixed(1)}%
                    </span>

                </div>


                <div class="prob-track">

                    <div
                        class="prob-fill"
                        data-width="${percentage}">
                    </div>

                </div>

            `;


            /*
            Add row to page
            */

            probabilityBars.appendChild(row);


            /*
            Animate progress bar
            */

            setTimeout(() => {

                const fill =
                    row.querySelector(".prob-fill");


                fill.style.width =
                    `${percentage}%`;

            }, 80 + index * 60);

        }
    );

}


/* ==========================================
   COPY RESULT
========================================== */

copyBtn.addEventListener("click", async () => {

    /*
    Don't copy if there is no prediction
    */

    if (
        predictionContent.classList.contains(
            "hidden"
        )
    ) {

        showToast(
            "Analyze a message first."
        );

        return;

    }


    /*
    Create text to copy
    */

    const result = `

Emotion: ${predictedEmotion.textContent}

Confidence: ${confidenceValue.textContent}

Text: ${analyzedText.textContent}

`;


    try {

        /*
        Copy to clipboard
        */

        await navigator.clipboard.writeText(
            result
        );


        showToast(
            "Result copied to clipboard."
        );


    } catch (error) {

        console.error(error);

        showToast(
            "Could not copy the result."
        );

    }

});


/* ==========================================
   CHECK FASTAPI HEALTH
========================================== */

async function checkHealth() {

    try {

        /*
        Call:

        GET /health
        */

        const response =
            await fetch("/health");


        const data =
            await response.json();


        /*
        Model successfully loaded
        */

        if (
            response.ok &&
            data.model_loaded
        ) {

            statusDot.className =
                "status-dot online";


            statusText.textContent =
                "Model online";

        }


        /*
        Server running but model
        is not loaded
        */

        else {

            statusDot.className =
                "status-dot";


            statusText.textContent =
                "Model loading";

        }


    } catch (error) {

        /*
        API/server unavailable
        */

        statusDot.className =
            "status-dot offline";


        statusText.textContent =
            "API offline";

    }

}


/* ==========================================
   BUTTON LOADING STATE
========================================== */

function setLoading(loading) {

    /*
    Disable button while prediction
    is running
    */

    analyzeBtn.disabled = loading;


    const label =
        analyzeBtn.querySelector(
            ".btn-label"
        );


    const icon =
        analyzeBtn.querySelector(
            ".btn-icon"
        );


    if (loading) {

        label.textContent =
            "Analyzing...";


        icon.textContent =
            "◌";

    }


    else {

        label.textContent =
            "Analyze Emotion";


        icon.textContent =
            "✦";

    }

}


/* ==========================================
   TOAST MESSAGE
========================================== */

function showToast(message) {

    /*
    Set message
    */

    toast.textContent = message;


    /*
    Show toast
    */

    toast.classList.add("show");


    /*
    Remove previous timer
    */

    clearTimeout(
        window.toastTimer
    );


    /*
    Hide after 2.6 seconds
    */

    window.toastTimer =
        setTimeout(() => {

            toast.classList.remove(
                "show"
            );

        }, 2600);

}


/* ==========================================
   HTML ESCAPE FUNCTION
========================================== */

function escapeHtml(value) {

    return String(value)

        .replaceAll(
            "&",
            "&amp;"
        )

        .replaceAll(
            "<",
            "&lt;"
        )

        .replaceAll(
            ">",
            "&gt;"
        )

        .replaceAll(
            '"',
            "&quot;"
        )

        .replaceAll(
            "'",
            "&#039;"
        );

}


/* ==========================================
   INITIAL HEALTH CHECK
========================================== */

checkHealth();


/*
Check server health every 30 seconds
*/

setInterval(
    checkHealth,
    30000
);