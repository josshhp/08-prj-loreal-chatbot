/* DOM elements */
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");
const sendBtn = document.getElementById("sendBtn");

/* Conversation state for the API */
const maxContextMessages = 20;
const baseSystemPrompt =
  "You are a friendly L'Oreal beauty advisor. Only answer questions about L'Oreal products, routines, recommendations, ingredients, beauty concerns, and beauty-related topics. If a user asks about anything unrelated, politely refuse in 1-2 short sentences and redirect them to ask a L'Oreal beauty question.";

const conversationState = {
  userName: "",
  messages: [],
};

/* Cloudflare Worker endpoint */
const workerUrl = "https://broken-pond-2029.josh-pugh4.workers.dev/";

/* Keep only the most recent messages so the context stays manageable */
function trimConversationMessages() {
  conversationState.messages =
    conversationState.messages.slice(-maxContextMessages);
}

/* Build the system prompt with the latest known user name */
function buildSystemPrompt() {
  const nameReminder = conversationState.userName
    ? `The user's name is ${conversationState.userName}. Use it naturally when helpful, but do not overuse it.`
    : "";

  return `${baseSystemPrompt} Use the conversation history to remember earlier questions and answers. ${nameReminder}`.trim();
}

/* Build the message array that gets sent to the worker */
function buildRequestMessages() {
  return [
    {
      role: "system",
      content: buildSystemPrompt(),
    },
    ...conversationState.messages,
  ];
}

/* Try to capture the user's name from a message */
function updateKnownUserName(text) {
  const namePatterns = [
    /\bmy name is\s+([^,.!?]+)/i,
    /\bcall me\s+([^,.!?]+)/i,
    /\b(?:i am|i'm)\s+([^,.!?]+)/i,
  ];

  for (const pattern of namePatterns) {
    const match = text.match(pattern);

    if (match && match[1]) {
      const cleanedName = match[1]
        .trim()
        .replace(/\s+(?:and|but|because|please|help|with)\b.*$/i, "")
        .replace(/[.!,?]+$/g, "")
        .trim();

      if (cleanedName) {
        conversationState.userName = cleanedName;
      }

      break;
    }
  }
}

/* Helper: show a message in the chat window */
function addMessage(role, text) {
  const messageElement = document.createElement("div");
  messageElement.classList.add("msg", role);

  const labelElement = document.createElement("div");
  labelElement.classList.add("msg-label");
  labelElement.textContent = role === "user" ? "You" : "Advisor";

  const textElement = document.createElement("div");
  textElement.classList.add("msg-text");
  textElement.textContent = text;

  messageElement.appendChild(labelElement);
  messageElement.appendChild(textElement);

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
  "assistant",
  "Hello! Ask me about skincare, makeup, haircare, or routines.",
);

/* Call the Cloudflare Worker, which forwards the request to OpenAI */
async function getChatResponse() {
  const response = await fetch(workerUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: buildRequestMessages(),
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const errorMessage =
      errorData?.error?.message ||
      `API request failed with status ${response.status}`;
    throw new Error(errorMessage);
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
  updateKnownUserName(userText);
  conversationState.messages.push({ role: "user", content: userText });
  trimConversationMessages();

  userInput.value = "";
  userInput.focus();
  sendBtn.disabled = true;
  const loadingElement = showLoadingIndicator();

  try {
    const aiText = await getChatResponse();
    addMessage("assistant", aiText);
    conversationState.messages.push({ role: "assistant", content: aiText });
    trimConversationMessages();
  } catch (error) {
    addMessage(
      "assistant",
      "Sorry, I could not reach the assistant right now. Please try again in a moment.",
    );
    console.error("Worker request error:", error);
  } finally {
    loadingElement.remove();
    sendBtn.disabled = false;
  }
});
