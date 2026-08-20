
// =====================================================
// FITNESSGUIDE AI - SCRIPT.JS
// =====================================================

document.addEventListener("DOMContentLoaded", () => {

    // =================================================
    // ELEMENTS
    // =================================================

    const chatContainer =
        document.querySelector(".chat-messages");

    const messagesContainer =
        document.getElementById("chatMessages");

    const welcome =
        document.getElementById("welcomeScreen");

    const messageInput =
        document.getElementById("messageInput");

    const sendBtn =
        document.getElementById("sendBtn");

    const typing =
        document.getElementById("typingIndicator");

    const newChatBtn =
        document.getElementById("newChatBtn");

    const suggestionButtons =
        document.querySelectorAll(".suggestion-card");

    const topicButtons =
        document.querySelectorAll(".topic-btn");


    // =================================================
    // STATE
    // =================================================

    let chatHistory = [];

    let isSending = false;

    let conversationId = null;


    // =================================================
    // LOCAL STORAGE
    // =================================================

    const STORAGE_KEY =
        "fitnessguide_ai_chat";

    const CONVERSATION_KEY =
        "fitnessguide_ai_conversation_id";


    // =================================================
    // LOAD CHAT HISTORY
    // =================================================

    function loadHistory() {

        try {

            const saved =
                localStorage.getItem(STORAGE_KEY);

            const savedConversationId =
                localStorage.getItem(CONVERSATION_KEY);


            // Load conversation ID

            if (savedConversationId) {

                conversationId =
                    savedConversationId;

            }


            // Load messages

            if (saved) {

                const parsed =
                    JSON.parse(saved);


                if (Array.isArray(parsed)) {

                    chatHistory =
                        parsed;

                }

            }

        } catch (error) {

            console.error(
                "Unable to load chat history:",
                error
            );

            chatHistory = [];

            conversationId = null;

        }


        // Display saved messages

        if (
            chatHistory.length > 0 &&
            messagesContainer
        ) {

            if (welcome) {

                welcome.classList.add(
                    "hidden"
                );

            }


            messagesContainer.innerHTML =
                "";


            chatHistory.forEach(
                message => {

                    addMessageToUI(
                        message.role,
                        message.text
                    );

                }
            );


            scrollToBottom();

        }

    }


    // =================================================
    // SAVE CHAT HISTORY
    // =================================================

    function saveHistory() {

        try {

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(chatHistory)
            );


            if (conversationId) {

                localStorage.setItem(
                    CONVERSATION_KEY,
                    conversationId
                );

            }

        } catch (error) {

            console.error(
                "Unable to save history:",
                error
            );

        }

    }


    // =================================================
    // ADD MESSAGE TO HISTORY
    // =================================================

    function addToHistory(
        role,
        text
    ) {

        chatHistory.push({

            role: role,

            text: text

        });


        // Keep latest 40 messages

        if (
            chatHistory.length > 40
        ) {

            chatHistory =
                chatHistory.slice(-40);

        }


        saveHistory();

    }


    // =================================================
    // ADD MESSAGE TO UI
    // =================================================

    function addMessageToUI(
        role,
        text
    ) {

        if (!messagesContainer) {

            return null;

        }


        const message =
            document.createElement("div");


        message.className =
            `message ${role}`;


        // Avatar

        const avatar =
            document.createElement("div");


        avatar.className =
            "avatar";


        avatar.textContent =
            role === "user"
                ? "👤"
                : "🏃";


        // Message content

        const body =
            document.createElement("div");


        body.className =
            "message-body";


        // textContent prevents HTML injection

        body.textContent =
            text;


        if (role === "user") {

            message.appendChild(
                body
            );

            message.appendChild(
                avatar
            );

        } else {

            message.appendChild(
                avatar
            );

            message.appendChild(
                body
            );

        }


        messagesContainer.appendChild(
            message
        );


        return message;

    }


    // =================================================
    // SHOW TYPING
    // =================================================

    function showTyping() {

        if (!typing) {

            return;

        }


        typing.classList.remove(
            "hidden"
        );


        scrollToBottom();

    }


    // =================================================
    // HIDE TYPING
    // =================================================

    function hideTyping() {

        if (!typing) {

            return;

        }


        typing.classList.add(
            "hidden"
        );

    }


    // =================================================
    // SCROLL TO BOTTOM
    // =================================================

    function scrollToBottom() {

        setTimeout(() => {

            if (!chatContainer) {

                return;

            }


            chatContainer.scrollTo({

                top:
                    chatContainer.scrollHeight,

                behavior:
                    "smooth"

            });

        }, 50);

    }


    // =================================================
    // AUTO RESIZE TEXTAREA
    // =================================================

    function resizeTextarea() {

        if (!messageInput) {

            return;

        }


        messageInput.style.height =
            "auto";


        const height =
            Math.min(
                messageInput.scrollHeight,
                140
            );


        messageInput.style.height =
            `${height}px`;

    }


    // =================================================
    // SET SENDING STATE
    // =================================================

    function setSendingState(
        sending
    ) {

        isSending =
            sending;


        if (sendBtn) {

            sendBtn.disabled =
                sending;

        }


        if (messageInput) {

            messageInput.disabled =
                sending;

        }


        if (sending) {

            if (sendBtn) {

                sendBtn.innerHTML =
                    `<span class="send-spinner"></span>`;

            }

        } else {

            if (sendBtn) {

                sendBtn.innerHTML =
                    "➤";

            }

        }

    }


    // =================================================
    // SEND MESSAGE
    // =================================================

    async function sendMessage(
        customMessage = null
    ) {

        if (isSending) {

            return;

        }


        let message;


        if (
            customMessage !== null
        ) {

            message =
                customMessage.trim();

        } else {

            message =
                messageInput
                    ? messageInput.value.trim()
                    : "";

        }


        if (!message) {

            if (messageInput) {

                messageInput.focus();

            }

            return;

        }


        // Maximum length

        if (
            message.length > 4000
        ) {

            alert(
                "Your message is too long. Please keep it under 4000 characters."
            );

            return;

        }


        setSendingState(true);


        // Hide welcome screen

        if (welcome) {

            welcome.classList.add(
                "hidden"
            );

        }


        // Show user message

        addMessageToUI(
            "user",
            message
        );


        // IMPORTANT:
        // Save previous history BEFORE adding
        // the current message.

        const previousHistory =
            [...chatHistory];


        // Save user message locally

        addToHistory(
            "user",
            message
        );


        // Clear input

        if (messageInput) {

            messageInput.value =
                "";

            resizeTextarea();

        }


        scrollToBottom();


        // Show typing indicator

        showTyping();


        try {

            // =================================================
            // SEND TO FLASK BACKEND
            // =================================================

            const response =
                await fetch(
                    "/api/chat",
                    {

                        method:
                            "POST",

                        headers: {

                            "Content-Type":
                                "application/json",

                            "Accept":
                                "application/json"

                        },

                        body:
                            JSON.stringify({

                                message:
                                    message,

                                history:
                                    previousHistory,

                                conversation_id:
                                    conversationId

                            })

                    }
                );


            // =================================================
            // READ RESPONSE
            // =================================================

            const responseText =
                await response.text();


            let data;


            try {

                data =
                    JSON.parse(
                        responseText
                    );

            } catch (jsonError) {

                console.error(
                    "Invalid JSON response:",
                    responseText
                );


                throw new Error(
                    "The server returned an invalid response."
                );

            }


            hideTyping();


            // =================================================
            // SUCCESS
            // =================================================

            if (
                response.ok &&
                data.success
            ) {

                const aiResponse =
                    data.response ||
                    "I couldn't generate a response.";


                // Save conversation ID

                if (
                    data.conversation_id
                ) {

                    conversationId =
                        data.conversation_id;


                    localStorage.setItem(
                        CONVERSATION_KEY,
                        conversationId
                    );

                }


                // Show AI response

                addMessageToUI(
                    "assistant",
                    aiResponse
                );


                // Save AI response

                addToHistory(
                    "assistant",
                    aiResponse
                );


            } else {

                const errorMessage =
                    data.error ||
                    "Something went wrong. Please try again.";


                addMessageToUI(
                    "assistant",
                    `⚠️ ${errorMessage}`
                );

            }


        } catch (error) {

            console.error(
                "Chat error:",
                error
            );


            hideTyping();


            addMessageToUI(

                "assistant",

                "⚠️ Unable to connect to FitnessGuide AI. Please make sure the Flask server is running and try again."

            );

        } finally {

            setSendingState(false);

            scrollToBottom();


            if (messageInput) {

                messageInput.focus();

            }

        }

    }


    // =================================================
    // SEND BUTTON
    // =================================================

    if (sendBtn) {

        sendBtn.addEventListener(
            "click",
            event => {

                event.preventDefault();

                sendMessage();

            }
        );

    }


    // =================================================
    // ENTER KEY
    // =================================================

    if (messageInput) {

        messageInput.addEventListener(
            "keydown",
            event => {

                /*
                 * Enter = send
                 * Shift + Enter = new line
                 */

                if (
                    event.key === "Enter" &&
                    !event.shiftKey
                ) {

                    event.preventDefault();

                    sendMessage();

                }

            }
        );


        messageInput.addEventListener(
            "input",
            resizeTextarea
        );

    }


    // =================================================
    // SUGGESTION BUTTONS
    // =================================================

    suggestionButtons.forEach(
        button => {

            button.addEventListener(
                "click",
                () => {

                    const prompt =
                        button.dataset.question;


                    if (prompt) {

                        sendMessage(
                            prompt
                        );

                    }

                }
            );

        }
    );


    // =================================================
    // SIDEBAR TOPICS
    // =================================================

    topicButtons.forEach(
        button => {

            button.addEventListener(
                "click",
                () => {

                    const prompt =
                        button.dataset.question;


                    if (prompt) {

                        sendMessage(
                            prompt
                        );

                    }

                }
            );

        }
    );


    // =================================================
    // NEW CHAT
    // =================================================

    if (newChatBtn) {

        newChatBtn.addEventListener(
            "click",
            () => {

                if (isSending) {

                    return;

                }


                chatHistory = [];

                conversationId = null;


                localStorage.removeItem(
                    STORAGE_KEY
                );


                localStorage.removeItem(
                    CONVERSATION_KEY
                );


                if (messagesContainer) {

                    messagesContainer.innerHTML =
                        "";

                }


                if (welcome) {

                    welcome.classList.remove(
                        "hidden"
                    );

                }


                if (messageInput) {

                    messageInput.value =
                        "";

                    resizeTextarea();

                    messageInput.focus();

                }


                scrollToBottom();

            }
        );

    }


    // =================================================
    // INITIALIZE
    // =================================================

    loadHistory();

    resizeTextarea();


    if (messageInput) {

        messageInput.focus();

    }

});
