# SmartSpend AI ☕💳
### AI-Powered Indian Personal Finance Insights & Statement Parser (Groq + React.js Edition)

**SmartSpend AI** is a resume-ready personal finance visualizer designed specifically for the Indian audience. It extracts transaction information from messy PDF/CSV bank or UPI statements (HDFC, ICICI, SBI, GPay, Paytm) and uses **Groq Llama 3.3** to structure and analyze spending habits. 

The application features a modern **React.js** single-page application (SPA) built with **Vite** and styled with a gorgeous **glassmorphic dark UI**. It includes interactive metrics, category breakdown charts, outlier alerts, relatable "Desi Parent" critiques (witty commentary on tea and dining spending), and a floating chatbot to query transaction history.

---

## Key Features

1. **AI-Native PDF Parsing**: Extracts text via `pdfplumber` and structures unstructured bank statements into strict JSON schemas with Groq, avoiding fragile regex patterns.
2. **Indian Budgeting Context**:
   - **Chai Counter**: Grouping and summing small transaction amounts under ₹100 for snacks and tea tapris.
   - **Desi Spends**: Focuses on Swiggy/Zomato, quick-commerce apps (Zepto, Blinkit), and investment portfolios (Zerodha, Groww).
   - **Desi Parent Audit**: An AI auditor personality that reviews spends and generates witty, relatable remarks (e.g., Sharma ji ka beta comparisons).
3. **Outlier Detection**: Highlights late-night transfers, overlapping/forgotten subscriptions, and unusually large payments.
4. **Statement Chatbot**: Interactive Q&A chat where you can ask, *"How much did I transfer to Amit?"* or *"List all food transactions."*
5. **Modern Tech Stack**:
   - **Backend**: FastAPI, `pdfplumber`, `groq` client, and `python-dotenv`.
   - **Frontend**: React.js, Vite, Chart.js, Lucide Icons, and Vanilla glassmorphic styling tokens.
   - **Deployment**: Single container hosting both backend and React static assets, ready for serverless scaling on **Google Cloud Run**.

---

## Project Structure

```
├── app/
│   ├── main.py            # FastAPI Server & Production React static server
│   ├── parser.py          # pdfplumber Text Extractor & Groq Schema Parser
│   └── ai_analyst.py      # Groq Anomaly & Desi Insights Compiler
├── frontend/
│   ├── package.json       # Node package manager configurations
│   ├── vite.config.js     # Dev proxy configuration to port 8000
│   ├── index.html         # HTML entry point (Plus Jakarta Sans imports)
│   └── src/
│       ├── main.jsx       # React entry point
│       ├── index.css      # Glassmorphic CSS layout sheets
│       ├── App.jsx        # Main React container state controller
│       └── components/    # Reusable component files (Upload, Charts, Chat)
├── Dockerfile             # Multi-stage container setup (Node compilation -> Python serve)
├── deploy.sh              # Google Cloud Run deploy automation script
├── requirements.txt       # Python server dependencies
├── test_app.py            # Local schema and integration validation test
├── .env                   # Environment configurations file (Gitignored)
└── README.md              # Documentation
```

---

## Local Development Setup

### 1. Prerequisites
Ensure you have **Python 3.10+**, **Node.js (v18+)**, and a **Groq API Key** from [Groq Console](https://console.groq.com/).

### 2. Configure Environment variables
Create a `.env` file in the root directory and add your Groq key:
```env
# C:\Users\ALEX\.gemini\antigravity-ide\scratch\personal-finance-insight\.env
GROQ_API_KEY=your_groq_api_key_here
PORT=8000
```

### 3. Install Backend & Verify
```bash
# Set up virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# Install python requirements
pip install -r requirements.txt

# Run local schemas validation tests
python test_app.py
```

### 4. Install Frontend
Open a separate terminal, navigate to the `frontend/` directory, and install node packages:
```bash
cd frontend
npm install
```

### 5. Launch Development Servers
For live editing and reloading, start both servers in separate terminals:

* **Backend (Port 8000)**:
  ```bash
  .\venv\Scripts\Activate.ps1
  uvicorn app.main:app --reload
  ```
* **Frontend (Port 5173)**:
  ```bash
  cd frontend
  npm run dev
  ```
Open **[http://localhost:5173](http://localhost:5173)** to interact with your local development site (all API requests are automatically proxied to port 8000).

---

## Google Cloud Run Deployment Guide

### Step 1: Login & Configure GCP Project
```bash
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID
```

### Step 2: Store your API Key in Secret Manager
We mount the `GROQ_API_KEY` securely in Secret Manager so the container reads it at runtime:
```bash
echo -n "YOUR_GROQ_API_KEY" | gcloud secrets create GROQ_API_KEY --data-file=-
```

### Step 3: Run the Deploy Script
Open `deploy.sh`, configure your `PROJECT_ID="YOUR_GCP_PROJECT_ID"` variable, and run it:
```bash
# Run script:
./deploy.sh
```
The script will compile the React app, build the Docker image in Cloud Build, and deploy to Cloud Run, mounting the secret API key.
