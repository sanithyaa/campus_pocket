import { GoogleGenerativeAI } from "@google/generative-ai";

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "YOUR_GEMINI_API_KEY";
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

export interface QuizResult {
  title: string;
  questions: QuizQuestion[];
}

export async function generatePracticeQuiz(subject: string, topic: string = "general review"): Promise<QuizResult | null> {
  if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY") {
    console.warn("No Gemini API Key provided. Returning mock data.");
    // Fallback mock data if API key is missing
    return new Promise((resolve) => setTimeout(() => resolve({
      title: `${subject} - Practice Quiz`,
      questions: [
        {
          question: `What is a core concept of ${subject}?`,
          options: ["Understanding fundamentals", "Ignoring details", "Guessing", "Skipping class"],
          correctAnswerIndex: 0,
          explanation: "Fundamentals are the building blocks of any subject."
        }
      ]
    }), 2000));
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    const prompt = `
      Generate a short, 3-question multiple-choice practice quiz for a 10th-grade student about the subject: "${subject}" (Topic: ${topic}).
      
      You MUST respond ONLY with a valid JSON object matching this exact structure, with no markdown formatting:
      {
        "title": "A catchy title for the quiz",
        "questions": [
          {
            "question": "The question text",
            "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
            "correctAnswerIndex": 0,
            "explanation": "Brief explanation of why this is correct."
          }
        ]
      }
    `;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    });
    
    const responseText = result.response.text();
    const quizData: QuizResult = JSON.parse(responseText.trim());
    
    return quizData;
  } catch (error) {
    console.error("Failed to generate quiz with Gemini:", error);
    return null;
  }
}

export interface ChatMessage {
  role: "user" | "model";
  text: string;
}

export async function sendChatMessage(subject: string, history: ChatMessage[], message: string): Promise<string> {
  if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY") {
    // Mock response
    return new Promise((resolve) => setTimeout(() => {
      const responses = [
        "That's a great question about " + subject + "! Remember to review Chapter 4.",
        "I can certainly help you with that. Can you tell me what part you're struggling with?",
        "Think about the core concepts. The answer is closer than you think! Let's solve it together.",
      ];
      resolve(responses[Math.floor(Math.random() * responses.length)]);
    }, 1500));
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    // Convert history to Gemini format
    const geminiHistory = history.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.text }]
    }));

    const chat = model.startChat({
      history: [
        {
          role: "user",
          parts: [{ text: `You are a highly supportive and expert high school tutor. Your student is struggling with ${subject}. Keep your answers concise, encouraging, and focused on helping them understand ${subject}.` }]
        },
        {
          role: "model",
          parts: [{ text: "I understand. I am ready to be a great tutor." }]
        },
        ...geminiHistory
      ]
    });

    const result = await chat.sendMessage(message);
    return result.response.text();
  } catch (error) {
    console.error("Failed to send chat message:", error);
    return "I'm having trouble connecting to my AI brain right now. Please try again later!";
  }
}

export interface StudyPlanDay {
  day: string;
  focus: string;
  tasks: string[];
}

export async function generateStudyPlan(weakestSubject: string, currentScore: number): Promise<StudyPlanDay[] | null> {
  if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY") {
    return new Promise((resolve) => setTimeout(() => resolve([
      { day: "Monday", focus: "Review Basics", tasks: ["Read Chapter 1", "Complete practice set A"] },
      { day: "Tuesday", focus: "Core Concepts", tasks: ["Watch tutorial video", "Take quiz"] },
      { day: "Wednesday", focus: "Advanced Application", tasks: ["Solve word problems", "Group study session"] }
    ]), 2000));
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });
    
    const prompt = `
      A student is currently struggling in "${weakestSubject}" with a score of ${currentScore}%.
      Generate a customized 3-day study plan to help them improve.

      You MUST respond ONLY with a valid JSON array matching this exact structure:
      [
        {
          "day": "Day 1",
          "focus": "Brief focus topic (e.g. Fundamentals)",
          "tasks": ["Task 1", "Task 2"]
        }
      ]
    `;

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    });
    
    const responseText = result.response.text();
    const planData: StudyPlanDay[] = JSON.parse(responseText.trim());
    
    return planData;
  } catch (error) {
    console.error("Failed to generate study plan with Gemini:", error);
    return null;
  }
}
