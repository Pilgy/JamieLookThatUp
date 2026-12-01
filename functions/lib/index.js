"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeWithGemini = exports.ALLOWED_ORIGINS = exports.searchSources = void 0;
const https_1 = require("firebase-functions/v2/https");
const genai_1 = require("@google/genai");
const logger = require("firebase-functions/logger");
// Re-export the searchSources function
var searchSources_1 = require("./searchSources");
Object.defineProperty(exports, "searchSources", { enumerable: true, get: function () { return searchSources_1.searchSources; } });
exports.ALLOWED_ORIGINS = [
    "https://jamielookthatup.com",
    "https://www.jamielookthatup.com",
    "https://jamielookthatup-bc2cc.web.app",
    "https://jamielookthatup-bc2cc.firebaseapp.com",
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
];
exports.analyzeWithGemini = (0, https_1.onCall)({ cors: exports.ALLOWED_ORIGINS, secrets: ["GEMINI_API_KEY"] }, async (request) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        logger.error("GEMINI_API_KEY is not set in process.env");
        throw new https_1.HttpsError("internal", "API key not configured");
    }
    const { prompt, systemInstruction, maxOutputTokens } = (request.data ?? {});
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        throw new https_1.HttpsError("invalid-argument", "The function must be called with a non-empty 'prompt' string.");
    }
    if (prompt.length > 50000) {
        throw new https_1.HttpsError("invalid-argument", "Prompt exceeds maximum allowed length.");
    }
    if (systemInstruction !== undefined && typeof systemInstruction !== "string") {
        throw new https_1.HttpsError("invalid-argument", "'systemInstruction' must be a string.");
    }
    const resolvedMaxTokens = typeof maxOutputTokens === "number" && Number.isFinite(maxOutputTokens)
        ? Math.min(Math.max(Math.floor(maxOutputTokens), 1), 4096)
        : undefined;
    try {
        const ai = new genai_1.GoogleGenAI({ apiKey });
        const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";
        logger.info(`Calling Gemini model: ${modelName}`);
        const response = await ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
                ...(systemInstruction ? { systemInstruction } : {}),
                ...(resolvedMaxTokens ? { maxOutputTokens: resolvedMaxTokens } : {})
            }
        });
        return { text: response.text || "" };
    }
    catch (error) {
        logger.error("Gemini API Error", error);
        throw new https_1.HttpsError("internal", "Failed to process request with Gemini");
    }
});
//# sourceMappingURL=index.js.map