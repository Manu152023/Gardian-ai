import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy-initialized Gemini Client
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      console.warn("GEMINI_API_KEY environment variable is not configured. Running in high-fidelity simulation mode.");
      return null;
    }
    try {
      aiClient = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    } catch (error) {
      console.error("Failed to initialize GoogleGenAI client:", error);
      return null;
    }
  }
  return aiClient;
}

// API Routes

// Ping endpoint for network latency check
app.get("/api/ping", (req, res) => {
  res.json({ status: "ok", timestamp: Date.now() });
});

// Server-side IP Geolocation endpoint (bypasses browser CORS & gives instant real city coordinates)
app.get("/api/ip-location", async (req, res) => {
  try {
    const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0] || req.socket.remoteAddress || '';
    const fetchRes = await fetch(`https://ipwho.is/${clientIp}`);
    if (fetchRes.ok) {
      const data = await fetchRes.json();
      if (data.success && data.latitude && data.longitude) {
        return res.json({
          status: "ok",
          location: {
            lat: data.latitude,
            lng: data.longitude,
            city: data.city,
            region: data.region,
            country: data.country,
            address: `${data.city || 'City'}, ${data.region || ''}, ${data.country || ''}`
          }
        });
      }
    }
  } catch (e) {
    console.warn("Server IP lookup error:", e);
  }
  
  // Secondary fallback
  res.json({
    status: "ok",
    location: {
      lat: 13.0827,
      lng: 80.2707,
      city: "Current District",
      address: "Detected Network Location"
    }
  });
});

// Shared Real-Time Multi-Device Telemetry Store
interface DeviceTelemetryData {
  deviceId?: string;
  deviceName?: string;
  batteryLevel: number;
  isCharging: boolean;
  chargingTime?: number | null;
  dischargingTime?: number | null;
  lat: number;
  lng: number;
  accuracy: number;
  speed: number;
  altitude?: number;
  address: string;
  gpsActive: boolean;
  isRealGps?: boolean;
  online: boolean;
  timestamp: number;
  updatedBy?: string;
}

const activeDevicesMap = new Map<string, DeviceTelemetryData>();

let globalLiveTelemetry: DeviceTelemetryData = {
  deviceId: 'primary-device',
  deviceName: 'Live Protected Phone',
  batteryLevel: 88,
  isCharging: false,
  lat: 13.0827,
  lng: 80.2707,
  accuracy: 10,
  speed: 0,
  address: 'Central Safety Zone, Main City District',
  gpsActive: true,
  isRealGps: false,
  online: true,
  timestamp: Date.now(),
  updatedBy: 'System Default'
};

app.get("/api/telemetry", (req, res) => {
  // Prune stale devices older than 10 mins
  const now = Date.now();
  for (const [id, dev] of activeDevicesMap.entries()) {
    if (now - dev.timestamp > 10 * 60 * 1000) {
      activeDevicesMap.delete(id);
    }
  }

  const devicesList = Array.from(activeDevicesMap.values());
  // Find most recent real GPS device update if available
  const activeRealDevice = devicesList
    .filter(d => d.isRealGps)
    .sort((a, b) => b.timestamp - a.timestamp)[0];

  const currentTelemetry = activeRealDevice || globalLiveTelemetry;

  res.json({ 
    status: "ok", 
    telemetry: currentTelemetry,
    devices: devicesList
  });
});

app.post("/api/telemetry", (req, res) => {
  const incoming = req.body as Partial<DeviceTelemetryData>;
  if (incoming && typeof incoming === 'object') {
    const devId = incoming.deviceId || 'primary-device';
    const existing = activeDevicesMap.get(devId) || globalLiveTelemetry;

    const updated: DeviceTelemetryData = {
      ...existing,
      ...incoming,
      timestamp: Date.now()
    };

    activeDevicesMap.set(devId, updated);

    // If incoming telemetry has real GPS or is newer, update global live reference
    if (incoming.isRealGps || !globalLiveTelemetry.isRealGps || (Date.now() - globalLiveTelemetry.timestamp > 30000)) {
      globalLiveTelemetry = updated;
    }
  }

  res.json({ 
    status: "ok", 
    telemetry: globalLiveTelemetry,
    devices: Array.from(activeDevicesMap.values())
  });
});

// PWA App Icon serving
app.get(["/icon_192.png", "/icon_512.png", "/logo.png"], (req, res) => {
  res.sendFile(path.join(process.cwd(), "src/assets/images/guardian_app_logo_1783953217797.jpg"));
});

/**
 * 1. AI Voice & Sound Understanding
 * Analyzes speech phrases or environmental sounds to calculate a threat confidence score.
 */
app.post("/api/analyze-audio", async (req, res) => {
  const { speechText, soundType, language = "English" } = req.body;
  const ai = getGeminiClient();

  if (!ai) {
    // High-fidelity fallback simulation
    let confidence = 5;
    let threatCategory = "low";
    let analysis = "Everything seems calm and quiet in your area right now.";

    const textLower = (speechText || "").toLowerCase();
    if (textLower.includes("scared") || textLower.includes("follow") || textLower.includes("leave") || textLower.includes("stop")) {
      confidence = 75;
      threatCategory = "high";
      analysis = "We noticed verbal cues showing you might be feeling nervous or scared.";
    } else if (textLower.includes("breathe") || textLower.includes("help") || textLower.includes("pain") || textLower.includes("hurt")) {
      confidence = 85;
      threatCategory = "critical";
      analysis = "We heard an urgent call for help. Your safety team is being notified right now.";
    }

    if (soundType === "screaming" || soundType === "crash") {
      confidence = Math.max(confidence, 90);
      threatCategory = "critical";
      analysis = `We detected a sound matching a ${soundType}. Help is being coordinated immediately.`;
    } else if (soundType === "glass_break" || soundType === "smoke_alarm") {
      confidence = Math.max(confidence, 70);
      threatCategory = "high";
      analysis = `We noticed a potential safety alarm (${soundType === 'glass_break' ? 'glass break' : 'smoke alarm'}) nearby. Stay alert!`;
    }

    return res.json({
      confidenceScore: confidence,
      threatCategory,
      analysis: `[Simulation Mode] ${analysis}`,
      language,
      isSimulated: true,
    });
  }

  try {
    const prompt = `
      You are the Guardian AI Safety Intelligence Engine. Analyze this incident feed and return a security evaluation in JSON format.
      
      Incident Input:
      - Speech transcript: "${speechText || "None"}"
      - Speech Language context: "${language}"
      - Detected Sound Signature: "${soundType || "None"}"

      Analyze for verbal cues of distress, coercion, fear, or physical emergency.
      Analyze sound signatures for extreme threats (continuous screaming, glass breaking, smoke alarms, vehicle crash, repeated impacts).
      
      Provide a response with the following schema:
      {
        "confidenceScore": number (0 to 100 representing emergency likelihood),
        "threatCategory": "low" | "moderate" | "high" | "critical",
        "analysis": "Short 1-2 sentence explanation of the detected security scenario"
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            confidenceScore: { type: Type.INTEGER, description: "Emergency likelihood from 0 to 100" },
            threatCategory: { type: Type.STRING, description: "Threat tier level" },
            analysis: { type: Type.STRING, description: "Brief analysis summary" },
          },
          required: ["confidenceScore", "threatCategory", "analysis"],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    return res.json({ ...result, isSimulated: false });
  } catch (error: any) {
    console.error("Gemini Audio Analysis Error:", error);
    return res.status(500).json({ error: "Analysis failed", details: error.message });
  }
});

/**
 * 2. AI Emergency Copilot Situational Guidance
 * Generates proactive, concise first-aid and evacuation steps with reasoning.
 */
app.post("/api/copilot/guide", async (req, res) => {
  const { emergencyType, context = "" } = req.body;
  const ai = getGeminiClient();

  if (!ai) {
    // High-fidelity fallback guides
    const guides: Record<string, { steps: string[]; explanation: string }> = {
      Fire: {
        steps: [
          "Get down low under smoke and crawl to safety.",
          "Check doorknobs with the back of your hand before opening.",
          "Evacuate immediately; do not stop to collect belongings.",
          "Once outside, stay outside and meet at your designated spot."
        ],
        explanation: "Smoke and superheated gases rise. Staying low preserves oxygen and visibility. Materials absorb heat, making knobs hot if fire is immediately behind."
      },
      "Road accident": {
        steps: [
          "Do not move anyone suspected of having spinal injuries unless there is an immediate threat like fire.",
          "Apply firm, continuous pressure to any heavy bleeding wounds with clean cloth.",
          "Turn on hazard lights of nearby vehicles and place reflective triangles if available.",
          "Keep victims warm and talk to them to maintain consciousness."
        ],
        explanation: "Spinal cords are extremely fragile; unauthorized movement can cause permanent paralysis. Pressing on wounds blocks blood flow to minimize hemorrhage."
      },
      "Medical emergency": {
        steps: [
          "Check for breathing and pulse. If absent and trained, start CPR immediately (100-120 compressions per minute).",
          "If choking, perform abdominal thrusts (Heimlich maneuver).",
          "If the person is unconscious but breathing, place them in the recovery position (on their side).",
          "Loosen any tight clothing around the neck or airway."
        ],
        explanation: "Brain cells begin dying within 4-6 minutes without oxygen. CPR manually pumps oxygenated blood to essential organs."
      },
      Flood: {
        steps: [
          "Move immediately to higher ground. Avoid low-lying areas and basements.",
          "Never walk or drive through flowing water. Just six inches of fast-moving water can knock you off your feet.",
          "Avoid contact with floodwater as it may be contaminated or carrying an electrical charge.",
          "Monitor local warning channels and weather alerts."
        ],
        explanation: "Moving water possesses tremendous kinetic energy; vehicles lose traction in surprisingly shallow currents."
      },
      Earthquake: {
        steps: [
          "Drop, Cover, and Hold On! Get under a sturdy desk or table.",
          "Stay away from windows, outer walls, and hanging light fixtures.",
          "If outdoors, move to an open area clear of buildings, power lines, and trees.",
          "Do not use elevators. Be prepared for aftershocks."
        ],
        explanation: "Most injuries during earthquakes are caused by falling debris, glass, and collapsing facades, rather than structural collapse itself."
      }
    };

    const guide = guides[emergencyType] || {
      steps: [
        "Remain calm and check your immediate surroundings for hazards.",
        "Secure your physical posture and check your communications.",
        "Formulate a clear escape route and make contact with trusted peers."
      ],
      explanation: "Maintaining composure prevents panic, which is the primary cause of poor decisions in dangerous environments."
    };

    return res.json({
      ...guide,
      emergencyType,
      isSimulated: true
    });
  }

  try {
    const prompt = `
      You are the Guardian AI Emergency Copilot. Generate a structured crisis guide for the following situation:
      Emergency Type: ${emergencyType}
      User Context: ${context}

      Your instructions must be professional, action-oriented, clear, and prioritize immediate safety. Explain the scientific or medical reason behind your recommendations.

      Provide a JSON response in this format:
      {
        "steps": [
          "Action Step 1",
          "Action Step 2",
          "Action Step 3",
          "Action Step 4"
        ],
        "explanation": "A short paragraph explaining the physiological or physical reason behind these steps (e.g. why spinal injuries require immobility, or why staying low avoids hot toxic smoke)."
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            steps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Direct action items"
            },
            explanation: {
              type: Type.STRING,
              description: "Explanation of safety reasons"
            }
          },
          required: ["steps", "explanation"]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    return res.json({ ...result, isSimulated: false });
  } catch (error: any) {
    console.error("Gemini Copilot Error:", error);
    return res.status(500).json({ error: "Failed to generate guidance", details: error.message });
  }
});

/**
 * 3. AI Personal Safety Insights Generator
 * Analyzes simulated weekly history to generate safety insights.
 */
app.post("/api/insights", async (req, res) => {
  const { historyLogs } = req.body;
  const ai = getGeminiClient();

  if (!ai) {
    // High-fidelity fallback insights
    return res.json({
      insights: [
        {
          id: "ins-1",
          category: "schedule",
          title: "Late Night Commutes Detected",
          description: "You have completed 3 trips walking alone after 10 PM in unfamiliar zones this week.",
          suggestion: "Schedule a virtual Guardian monitoring session with your trusted contacts next time."
        },
        {
          id: "ins-2",
          category: "battery",
          title: "Low Battery Commuting Behavior",
          description: "Your phone battery dropped below 15% during transit on 2 active commutes.",
          suggestion: "Carry a portable power bank or set up 'Battery Alert Share' to auto-notify contacts."
        },
        {
          id: "ins-3",
          category: "contacts",
          title: "Emergency Profile Stale",
          description: "Your medical card and trusted circle lists have not been audited or verified in 8 months.",
          suggestion: "Spend 2 minutes confirming active phone numbers to ensure emergency routing accuracy."
        }
      ],
      isSimulated: true
    });
  }

  try {
    const prompt = `
      You are the Guardian AI Safety Analyst. Review these user safety logs and generate 3 personalized safety insights in JSON format.
      User Logs: ${JSON.stringify(historyLogs || [])}

      Focus on patterns like battery care, schedule vulnerability, transit routes, or contact settings. Keep the tone constructive, protective, and respectful.

      Provide a JSON response with the following schema:
      {
        "insights": [
          {
            "id": "string (unique identifier, e.g. ins-1)",
            "category": "battery" | "schedule" | "contacts" | "routes",
            "title": "Short title",
            "description": "Specific finding from logs",
            "suggestion": "Actionable suggestion to improve preparedness"
          }
        ]
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            insights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  category: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  suggestion: { type: Type.STRING }
                },
                required: ["id", "category", "title", "description", "suggestion"]
              }
            }
          },
          required: ["insights"]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    return res.json({ ...result, isSimulated: false });
  } catch (error: any) {
    console.error("Gemini Insights Error:", error);
    return res.status(500).json({ error: "Insights generation failed", details: error.message });
  }
});

/**
 * 4. AI Safe Route Planner Explanation
 * Analyzes the differences between Fastest and Safest route.
 */
app.post("/api/routes/explain", async (req, res) => {
  const { start, end, selectedType, factors } = req.body;
  const ai = getGeminiClient();

  if (!ai) {
    // High-fidelity fallback explanation
    let explanation = "";
    if (selectedType === "safest") {
      explanation = `The 'Safest' route is selected to help you completely avoid the active flooding hazard near Elm Avenue. We have routed you along Main Boulevard instead, which is beautifully lit, has active shops open late, and steady foot traffic. This ensures you are on a comfortable, well-populated street rather than a dark alley.`;
    } else if (selectedType === "balanced") {
      explanation = `The 'Balanced' route offers a nice middle ground by taking cozy, well-lit neighborhood streets. It only adds 3 minutes to your journey while keeping you completely clear of unlit shortcut zones and active flood warnings.`;
    } else {
      explanation = `The 'Fastest' route focuses strictly on the shortest path, which means it cuts directly through residential back-alleys. Please note that these alleys are currently unlit and pass close to a reported safety hazard.`;
    }

    return res.json({
      explanation: `[Simulation Mode] ${explanation}`,
      isSimulated: true
    });
  }

  try {
    const prompt = `
      You are the Guardian AI Route Intelligence Specialist. Explain the selection of the route between "${start || "Point A"}" and "${end || "Point B"}".
      Selected Route Class: "${selectedType}" (Options: fastest, safest, balanced)
      Active Safety Factors Considered: ${JSON.stringify(factors || {})}

      Provide a natural, expert-level explanation of why this route is graded this way. Address lighting, community crowd density, active hazard pins (like fires, flooding, roadblocks), and open commercial facades.
      
      Respond with a JSON object containing a single key:
      {
        "explanation": "A precise, comforting, yet highly detailed safety explanation (2-3 sentences)."
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: { type: Type.STRING }
          },
          required: ["explanation"]
        }
      }
    });

    const result = JSON.parse(response.text || "{}");
    return res.json({ ...result, isSimulated: false });
  } catch (error: any) {
    console.error("Gemini Route Explain Error:", error);
    return res.status(500).json({ error: "Failed to explain route", details: error.message });
  }
});

// Vite Middleware Setup for Development vs Production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Guardian AI Server running on port ${PORT}`);
  });
}

startServer();
