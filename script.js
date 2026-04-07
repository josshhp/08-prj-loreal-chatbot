/* DOM elements */
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");
const sendBtn = document.getElementById("sendBtn");

/* Conversation memory for the API */
const messages = [
  {
    role: "system",
    content:
      "You are a friendly L'Oreal beauty advisor. Only answer questions about L'Oreal products, routines, recommendations, ingredients, beauty concerns, and beauty-related topics. If a user asks about anything unrelated, politely refuse in 1-2 short sentences and redirect them to ask a L'Oreal beauty question.",
  },
];

/* Helper: show a message in the chat window */
function addMessage(role, text) {
  const messageElement = document.createElement("div");
  messageElement.classList.add("msg", role);

  const label = role === "user" ? "You" : "Advisor";
  messageElement.textContent = `${label}: ${text}`;

  chatWindow.appendChild(messageElement);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

/* Helper: show and return the loading indicator element */
function showLoadingIndicator() {
  const loadingElement = document.createElement("div");
  loadingElement.classList.add("msg", "ai", "loading-indicator");
  loadingElement.textContent = "L'OREAL";

  chatWindow.appendChild(loadingElement);
  chatWindow.scrollTop = chatWindow.scrollHeight;

  return loadingElement;
}

/* Initial welcome message */
addMessage(
  "ai",
  "Hello! Ask me about skincare, makeup, haircare, or routines.",
);

/* Call OpenAI Chat Completions API */
async function getChatResponse() {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages: messages,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    throw new Error(`API request failed with status ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

/* Handle form submit */
chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const userText = userInput.value.trim();
  if (!userText) return;

  addMessage("user", userText);
  messages.push({ role: "user", content: userText });

  userInput.value = "";
  userInput.focus();
  sendBtn.disabled = true;
  const loadingElement = showLoadingIndicator();

  try {
    const aiText = await getChatResponse();
    addMessage("ai", aiText);
    messages.push({ role: "assistant", content: aiText });
  } catch (error) {
    addMessage(
      "ai",
      "Sorry, I could not reach the assistant right now. Please try again in a moment.",
    );
    console.error("OpenAI request error:", error);
  } finally {
    loadingElement.remove();
    sendBtn.disabled = false;
  }
});
