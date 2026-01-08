import { GoogleGenAI } from "@google/genai";

        const ai = new GoogleGenAI({ apiKey: "AIzaSyA7txTfUTtTA7cIF87216PA9cG7qBvreLs" });

        async function main() {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: "show what i am",
        });
        console.log(response.text);
        }

        main();
