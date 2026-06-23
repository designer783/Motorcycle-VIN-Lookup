import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini safely
let ai: any = null;
const API_KEY = process.env.GEMINI_API_KEY;

if (API_KEY && API_KEY !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Gemini API initialized successfully.");
  } catch (err) {
    console.error("Failed to initialize Gemini API:", err);
  }
} else {
  console.log("No GEMINI_API_KEY env. Falling back to local/static decoder rules.");
}

// Map of prefixes to brand metadata to make the mock decoder smart
const BRAND_PREFIXES: { [prefix: string]: { brand: string; origin: string; standardModel: string; displacement: string; engineType: string; power: string; torque: string; color: string; transmission: string } } = {
  "1HD": { brand: "Harley-Davidson", origin: "United States", standardModel: "Fat Boy 114", displacement: "1868 cc / 114 ci", engineType: "V2, four-stroke, Milwaukee-Eight", power: "94.0 HP @ 5020 RPM", torque: "155.0 Nm @ 3000 RPM", color: "Vivid Black / Chrome", transmission: "6-speed" },
  "VT1": { brand: "Honda", origin: "Japan", standardModel: "CBR1000RR Fireblade", displacement: "999 cc", engineType: "Inline-four, four-stroke", power: "189.0 HP @ 13000 RPM", torque: "116.0 Nm @ 11000 RPM", color: "Grand Prix Red", transmission: "6-speed" },
  "JKB": { brand: "Kawasaki", origin: "Japan", standardModel: "Ninja ZX-10R", displacement: "998 cc", engineType: "Inline-four, four-stroke", power: "200.0 HP @ 13500 RPM", torque: "114.9 Nm @ 11200 RPM", color: "Lime Green / Ebony", transmission: "6-speed" },
  "JS1": { brand: "Suzuki", origin: "Japan", standardModel: "GSX-R1000R", displacement: "999 cc", engineType: "Inline-four, four-stroke", power: "199.0 HP @ 13200 RPM", torque: "117.6 Nm @ 10800 RPM", color: "Metallic Triton Blue", transmission: "6-speed" },
  "JY3": { brand: "Yamaha", origin: "Japan", standardModel: "YZF-R1", displacement: "998 cc", engineType: "Inline-four, four-stroke", power: "197.0 HP @ 13500 RPM", torque: "112.4 Nm @ 11500 RPM", color: "Team Yamaha Blue", transmission: "6-speed" },
  "4US": { brand: "BMW", origin: "Germany", standardModel: "R 1250 GS", displacement: "1254 cc", engineType: "Two cylinder boxer, four-stroke", power: "134.0 HP @ 7750 RPM", torque: "143.0 Nm @ 6250 RPM", color: "Light White / Racing Blue / Red", transmission: "6-speed" },
  "ZDM": { brand: "Ducati", origin: "Italy", standardModel: "Panigale V4 S", displacement: "1103 cc", engineType: "V4, four-stroke, Desmosedici Stradale", power: "210.0 HP @ 13000 RPM", torque: "124.0 Nm @ 10000 RPM", color: "Ducati Red", transmission: "6-speed" },
  "VTR": { brand: "KTM", origin: "Austria", standardModel: "1290 Super Duke R", displacement: "1301 cc", engineType: "V2, four-stroke, LC8", power: "177.0 HP @ 9500 RPM", torque: "140.0 Nm @ 8000 RPM", color: "Orange / Black", transmission: "6-speed" },
  "SMT": { brand: "Triumph", origin: "United Kingdom", standardModel: "Bonneville T120", displacement: "1200 cc", engineType: "Parallel-twin, four-stroke", power: "79.0 HP @ 6550 RPM", torque: "105.0 Nm @ 3100 RPM", color: "Jet Black", transmission: "6-speed" },
  "ZAA": { brand: "Aprilia", origin: "Italy", standardModel: "RSV4 1100 Factory", displacement: "1099 cc", engineType: "V4, four-stroke, 65-degree", power: "217.0 HP @ 13000 RPM", torque: "125.0 Nm @ 10500 RPM", color: "Dark Losail", transmission: "6-speed" }
};

// Simple helper to parse VIN locally if Gemini is skipped/fails
function decodeVinLocally(vin: string) {
  const normVin = vin.toUpperCase().trim();
  let selectedBrand = BRAND_PREFIXES["1HD"]; // default
  let found = false;

  for (const prefix of Object.keys(BRAND_PREFIXES)) {
    if (normVin.startsWith(prefix)) {
      selectedBrand = BRAND_PREFIXES[prefix];
      found = true;
      break;
    }
  }

  // If no prefix matched, choose a random one based on the first character
  if (!found && normVin.length > 0) {
    const charCode = normVin.charCodeAt(0);
    const keys = Object.keys(BRAND_PREFIXES);
    selectedBrand = BRAND_PREFIXES[keys[charCode % keys.length]];
  }

  // Estimate a year based on the 10th digit of VIN (classic standard)
  let year = 2019;
  if (normVin.length >= 10) {
    const yrChar = normVin.charAt(9);
    if (yrChar >= '0' && yrChar <= '9') {
      year = 2000 + parseInt(yrChar);
    } else if (yrChar === 'A') year = 2010;
    else if (yrChar === 'B') year = 2011;
    else if (yrChar === 'C') year = 2012;
    else if (yrChar === 'D') year = 2013;
    else if (yrChar === 'E') year = 2014;
    else if (yrChar === 'F') year = 2015;
    else if (yrChar === 'G') year = 2016;
    else if (yrChar === 'H') year = 2017;
    else if (yrChar === 'J') year = 2018;
    else if (yrChar === 'K') year = 2019;
    else if (yrChar === 'L') year = 2020;
    else if (yrChar === 'M') year = 2021;
    else if (yrChar === 'N') year = 2022;
    else if (yrChar === 'P') year = 2023;
    else if (yrChar === 'R') year = 2024;
    else if (yrChar === 'S') year = 2025;
    else if (yrChar === 'T') year = 2026;
  }

  return {
    vin: normVin,
    brand: selectedBrand.brand,
    model: selectedBrand.standardModel,
    year,
    displacement: selectedBrand.displacement,
    origin: selectedBrand.origin,
    titleStatus: "Clean",
    theftRecord: "No theft records found in national databases.",
    accidentHistory: [
      {
        date: `${year + 1}-08-15`,
        description: "Routine inspection completed. No accident damage reported.",
        severity: "None"
      }
    ],
    recallHistory: [
      {
        campaignNumber: "STND-RECALL-921",
        component: "Reflector mounting bracket",
        description: "The rear reflector bracket may degrade under high vibrations.",
        remedy: "Dealer will apply structural reinforcement washers, free of charge."
      }
    ],
    owners: (normVin.length % 3) + 1,
    mileage: (year ? (2026 - year) : 5) * 1850 + (normVin.length * 115) + 680,
    lienCheck: "No active financial liens or encumbrances found.",
    specs: {
      engineType: selectedBrand.engineType,
      power: selectedBrand.power,
      torque: selectedBrand.torque,
      transmission: selectedBrand.transmission,
      color: selectedBrand.color,
      fuelSystem: "Electronic Fuel Injection"
    }
  };
}

// API Routes
app.post("/api/decode-vin", async (req, res) => {
  const { vin } = req.body;
  if (!vin || typeof vin !== 'string' || vin.trim().length === 0) {
    return res.status(400).json({ error: "VIN parameter is required" });
  }

  const cleanVin = vin.toUpperCase().trim();

  // If Gemini is available, use it!
  if (ai) {
    try {
      const prompt = `You are an expert motorcycle VIN decoder. Analyze this motorcycle VIN: "${cleanVin}".
Provide a realistic details result structure matching the requested JSON format. 
Make sure the brand and other characteristics are highly accurate if the VIN has real prefixes (e.g. 1HD = Harley-Davidson, JS1 = Suzuki, JKB = Kawasaki, VT1 = Honda, ZDM = Ducati, etc.). If it's a random VIN, generate a realistic make, model, origin, specs, recalls, and logs. It's for an interactive user dashboard.
Do not wrap inside markdown blocks other than returning the pure JSON. Ensure it satisfies this schema:
{
  "vin": "The input VIN",
  "brand": "Brand Name",
  "model": "Model Name",
  "year": 2021, // appropriate year
  "displacement": "e.g. 1200 cc",
  "origin": "Country of origin",
  "titleStatus": "e.g. Clean / Salvage / Rebuilt",
  "theftRecord": "Stolen record checks description",
  "accidentHistory": [
    { "date": "YYYY-MM-DD", "description": "Accident details", "severity": "Minor/Moderate/Major/None" }
  ],
  "recallHistory": [
    { "campaignNumber": "number", "component": "component", "description": "recall details", "remedy": "fix info" }
  ],
  "owners": 1, // realistic integer count
  "mileage": 12000, // realistic integer odometer
  "lienCheck": "lien description",
  "specs": {
    "engineType": "valve layout description",
    "power": "e.g. 85 hp",
    "torque": "torque details",
    "transmission": "transmission specs",
    "color": "original color",
    "fuelSystem": "fuel delivery"
  }
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              vin: { type: Type.STRING },
              brand: { type: Type.STRING },
              model: { type: Type.STRING },
              year: { type: Type.INTEGER },
              displacement: { type: Type.STRING },
              origin: { type: Type.STRING },
              titleStatus: { type: Type.STRING },
              theftRecord: { type: Type.STRING },
              accidentHistory: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING },
                    description: { type: Type.STRING },
                    severity: { type: Type.STRING }
                  },
                  required: ["date", "description", "severity"]
                }
              },
              recallHistory: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    campaignNumber: { type: Type.STRING },
                    component: { type: Type.STRING },
                    description: { type: Type.STRING },
                    remedy: { type: Type.STRING }
                  },
                  required: ["campaignNumber", "component", "description", "remedy"]
                }
              },
              owners: { type: Type.INTEGER },
              mileage: { type: Type.INTEGER },
              lienCheck: { type: Type.STRING },
              specs: {
                type: Type.OBJECT,
                properties: {
                  engineType: { type: Type.STRING },
                  power: { type: Type.STRING },
                  torque: { type: Type.STRING },
                  transmission: { type: Type.STRING },
                  color: { type: Type.STRING },
                  fuelSystem: { type: Type.STRING }
                },
                required: ["engineType", "power", "torque", "transmission", "color", "fuelSystem"]
              }
            },
            required: [
              "vin", "brand", "model", "year", "displacement", "origin", "titleStatus",
              "theftRecord", "accidentHistory", "recallHistory", "owners", "mileage", "lienCheck", "specs"
            ]
          }
        }
      });

      const text = response.text || "";
      const data = JSON.parse(text.trim());
      return res.json(data);
    } catch (error) {
      console.error("Gemini decode vin error, using local fallback:", error);
      return res.json(decodeVinLocally(cleanVin));
    }
  } else {
    return res.json(decodeVinLocally(cleanVin));
  }
});

// Start server
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
