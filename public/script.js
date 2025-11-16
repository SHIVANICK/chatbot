// const messagesDiv = document.getElementById("messages");
// const startButton = document.getElementById("start");
// const stopButton = document.getElementById("stop");
// const stopSpeakingButton = document.getElementById("stopButton"); // Updated ID
// const voiceSelect = document.getElementById("voiceSelect");

// const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
// recognition.lang = "en-US";
// recognition.interimResults = false;
// recognition.continuous = false;

// const synth = window.speechSynthesis;
// let selectedVoice = null;
// let isListening = false;
// let currentUtterance = null; // Track the current speech utterance

// // Populate voice options
// const populateVoiceList = () => {
//   const voices = synth.getVoices();
//   voiceSelect.innerHTML = "";
//   voices.forEach((voice, index) => {
//     const option = document.createElement("option");
//     option.textContent = `${voice.name} (${voice.lang})`;
//     option.value = index;
//     if (voice.default) option.selected = true;
//     voiceSelect.appendChild(option);
//   });
//   selectedVoice = voices[voiceSelect.value] || voices[0];
// };

// // Call populateVoiceList when voices are loaded
// if (synth.onvoiceschanged !== undefined) {
//   synth.onvoiceschanged = populateVoiceList;
// }

// // Display messages
// const displayMessage = (text, sender) => {
//   const messageDiv = document.createElement("div");
//   messageDiv.textContent = text.replace(/\*/g, ''); // Remove asterisks
//   messageDiv.className = sender;
//   messagesDiv.appendChild(messageDiv);
//   messagesDiv.scrollTop = messagesDiv.scrollHeight;
// };

// // Speak using the selected voice
// const speak = (text) => {
//   if (synth.speaking) {
//     synth.cancel(); // Stop any ongoing speech
//   }
//   currentUtterance = new SpeechSynthesisUtterance(text);
//   currentUtterance.voice = synth.getVoices()[voiceSelect.value];
//   currentUtterance.rate = 0.9; // Slower rate for a soothing voice
//   currentUtterance.pitch = 0.8; // Lower pitch for a calmer tone
//   currentUtterance.volume = 1; // Ensure clear sound
//   currentUtterance.onend = () => {
//     currentUtterance = null;
//     if (isListening) recognition.start(); // Restart recognition if still listening
//   };
//   synth.speak(currentUtterance);
// };

// // Stop speaking
// const stopSpeaking = () => {
//   if (synth.speaking || currentUtterance) {
//     synth.cancel(); // Cancel the current speech
//     currentUtterance = null;
//     displayMessage("Stopped speaking.", "bot");
//   }
// };

// // Send message to backend
// const sendMessageToBackend = async (message) => {
//   try {
//     const response = await fetch("http://localhost:3000/chat", {
//       method: "POST",
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify({ message }),
//     });
//     const data = await response.json();
//     const botMessage = data.fulfillmentText || "I didn't understand that.";
//     displayMessage(botMessage, "bot");
//     speak(botMessage); // Speak the bot's response
//   } catch (error) {
//     console.error("Error communicating with backend:", error);
//     displayMessage("Error communicating with chatbot.", "bot");
//     if (isListening) recognition.start();
//   }
// };

// // Speech recognition event handlers
// recognition.onresult = (event) => {
//   const userMessage = event.results[0][0].transcript;
//   displayMessage(userMessage, "user");
//   sendMessageToBackend(userMessage);
// };

// recognition.onerror = (event) => {
//   console.error("Speech recognition error:", event.error);
//   if (isListening) recognition.start();
// };

// // Start/Stop button event listeners
// startButton.addEventListener("click", () => {
//   isListening = true;
//   startButton.style.display = "none";
//   stopButton.style.display = "inline-block";
//   recognition.start();
//   displayMessage("Listening...", "bot");
// });

// stopButton.addEventListener("click", () => {
//   isListening = false;
//   startButton.style.display = "inline-block";
//   stopButton.style.display = "none";
//   recognition.stop();
//   displayMessage("Stopped listening.", "bot");
// });

// // Stop speaking button event listener
// stopSpeakingButton.addEventListener("click", stopSpeaking);



// 3/17/2025

// 


//3/17/2025 2nd





// const synth = window.speechSynthesis;
// let voices = [];
// let selectedVoice = null;
// let isSpeaking = false;

// const voiceSelect = document.getElementById("voiceSelect");
// const messagesDiv = document.getElementById("messages");
// const startButton = document.getElementById("start");
// const stopButton = document.getElementById("stop");
// const stopSpeakingButton = document.getElementById("stopButton");

// // ✅ Load voices properly
// function populateVoices() {
//     voices = synth.getVoices();
//     if (voices.length === 0) return; // Prevents empty voices issue

//     voiceSelect.innerHTML = "";
//     voices.forEach((voice, index) => {
//         const option = document.createElement("option");
//         option.value = index;
//         option.textContent = `${voice.name} (${voice.lang})`;
//         voiceSelect.appendChild(option);
//     });

//     selectedVoice = voices[0]; // Default to first voice
// }

// // ✅ Ensure voices are loaded properly
// synth.onvoiceschanged = populateVoices;
// populateVoices();

// const userId = "user123"; // Replace with dynamic user ID logic if needed

// // ✅ Retrieve chat history from backend
// function loadChatHistory() {
//     fetch(`/chat-history/${userId}`)
//         .then(response => response.json())
//         .then(chatHistory => {
//             messagesDiv.innerHTML = "";
//             chatHistory.forEach(({ role, content }) => displayMessage(role, content, false));
//         })
//         .catch(error => console.error("Error loading chat history:", error));
// }
// // loadChatHistory();

// // ✅ Display user and bot messages
// function displayMessage(role, text, saveToHistory = true) {
//     let messageDiv = document.createElement("div");
//     messageDiv.classList.add(role);
//     messageDiv.textContent = text;
//     messagesDiv.appendChild(messageDiv);
//     messagesDiv.scrollTop = messagesDiv.scrollHeight;
// }

// // ✅ Process user speech input
// function processSpeech(text) {
//     displayMessage("user", text);

//     fetch("/chat", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ message: text, userId }),
//     })
//     .then(response => response.json())
//     .then(data => {
//         let botResponse = data.response || "I'm not sure how to respond.";
//         displayMessage("assistant", botResponse);
//         speakResponse(botResponse);
//     })
//     .catch(error => console.error("Error:", error));
// }

// // ✅ Speak response (filters out special characters)
// function speakResponse(message) {
//     if (synth.speaking) synth.cancel();

//     let filteredMessage = message.replace(/[#*]/g, ""); // Remove unwanted symbols
//     let utterance = new SpeechSynthesisUtterance(filteredMessage);

//     selectedVoice = voices[voiceSelect.value] || voices[0];
//     utterance.voice = selectedVoice;

//     synth.speak(utterance);
//     isSpeaking = true;

//     utterance.onend = () => { isSpeaking = false; };
// }

// // ✅ Speech recognition setup
// const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
// recognition.lang = "en-US";
// recognition.continuous = false;
// recognition.interimResults = false;

// recognition.onresult = (event) => {
//     let text = event.results[0][0].transcript;
//     processSpeech(text);
// };

// // ✅ Start and stop buttons
// startButton.addEventListener("click", () => {
//     recognition.start();
//     startButton.style.display = "none";
//     stopButton.style.display = "inline-block";
// });

// stopButton.addEventListener("click", () => {
//     recognition.stop();
//     startButton.style.display = "inline-block";
//     stopButton.style.display = "none";
// });

// // ✅ Stop bot from speaking
// stopSpeakingButton.addEventListener("click", () => {
//     if (synth.speaking) {
//         synth.cancel();
//         isSpeaking = false;
//     }
// });

// // ✅ Ensure chat history persists on refresh
// // window.addEventListener("load", loadChatHistory);

// // function displayMessage(role, text, saveToHistory = true) {
// //     let messageDiv = document.createElement("div");
// //     messageDiv.classList.add(role);
// //     messageDiv.textContent = text;
// //     messagesDiv.appendChild(messageDiv);
// //     messagesDiv.scrollTop = messagesDiv.scrollHeight;

// //     if (saveToHistory) {
// //         chatHistory.push({ role, text });
// //         localStorage.setItem("chatHistory", JSON.stringify(chatHistory));
// //     }
// // }

// window.addEventListener("load", () => {
//     localStorage.removeItem("chatHistory"); // ✅ Clear local storage on page load
// });








// 3/22/25



const synth = window.speechSynthesis;
let voices = [];
let selectedVoice = null;
let isSpeaking = false;
let isListening = false;

const voiceSelect = document.getElementById("voiceSelect");
const messagesDiv = document.getElementById("messages");
const startButton = document.getElementById("start");
const stopButton = document.getElementById("stop");
const stopSpeakingButton = document.getElementById("stopButton");

// ✅ Load Voices
function populateVoices() {
    voices = synth.getVoices();
    if (voices.length === 0) return;

    voiceSelect.innerHTML = "";
    voices.forEach((voice, index) => {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = `${voice.name} (${voice.lang})`;
        voiceSelect.appendChild(option);
    });

    selectedVoice = voices[0];
}

synth.onvoiceschanged = populateVoices;
populateVoices();

const userId = "user123"; // Replace with dynamic user ID logic if needed

// ✅ Display Messages
function displayMessage(role, text) {
    let messageDiv = document.createElement("div");
    messageDiv.classList.add(role);
    messageDiv.textContent = text;
    messagesDiv.appendChild(messageDiv);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// ✅ Process User Speech
function processSpeech(text) {
    displayMessage("user", text);

    fetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, userId }),
    })
    .then(response => response.json())
    .then(data => {
        let botResponse = data.response || "I'm not sure how to respond.";
        displayMessage("assistant", botResponse);
        speakResponse(botResponse);
    })
    .catch(error => console.error("Error:", error));
}

// ✅ Speak Bot Response (Pauses Recognition While Speaking)
function speakResponse(message) {
    if (synth.speaking) synth.cancel();

    recognition.stop(); // 🔴 Pause recognition to prevent self-listening

    let utterance = new SpeechSynthesisUtterance(message);
    selectedVoice = voices[voiceSelect.value] || voices[0];
    utterance.voice = selectedVoice;

    synth.speak(utterance);
    isSpeaking = true;

    utterance.onend = () => {
        isSpeaking = false;
        if (isListening) recognition.start(); // ✅ Resume listening after speaking
    };
}

// ✅ Speech Recognition Setup
const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
recognition.lang = "en-US";
recognition.continuous = true;
recognition.interimResults = false;

recognition.onresult = (event) => {
    if (!isSpeaking) { 
        let text = event.results[event.results.length - 1][0].transcript;
        processSpeech(text);
    }
};

// ✅ Ensure Recognition Restarts if Not Stopped Manually
recognition.onend = () => {
    if (isListening && !isSpeaking) {
        recognition.start();
    }
};

// ✅ Start and Stop Controls
startButton.addEventListener("click", () => {
    isListening = true;
    recognition.start();
    startButton.style.display = "none";
    stopButton.style.display = "inline-block";
});

stopButton.addEventListener("click", () => {
    isListening = false;
    recognition.stop();
    startButton.style.display = "inline-block";
    stopButton.style.display = "none";
});

stopSpeakingButton.addEventListener("click", () => {
    if (synth.speaking) {
        synth.cancel();
        isSpeaking = false;
    }
});
