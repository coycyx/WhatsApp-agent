import "dotenv/config";
import express from "express";
import bodyParser from "body-parser";
import axios from "axios";
import Anthropic from "@anthropic-ai/sdk";

const app = express();
app.use(bodyParser.json());

const {
  ANTHROPIC_API_KEY,
  WHATSAPP_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID,
  WHATSAPP_VERIFY_TOKEN,
  PORT = 3000,
  SYSTEM_PROMPT = "Tu es un assistant WhatsApp amical et professionnel. Réponds de manière brève et utile.",
} = process.env;

const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

// --- Mémoire de conversation en RAM (simple, par numéro d'expéditeur) ---
// ⚠️ Se réinitialise si le serveur redémarre. Pour une vraie prod, utiliser une base de données (Redis, Postgres...).
const conversations = new Map();
const MAX_HISTORY = 10; // nombre de messages gardés en mémoire par utilisateur

function getHistory(userId) {
  if (!conversations.has(userId)) conversations.set(userId, []);
  return conversations.get(userId);
}

function pushMessage(userId, role, content) {
  const history = getHistory(userId);
  history.push({ role, content });
  if (history.length > MAX_HISTORY) history.shift();
}

// =====================================================
// 1. VÉRIFICATION DU WEBHOOK (Meta appelle cette route une seule fois à la configuration)
// =====================================================
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === WHATSAPP_VERIFY_TOKEN) {
    console.log("✅ Webhook vérifié avec succès");
    res.status(200).send(challenge);
  } else {
    console.warn("❌ Échec de vérification du webhook");
    res.sendStatus(403);
  }
});

// =====================================================
// 2. RÉCEPTION DES MESSAGES WHATSAPP
// =====================================================
app.post("/webhook", async (req, res) => {
  // Répondre immédiatement à Meta pour éviter les timeouts/renvois
  res.sendStatus(200);

  try {
    const entry = req.body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const message = value?.messages?.[0];

    if (!message) return; // ex: accusés de lecture, statuts -> on ignore

    const from = message.from; // numéro de l'expéditeur
    const userText = message.text?.body;

    if (!userText) {
      // message non-texte (image, audio, etc.) - on peut gérer plus tard
      await sendWhatsAppMessage(from, "Je ne peux traiter que du texte pour l'instant 🙏");
      return;
    }

    console.log(`📩 Message de ${from}: ${userText}`);

    // --- Appel à Claude ---
    const replyText = await askClaude(from, userText);

    // --- Envoi de la réponse via WhatsApp ---
    await sendWhatsAppMessage(from, replyText);
  } catch (err) {
    console.error("Erreur de traitement du webhook:", err?.response?.data || err.message);
  }
});

// =====================================================
// 3. APPEL À CLAUDE (Anthropic API)
// =====================================================
async function askClaude(userId, userText) {
  pushMessage(userId, "user", userText);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    system: SYSTEM_PROMPT,
    messages: getHistory(userId),
  });

  const replyText = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

  pushMessage(userId, "assistant", replyText);
  return replyText;
}

// =====================================================
// 4. ENVOI D'UN MESSAGE VIA L'API WHATSAPP CLOUD
// =====================================================
async function sendWhatsAppMessage(to, text) {
  const url = `https://graph.facebook.com/v20.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`;

  await axios.post(
    url,
    {
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: text },
    },
    {
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
    }
  );
}

// =====================================================
app.get("/", (req, res) => {
  res.send("✅ Agent WhatsApp Claude opérationnel");
});

app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur le port ${PORT}`);
});
