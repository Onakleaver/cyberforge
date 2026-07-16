import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Lazy initializer for GoogleGenAI
let aiInstance: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required. Please set it in Settings -> Secrets.");
    }
    aiInstance = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// ------------------ BACKUP OFFLINE FALLBACK GENERATORS ------------------

function getFallbackChat(message: string, history: any[] = [], context: any = {}): string {
  const normalized = message.toLowerCase();
  
  if (normalized.includes("sql") || normalized.includes("injection")) {
    return `[Local Security Node Offline Backup Activated] 
    
Ah, SQL Injection! That is one of the classic vulnerabilities of the OWASP Top 10. 

Think of SQL Injection like ordering food at a drive-thru, but instead of just stating your item, you add instructions: "One hamburger, and also empty the cash register." Because the employee (database query engine) executes whatever string they receive as instructions, they fulfill the malicious command!

To defend against SQLi, we use **parameterized queries** or **prepared statements**. This keeps the code (SQL structure) completely separate from the data (user input). 

What specific aspect of SQL Injection are we working through on your current lab? Tell me what you think our first validation step should be!`;
  }
  
  if (normalized.includes("xss") || normalized.includes("cross") || normalized.includes("scripting")) {
    return `[Local Security Node Offline Backup Activated]

Excellent query! Cross-Site Scripting (XSS) is a very dangerous vulnerability where attackers inject malicious client-side scripts (usually JavaScript) into otherwise trusted websites.

There are three major types of XSS:
1. **Stored XSS**: The payload is stored permanently in a database (like a bad comment) and runs whenever anyone views the page.
2. **Reflected XSS**: The script is part of a malicious link and is immediately bounced back to the victim.
3. **DOM-based XSS**: The payload executes purely in the browser by changing the local page structure (DOM) without even hitting the database.

The gold standard of defense is **context-aware output encoding** and setting a robust **Content Security Policy (CSP)**. 

Are you currently auditing front-end React components or examining browser console logs for cookies? Let me know how I can guide your next step.`;
  }

  return `[Local Security Node Offline Backup Activated]

Welcome, Cadet! The central AI Core is currently undergoing scheduled defense simulations or is experiencing high demand, so I have activated my localized emergency tutor module.

My cybersecurity database remains 100% online! I can guide you through securing APIs, configuring firewalls, decoding cryptographic salts, or parameterizing database queries.

To keep our session moving forward:
1. What specific cybersecurity concept, lab, or challenge are you currently attempting to solve?
2. If you are stuck on a specific vulnerable code snippet, paste it here or tell me what error you are seeing!`;
}

function getFallbackQuiz(topic: string, level: string) {
  const normalized = topic.toLowerCase();
  if (normalized.includes("sql") || normalized.includes("injection")) {
    return [
      {
        id: "q1",
        type: "multiple-choice",
        question: "Which of the following is the most effective defense against SQL Injection?",
        options: [
          "Filtering out single quotes with regex",
          "Using prepared statements with parameterized queries",
          "Converting all input strings to hexadecimal format",
          "Using standard administrative database credentials"
        ],
        correctAnswer: "Using prepared statements with parameterized queries",
        hint: "This pre-compiles the SQL command so inputs are treated strictly as data parameters.",
        explanation: "Prepared statements ensure that the database treats user input strictly as parameters, never executable code, rendering injection payloads harmless."
      },
      {
        id: "q2",
        type: "fill-in-blanks",
        question: "In SQL Injection, attackers often append 'OR ___ = 1' to bypass password validations.",
        options: [],
        correctAnswer: "1",
        hint: "The condition must evaluate to true.",
        explanation: "Appending 'OR 1=1' forces the logic statement to evaluate to true, completely bypassing standard authentication queries."
      },
      {
        id: "q3",
        type: "multiple-choice",
        question: "What is a 'Blind' SQL Injection vulnerability?",
        options: [
          "An injection where database structure is fully hidden from the webpage layout",
          "An injection where database errors are printed directly to the console",
          "An injection that only works when the database is offline",
          "An injection targeting the browser cache"
        ],
        correctAnswer: "An injection where database structure is fully hidden from the webpage layout",
        hint: "The attacker must infer database contents using boolean queries or timing delays.",
        explanation: "In Blind SQLi, the page does not output data or error strings directly, so attackers must ask yes/no questions (Boolean) or trigger time delays (Time-based) to extract data."
      },
      {
        id: "q4",
        type: "multiple-choice",
        question: "Which database permission scheme mitigates SQL Injection impact?",
        options: [
          "Principle of Least Privilege (Read-only for normal queries)",
          "Allowing all application requests root/DB_Owner privileges",
          "Disabling database indexes completely",
          "Permitting public network connections to Port 3306"
        ],
        correctAnswer: "Principle of Least Privilege (Read-only for normal queries)",
        hint: "Restricting what the web server's database user can execute limits potential damage.",
        explanation: "By assigning the database user only the minimum required privileges (e.g., SELECT on a specific table), an attacker cannot drop tables or execute system commands even if injection is successful."
      }
    ];
  } else if (normalized.includes("xss") || normalized.includes("cross") || normalized.includes("scripting")) {
    return [
      {
        id: "q1",
        type: "multiple-choice",
        question: "Which type of XSS persists the malicious script inside a database and executes when other users view it?",
        options: [
          "Reflected XSS",
          "Stored XSS (Persistent XSS)",
          "DOM-based XSS",
          "Self-XSS"
        ],
        correctAnswer: "Stored XSS (Persistent XSS)",
        hint: "The payload is saved on the target server database.",
        explanation: "Stored XSS occurs when a malicious script is saved in the database (e.g. comments, profile names) and served to other users later, making it highly damaging."
      },
      {
        id: "q2",
        type: "fill-in-blanks",
        question: "To prevent XSS, all user input must be sanitized and HTML-_____ before rendering in the browser.",
        options: [],
        correctAnswer: "encoded",
        hint: "Converting characters like '<' and '>' to harmless entities.",
        explanation: "HTML Encoding converts characters like '<' and '>' into safe HTML entities like '&lt;' and '&gt;', preventing browsers from interpreting them as executable tags."
      },
      {
        id: "q3",
        type: "multiple-choice",
        question: "What HTTP response header can drastically mitigate the impact of XSS attacks?",
        options: [
          "Content-Security-Policy (CSP)",
          "Access-Control-Allow-Origin",
          "X-Frame-Options",
          "Cache-Control"
        ],
        correctAnswer: "Content-Security-Policy (CSP)",
        hint: "Allows administrators to whitelist trusted script sources and disable inline execution.",
        explanation: "A robust Content-Security-Policy restricts script execution to safe, pre-approved domains and blocks unauthorized inline scripts or cookie exfiltration."
      },
      {
        id: "q4",
        type: "multiple-choice",
        question: "Which cookie attribute prevents client-side scripts from reading session tokens via document.cookie?",
        options: [
          "HttpOnly",
          "Secure",
          "SameSite=Strict",
          "Max-Age"
        ],
        correctAnswer: "HttpOnly",
        hint: "Removes cookie access from JavaScript completely.",
        explanation: "The HttpOnly cookie flag tells the browser that the cookie is strictly for HTTP requests, protecting it from cookie theft via malicious scripts (XSS)."
      }
    ];
  } else {
    // Default general cybersecurity fallback quiz
    return [
      {
        id: "q1",
        type: "multiple-choice",
        question: "Which security concept dictates that users/systems should only have access to information needed to perform their job?",
        options: [
          "Least Privilege",
          "Defense in Depth",
          "Separation of Duties",
          "Kerckhoffs's Principle"
        ],
        correctAnswer: "Least Privilege",
        hint: "Keep access scopes minimal.",
        explanation: "The Principle of Least Privilege limits user rights to the absolute minimum necessary for their tasks, reducing lateral damage in case of breach."
      },
      {
        id: "q2",
        type: "fill-in-blanks",
        question: "Multi-Factor Authentication (MFA) requires something you know, something you have, or something you ___.",
        options: [],
        correctAnswer: "are",
        hint: "Relates to biometrics like fingerprints or iris scans.",
        explanation: "The three classic MFA factors are 'something you know' (password), 'something you have' (token), and 'something you are' (biometrics)."
      },
      {
        id: "q3",
        type: "multiple-choice",
        question: "What does salt do in cryptographic password hashing?",
        options: [
          "Appends a unique random string to the password before hashing",
          "Enables the database to recover forgotten plaintext passwords",
          "Speeds up the hashing computation time",
          "Encrypts the user's password with a public key"
        ],
        correctAnswer: "Appends a unique random string to the password before hashing",
        hint: "Prevents attackers from using pre-computed Rainbow Tables.",
        explanation: "A unique salt ensures that two users with identical passwords will end up with entirely different hashes, rendering pre-computed dictionary/rainbow attacks useless."
      },
      {
        id: "q4",
        type: "multiple-choice",
        question: "What is the primary objective of a 'Man-in-the-Middle' (MitM) attack?",
        options: [
          "Intercepting or modifying communications between two parties",
          "Flooding a server with traffic to cause a Denial of Service",
          "Cracking password files using high-powered graphics cards",
          "Spoofing DNS query replies inside local routers"
        ],
        correctAnswer: "Intercepting or modifying communications between two parties",
        hint: "Positioning the attack vector between the client and the server.",
        explanation: "In a MitM attack, the adversary positions themselves actively between a target client and a server, allowing them to secretly eavesdrop or tamper with secure traffic."
      }
    ];
  }
}

function getFallbackFlashcards(topic: string) {
  const normalized = topic.toLowerCase();
  if (normalized.includes("sql") || normalized.includes("injection")) {
    return [
      { question: "SQL Injection (SQLi)", answer: "A code injection vulnerability where user inputs are concatenated directly into SQL queries, letting attackers execute arbitrary SQL statements." },
      { question: "Prepared Statements", answer: "A security measure where SQL queries are compiled beforehand. User inputs are treated purely as literal data parameters, never executable code." },
      { question: "Principle of Least Privilege", answer: "Restricting database user accounts so they can only run specific commands (e.g. SELECT/INSERT) and never perform administrative actions (e.g. DROP, ALTER)." },
      { question: "Second-Order SQLi", answer: "An injection where the payload is safely stored in the database first, but later retrieved and executed in a vulnerable query elsewhere in the app." },
      { question: "Blind SQLi", answer: "An exploit vector where the target app does not output SQL errors or data directly. Attackers infer values using boolean (true/false responses) or time delays." }
    ];
  } else if (normalized.includes("xss") || normalized.includes("cross")) {
    return [
      { question: "Cross-Site Scripting (XSS)", answer: "Vulnerability where an attacker injects malicious JavaScript into a trusted website, executing the payload inside unsuspecting users' browsers." },
      { question: "Stored XSS", answer: "Malicious scripts are permanently saved inside the target server database and delivered to users viewing the infected page later." },
      { question: "Reflected XSS", answer: "An injection where a script payload is embedded in a request URL or parameter and immediately bounced back into the browser's response." },
      { question: "DOM-based XSS", answer: "Client-side scripting vulnerability where malicious inputs modify the DOM environment directly without ever touching the server." },
      { question: "HttpOnly Flag", answer: "A cookie attribute that blocks client-side JavaScript from accessing cookies (document.cookie), drastically reducing XSS session hijacking." }
    ];
  } else {
    return [
      { question: "Defense in Depth", answer: "A security strategy employing multiple layers of independent controls to protect resources, so if one layer fails, others still defend." },
      { question: "Symmetric vs Asymmetric Encryption", answer: "Symmetric uses the SAME key for encryption/decryption (fast, e.g., AES). Asymmetric uses a PUBLIC key to encrypt and a PRIVATE key to decrypt (secure key exchange, e.g., RSA)." },
      { question: "Salting", answer: "Adding unique random characters to passwords prior to hashing to ensure identical passwords have unique hashes and break Rainbow Tables." },
      { question: "JWT (JSON Web Token)", answer: "A compact URL-safe container for securely transmitting JSON claims, digitally signed to guarantee integrity and authenticity." },
      { question: "SameSite Cookie Attribute", answer: "Prevents browsers from sending cookies along with cross-site requests, mitigating Cross-Site Request Forgery (CSRF) exploits." }
    ];
  }
}

function getFallbackExercise(topic: string, level: string) {
  const normalized = topic.toLowerCase();
  if (normalized.includes("sql") || normalized.includes("injection")) {
    return {
      scenario: "A login checkpoint is authenticating users via standard database lookup. A security audit shows the inputs are concatenated directly into the database engine command string.",
      codeSnippet: `// VULNERABLE EXPRESS API ENDPOINT\napp.post('/api/auth', async (req, res) => {\n  const { username, password } = req.body;\n  const query = \`SELECT * FROM users WHERE user = '\${username}' AND pass = '\${password}'\`;\n  db.query(query, (err, result) => {\n    if (result.length > 0) res.json({ loggedIn: true });\n    else res.status(401).json({ error: "Invalid credentials" });\n  });\n});`,
      instructions: "Inspect the database query on line 4. An attacker inputs \"admin' OR '1'='1\" into the username field. Determine how to resolve this vulnerability permanently.",
      validationQuestion: "Which implementation correctly patches this SQL Injection vulnerability?",
      options: [
        "Use regex to remove single quotes: username.replace(/'/g, '')",
        "Implement a prepared statement with parameterized input placeholders",
        "Encrypt the database connection using TLS",
        "Hash the input username with SHA-256 before running the query"
      ],
      correctAnswer: "Implement a prepared statement with parameterized input placeholders",
      hint: "We want the database query planner to compile the query outline ahead of time, treating any inputs strictly as parameters.",
      explanation: "Using parameterized queries (prepared statements) ensures that user inputs are never parsed as database statements, effectively neutralizing input payloads."
    };
  } else if (normalized.includes("xss") || normalized.includes("cross")) {
    return {
      scenario: "A comments board allows user feedback and outputs it directly to the dashboard layout without any sanitation or escaping.",
      codeSnippet: `// VULNERABLE REACT COMPONENT\nfunction CommentBox({ commentText }) {\n  return (\n    <div className="comment-card">\n      <p dangerouslySetInnerHTML={{ __html: commentText }} />\n    </div>\n  );\n}`,
      instructions: "Analyze the dangerouslySetInnerHTML usage. This directly inserts raw input into the browser DOM. Patch the script insertion vector.",
      validationQuestion: "What is the safest way to render user feedback comments in React?",
      options: [
        "Render via standard curly brackets: <p>{commentText}</p>",
        "Convert commentText to uppercase prior to rendering",
        "Filter scripts using regex: commentText.replace(/<script>/g, '')",
        "Disable document.cookie on the browser"
      ],
      correctAnswer: "Render via standard curly brackets: <p>{commentText}</p>",
      hint: "Standard JSX tags automatically escape values, treating them strictly as plaintext.",
      explanation: "Using standard curly braces {commentText} causes React to escape all HTML characters, treating them as safe, static text rather than executable elements."
    };
  } else {
    return {
      scenario: "An authentication token is generated on login using a JSON Web Token (JWT) library. However, the signature verification uses the unsafe algorithm header.",
      codeSnippet: `// VULNERABLE JWT VALIDATION\napp.get('/api/secure-profile', (req, res) => {\n  const token = req.headers.authorization?.split(' ')[1];\n  // Decodes without verifying algorithm integrity\n  const decoded = jwt.decode(token, { complete: true });\n  if (decoded.header.alg === 'none') {\n    res.json({ authorized: true, user: decoded.payload.user });\n  } else {\n    jwt.verify(token, SECRET_KEY, ...);\n  }\n});`,
      instructions: "An attacker changes the JWT header's 'alg' parameter to 'none' and submits an unsigned token, bypassing the authentication checkpoint.",
      validationQuestion: "How should the backend secure JWT token signature verification?",
      options: [
        "Explicitly disallow 'none' algorithms and rely on standard verify methods with a fixed, strong secret.",
        "Change JWT token expiration to 5 seconds",
        "Perform MD5 check on the JWT header",
        "Encrypt the JWT using client-side keys"
      ],
      correctAnswer: "Explicitly disallow 'none' algorithms and rely on standard verify methods with a fixed, strong secret.",
      hint: "Never trust algorithm fields specified inside headers of incoming tokens without strict constraints.",
      explanation: "Standard verification libraries should always be configured with a strict whitelist of cryptographically strong algorithms (e.g., HS256, RS256) and reject unsigned inputs."
    };
  }
}

function getFallbackAnalysis(completedLessons: string[], mistakesCount: number, currentLevel: number) {
  const allPossibleTopics = [
    "SQL Injection & Parameterization",
    "Cross-Site Scripting (XSS) Prevention",
    "Broken Authentication & JWT Safety",
    "Command Injection Mitigation",
    "CSRF Defense & SameSite Cookies",
    "Security Headers (CSP, HSTS)",
    "Rate Limiting & Brute Force Prevention"
  ];

  const mastered = completedLessons.length > 0 
    ? completedLessons.map(id => id.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()))
    : ["Basic Web Security Concepts"];

  const weak = allPossibleTopics.filter(t => !mastered.some(m => m.toLowerCase().includes(t.toLowerCase().split(' ')[0])));
  if (weak.length === 0) {
    weak.push("Advanced Cryptographic Salting", "API Defense Hardening");
  }

  const recommendations = [
    {
      nodeId: "sql_mitigation",
      title: "Parameterized Queries Workshop",
      reason: "To consolidate your secure database driver implementations."
    },
    {
      nodeId: "xss_sanitize",
      title: "Context-Aware HTML Escaping",
      reason: "To eliminate DOM-based cross-site injection vectors."
    },
    {
      nodeId: "jwt_best_practices",
      title: "Cryptographic JWT Signing",
      reason: "To secure session tokens against signature tampering attacks."
    }
  ];

  return {
    weakTopics: weak.slice(0, 3),
    masteredTopics: mastered.slice(0, 3),
    focusAreas: ["Defensive Secure Coding", "OWASP Top 10 Hardening", "Input Validation and Escaping"],
    recommendations: recommendations.slice(0, 3),
    adaptiveLevelDescription: `[Localized Backup Auditor Engine Active] Analyzing progress profile telemetry for a Level ${currentLevel} Cadet. You have secured ${completedLessons.length} modules, with ${mistakesCount} warnings logged. Focus on sanitization frameworks and cryptographic validation parameters to build highly resilient application layers.`
  };
}

// ------------------ API ROUTES ------------------

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mode: process.env.NODE_ENV || "development" });
});

// AI Tutor Chat Endpoint
app.post("/api/tutor/chat", async (req, res) => {
  const { message, history = [], context = {} } = req.body;
  if (!message) {
    return res.status(400).json({ error: "Message is required" });
  }

  try {
    const ai = getAIClient();

    // Prepare systemic instruction tailored to cybersecurity tutoring
    const systemInstruction = `You are "CyberCore Shield AI", an expert interactive cybersecurity tutor.
Your core teaching philosophy is pedagogical guidance:
1. NEVER reveal the exact answers, flags, passwords, or copy-paste code patches directly.
2. If the user asks for the solution or says they are stuck, ask guiding questions and provide incremental hints instead.
3. Keep the user engaged. Ask them what they think the next step should be, or to explain their current theory.
4. Adapt to their skill level. For beginners, use simple analogies (e.g., mailboxes, secure locks). For advanced users, use precise technical terms (e.g., token signature headers, SQL parameterized placeholders).
5. Align completely with the provided context (Active Lesson, Lab, CTF, or User Profile).
6. Be highly encouraging, witty, and write in a professional yet friendly "terminal cyberpunk" coach style.

Current User Context:
${JSON.stringify(context, null, 2)}`;

    // Reconstruct conversation messages for Gemini SDK
    // @google/genai uses { role: "user" | "model", parts: [{ text: "..." }] } format
    const contents = [];
    for (const msg of history) {
      contents.push({
        role: msg.sender === "user" ? "user" : "model",
        parts: [{ text: msg.text }],
      });
    }

    // Append the current message
    contents.push({
      role: "user",
      parts: [{ text: message }],
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.log("Central AI Service status: Offline mode. Utilizing regional offline matrix solver.");
    const reply = getFallbackChat(message, history, context);
    res.json({ reply });
  }
});

// AI Quiz Generator Endpoint
app.post("/api/tutor/quiz", async (req, res) => {
  const { topic, level = "Intermediate" } = req.body;
  if (!topic) {
    return res.status(400).json({ error: "Topic is required" });
  }

  try {
    const ai = getAIClient();

    const prompt = `Generate a high-quality cybersecurity quiz consisting of exactly 4 challenging questions on the topic: "${topic}".
Skill Level: ${level}.
Provide a mix of multiple-choice and fill-in-the-blanks style questions. Make sure the options for multiple-choice are highly plausible, and explanations are pedagogically insightful.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are an elite cyber certification exam writer (e.g. Security+, OSCP). Output a strict JSON array of quiz objects.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          description: "List of quiz questions",
          items: {
            type: Type.OBJECT,
            required: ["id", "type", "question", "options", "correctAnswer", "hint", "explanation"],
            properties: {
              id: { type: Type.STRING, description: "Unique string id (e.g. q1, q2)" },
              type: { type: Type.STRING, description: "Must be either 'multiple-choice' or 'fill-in-blanks'" },
              question: { type: Type.STRING, description: "The quiz question itself." },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "List of options if multiple-choice. Empty list for fill-in-blanks."
              },
              correctAnswer: { type: Type.STRING, description: "The precise correct answer (e.g., matching one of the options or the exact word for fill-in-blanks)." },
              hint: { type: Type.STRING, description: "A subtle hint that helps the user without giving it away." },
              explanation: { type: Type.STRING, description: "A detailed explanation of why the answer is correct and why other options are secure/insecure." }
            }
          }
        }
      }
    });

    const quizData = JSON.parse(response.text || "[]");
    res.json({ quiz: quizData });
  } catch (error: any) {
    console.log("Central AI Service status: Offline mode. Utilizing regional offline matrix solver.");
    const quizData = getFallbackQuiz(topic, level);
    res.json({ quiz: quizData });
  }
});

// AI Flashcards Generator Endpoint
app.post("/api/tutor/flashcards", async (req, res) => {
  const { topic } = req.body;
  if (!topic) {
    return res.status(400).json({ error: "Topic is required" });
  }

  try {
    const ai = getAIClient();

    const prompt = `Generate exactly 5 highly educational flashcards summarizing core terms, defense concepts, or security configurations for: "${topic}".`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are a cybersecurity flashcard generator. Output a strict JSON array of flashcard objects.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          description: "List of flashcards",
          items: {
            type: Type.OBJECT,
            required: ["question", "answer"],
            properties: {
              question: { type: Type.STRING, description: "The concept, question, or acronym on the front of the flashcard." },
              answer: { type: Type.STRING, description: "The concise, clear explanation or configuration example on the back." }
            }
          }
        }
      }
    });

    const flashcards = JSON.parse(response.text || "[]");
    res.json({ flashcards });
  } catch (error: any) {
    console.log("Central AI Service status: Offline mode. Utilizing regional offline matrix solver.");
    const flashcards = getFallbackFlashcards(topic);
    res.json({ flashcards });
  }
});

// AI Practice Exercise Generator Endpoint
app.post("/api/tutor/exercise", async (req, res) => {
  const { topic, level = "Intermediate" } = req.body;
  if (!topic) {
    return res.status(400).json({ error: "Topic is required" });
  }

  try {
    const ai = getAIClient();

    const prompt = `Generate an interactive code audit or configuration review practice exercise for topic: "${topic}".
Difficulty: ${level}.
Provide a scenario, a block of code (either vulnerable or misconfigured), instructions, and validation details.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are an elite training course designer. Provide a code review challenge. Output a strict JSON object.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["scenario", "codeSnippet", "instructions", "validationQuestion", "options", "correctAnswer", "hint", "explanation"],
          properties: {
            scenario: { type: Type.STRING, description: "The background story and context of the vulnerable system." },
            codeSnippet: { type: Type.STRING, description: "The vulnerable block of code or config file." },
            instructions: { type: Type.STRING, description: "What the user needs to analyze or look for." },
            validationQuestion: { type: Type.STRING, description: "A question asking the user to identify the vulnerability or name the correct fix." },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "4 multiple-choice options for validation."
            },
            correctAnswer: { type: Type.STRING, description: "The precise option matching the correct response." },
            hint: { type: Type.STRING, description: "A helpful pedagogical hint." },
            explanation: { type: Type.STRING, description: "A detailed breakdown of the exploit vector and how the secure version mitigates it." }
          }
        }
      }
    });

    const exercise = JSON.parse(response.text || "{}");
    res.json({ exercise });
  } catch (error: any) {
    console.log("Central AI Service status: Offline mode. Utilizing regional offline matrix solver.");
    const exercise = getFallbackExercise(topic, level);
    res.json({ exercise });
  }
});

// AI Learning History & Weak Topics Analyzer
app.post("/api/tutor/analyze", async (req, res) => {
  const { completedLessons = [], completedChallenges = [], mistakesCount = 0, currentLevel = 1 } = req.body;

  try {
    const ai = getAIClient();

    const prompt = `Based on the following user status:
- Current Tier Level: ${currentLevel}
- Completed Lesson Node IDs: ${JSON.stringify(completedLessons)}
- Completed Quiz/Challenge IDs: ${JSON.stringify(completedChallenges)}
- Mistakes Registered in current session: ${mistakesCount}

Perform an AI analysis of the user's progress. Highlight weak topics, suggest key concepts to focus on, and list specifically recommended lesson nodes to review (from World 1-10 paths).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are an AI cyber learning auditor. Analyze the user's progress telemetry and output a detailed profile in JSON.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["weakTopics", "masteredTopics", "focusAreas", "recommendations", "adaptiveLevelDescription"],
          properties: {
            weakTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Concepts the user might be struggling with (e.g., Cryptographic Salting mechanisms, HTTP SameSite directives)."
            },
            masteredTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Concepts the user has secured based on completed nodes."
            },
            focusAreas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Core technical areas to focus on next (e.g. Secure REST APIs, Container isolation)."
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  nodeId: { type: Type.STRING, description: "The estimated Lesson ID or Lab ID recommended (e.g., 'l4', 'l5', 'xss')." },
                  title: { type: Type.STRING, description: "The title of the recommended review node." },
                  reason: { type: Type.STRING, description: "Why this review node will harden their cognitive armor." }
                }
              },
              description: "3 highly tailored recommended nodes to review."
            },
            adaptiveLevelDescription: {
              type: Type.STRING,
              description: "A summary explaining their current security posture, technical mastery tier, and how the tutor is adapting challenges for them."
            }
          }
        }
      }
    });

    const analysis = JSON.parse(response.text || "{}");
    res.json({ analysis });
  } catch (error: any) {
    console.log("Central AI Service status: Offline mode. Utilizing regional offline matrix solver.");
    const analysis = getFallbackAnalysis(completedLessons, mistakesCount, currentLevel);
    res.json({ analysis });
  }
});

// ------------------ FRONTEND & ASSET SERVING ------------------

async function initializeServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Loading Vite Dev Server Middlewares...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Serving static files from dist...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[CyberForge Server] Operational on http://localhost:${PORT}`);
  });
}

initializeServer().catch((err) => {
  console.error("Server Initialization Failed:", err);
});
