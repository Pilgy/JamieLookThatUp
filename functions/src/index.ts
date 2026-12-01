import { onCall, HttpsError } from "firebase-functions/v2/https";
import { GoogleGenAI } from "@google/genai";
import * as logger from "firebase-functions/logger";

// Re-export the searchSources function
export { searchSources } from "./searchSources";

export const ALLOWED_ORIGINS: (string | RegExp)[] = [
    "https://jamielookthatup.com",
    "https://www.jamielookthatup.com",
    "https://jamielookthatup-bc2cc.web.app",
    "https://jamielookthatup-bc2cc.firebaseapp.com",
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
];

export const analyzeWithGemini = onCall({ cors: ALLOWED_ORIGINS, secrets: ["GEMINI_API_KEY"] }, async (request) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        logger.error("GEMINI_API_KEY is not set in process.env");
        throw new HttpsError("internal", "API key not configured");
    }

    const { prompt, systemInstruction, maxOutputTokens } = (request.data ?? {}) as {
        prompt?: unknown;
        systemInstruction?: unknown;
        maxOutputTokens?: unknown;
    };

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        throw new HttpsError("invalid-argument", "The function must be called with a non-empty 'prompt' string.");
    }

    if (prompt.length > 50000) {
        throw new HttpsError("invalid-argument", "Prompt exceeds maximum allowed length.");
    }

    if (systemInstruction !== undefined && typeof systemInstruction !== "string") {
        throw new HttpsError("invalid-argument", "'systemInstruction' must be a string.");
    }

    const resolvedMaxTokens =
        typeof maxOutputTokens === "number" && Number.isFinite(maxOutputTokens)
            ? Math.min(Math.max(Math.floor(maxOutputTokens), 1), 4096)
            : undefined;

    try {
        const ai = new GoogleGenAI({ apiKey });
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
    } catch (error) {
        logger.error("Gemini API Error", error);
        throw new HttpsError("internal", "Failed to process request with Gemini");
    }
});
