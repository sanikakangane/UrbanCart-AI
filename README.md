# UrbanCart AI 🛒
### AI-Powered Customer Review Intelligence & Complaint Analysis System

**Understand customer complaints. Discover patterns. Make better business decisions.**

UrbanCart AI is an AI-powered business intelligence application designed to help e-commerce businesses analyse customer reviews, identify recurring complaint patterns, understand the relationship between return reasons and negative ratings, and generate appropriate customer support reply drafts.

The project focuses on transforming unstructured customer feedback into structured, actionable insights using Machine Learning concepts, Generative AI, and Prompt Engineering.

---

## 🎯 1. Project Overview

E-commerce businesses receive large volumes of customer reviews every month. Manually analysing these reviews makes it difficult to identify recurring issues, understand customer dissatisfaction, and determine which problems contribute to poor ratings.

UrbanCart AI addresses this challenge through an AI-assisted review analysis workflow.

**Core Business Question:**

> Which return reasons drive 1-star reviews, and how do they differ by category?

The prototype focuses on two e-commerce categories:

- Fashion
- Footwear

The application analyses customer feedback to help review and support teams understand complaint trends and make informed decisions.

---

## ✨ 2. Key Features

### Dashboard
- Overview of customer review data.
- Rating distribution and review statistics.
- Fashion and Footwear category comparison.
- Complaint reason summaries.
- AI analysis pipeline status.

### Customer Reviews
- View and explore customer reviews.
- Search and filter review records.
- Examine customer ratings and feedback.
- Compare supplied and AI-predicted complaint reasons.

### AI Analysis
- Review cleaning and anonymisation.
- AI-powered complaint classification.
- Structured information extraction.
- Independent verification of classification counts.
- Identification and ranking of major complaint patterns.

### Reply Assistant
- Generate AI-assisted customer support reply drafts.
- Use customer review context to prepare relevant responses.
- Allow human review before sending replies.
- Avoid making unsupported refund promises.

### Prompt & Evaluation
- Structured prompt engineering using six components:
  - Role
  - Context
  - Task
  - Constraints
  - Examples
  - Format
- Reusable prompt templates.
- JSON-based structured output.
- Prompt testing and evaluation.
- Model comparison and consistency analysis.
- Responsible AI documentation.

---

## ⚙️ 3. AI Analysis Workflow

UrbanCart AI follows a four-stage analysis pipeline.

| Stage | Process | Purpose |
|---|---|---|
| 01 | Clean & Anonymise | Prepare review data and protect personal information. |
| 02 | Classify & Extract | Identify complaint categories and extract relevant information using AI. |
| 03 | Verify | Independently check classification counts and results. |
| 04 | Analyse & Rank | Identify major complaint reasons and generate actionable insights. |

The workflow is designed to improve the reliability, clarity, and usefulness of customer review analysis.

---

## 🧠 4. Prompt Engineering Approach

Prompt Engineering is a central part of UrbanCart AI.

The application uses a structured prompting approach to guide the AI model towards consistent, relevant, and machine-readable outputs.

Each prompt is organised into six components:

| Component | Description |
|---|---|
| Role | Defines the AI's responsibilities. |
| Context | Provides the business scenario and relevant information. |
| Task | Specifies what the AI must perform. |
| Constraints | Defines rules, limitations, and prohibited outputs. |
| Examples | Demonstrates the expected behaviour. |
| Format | Specifies the required output structure. |

Structured JSON outputs help the application process AI-generated classifications and extracted information.

---

## 🛡️ 5. Responsible AI

UrbanCart AI incorporates responsible AI principles throughout its workflow.

- **Privacy:** Personal information should be anonymised before external AI processing.
- **Human Oversight:** AI-generated classifications and reply drafts should be reviewed by humans.
- **Bias Awareness:** Complaint classification should be evaluated across different product categories.
- **Transparency:** AI-assisted outputs should be distinguishable from original customer feedback.
- **Reliability:** AI-generated results should be independently checked wherever possible.
- **Safe Responses:** Reply drafts must not make unsupported commitments, including refund promises.

---

## 🛠️ 6. Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend application |
| TypeScript / TSX | Application entry point and supporting code |
| JavaScript / JSX | UI components and application logic |
| Vite | Development server and build tooling |
| Tailwind CSS | Styling |
| Node.js | Backend runtime |
| Express.js | Backend API |
| Google Gemini API | AI-powered review analysis and reply generation |
| Lucide React | Interface icons |

---

## 📁 7. Project Structure

```text
urbancart-ai/
│
├── public/
│
├── server/
│   ├── data/
│   └── ml/
│
├── src/
│   ├── components/
│   ├── data/
│   ├── utils/
│   ├── App.jsx
│   ├── main.tsx
│   └── index.css
│
├── .aistudio/
├── .env.example
├── .gitignore
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

---

## 🚀 8. Getting Started

Follow these steps to run UrbanCart AI locally.

### Prerequisites

- Node.js
- npm
- Google Gemini API key

### Step 1: Clone the Repository

```bash
git clone https://github.com/sanikakangane/UrbanCart-AI.git
```

### Step 2: Navigate to the Project

```bash
cd UrbanCart-AI
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Configure Environment Variables

Create a `.env` file in the project's root directory.

Add your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Replace `your_gemini_api_key` with your own API key.

You can generate an API key through [Google AI Studio](https://aistudio.google.com/apikey).

**Important:** Keep your `.env` file private. Never upload API keys or other secrets to GitHub.

### Step 5: Start the Development Server

```bash
npm run dev
```

### Step 6: Open the Application

Visit:

```text
http://localhost:3000
```

The application should now be available locally.

---

## 📊 9. Testing & Evaluation

The project incorporates an evaluation approach to assess AI-generated outputs and prompt reliability.

The case study evaluation activities include:

- Manual verification of review classifications.
- Testing AI outputs against predefined test cases.
- Repeated prompt execution to examine consistency.
- Comparison of fast-response and reasoning-oriented models.
- Identification of incorrect, partially correct, and unverifiable outputs.
- Evaluation of responsible AI considerations.

Evaluation results should be interpreted using the actual recorded test evidence.

---

## 🎓 10. Project Information

| Detail | Information |
|---|---|
| Project Name | UrbanCart AI |
| Project Type | AI & Prompt Engineering Case Study |
| Case Study Number | 62 |
| Domain | E-commerce / Business Intelligence |
| Application Type | AI-Powered Review Analysis |
| AI Integration | Google Gemini API |

---

## 🔮 11. Project Objective

The primary objective of UrbanCart AI is to demonstrate how Artificial Intelligence and structured Prompt Engineering can help businesses understand customer feedback more efficiently.

By converting customer reviews into organised information and actionable insights, the application demonstrates the potential of AI-assisted business intelligence in e-commerce.

---

## 👩‍💻 Author

**Sanika Kangane**

B.Tech – Computer Science and Engineering

ITM Skills University

---

*UrbanCart AI — Turning customer feedback into business intelligence.*