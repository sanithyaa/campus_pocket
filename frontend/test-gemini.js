import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = "AIzaSyAOzaI1N4ydhqiMfY7hjUEPfhmhhxlrSNQ";

async function test() {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const json = await res.json();
    console.log("Models:", json.models.map(m => m.name));
  } catch (e) {
    console.error("ERROR:", e.message);
  }
}

test();
