import os
import uuid
from typing import Optional, List, Dict, Any
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Header
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

# Load .env file at the very start
load_dotenv()

# Import Groq parser and analyst modules
from app.parser import (
    extract_text_from_pdf,
    parse_csv_to_dataframe,
    clean_statement_text,
    parse_statement_with_groq,
    get_groq_client,
    ParsedStatement
)
from app.ai_analyst import (
    analyze_transactions,
    answer_statement_query,
    StatementSummary
)

app = FastAPI(
    title="SmartSpend AI - Personal Finance Insight Tool",
    description="Parses Indian bank/UPI statements and flags unusual spending with Groq Llama 3.3",
    version="1.0.0"
)

# Enable CORS for local Vite React development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global in-memory session data store (schema: { session_id: { "transactions": List[Transaction], "summary": StatementSummary } })
SESSION_STORE: Dict[str, Dict[str, Any]] = {}

class ChatRequest(BaseModel):
    query: str

@app.post("/api/upload")
async def upload_statement(
    file: UploadFile = File(...),
    password: Optional[str] = Form(None)
):
    """
    Receives PDF or CSV statements, extracts contents, 
    and uses Groq to structure them into standard transactions.
    """
    filename = file.filename.lower()
    file_bytes = await file.read()
    
    # Check if Groq API Key is set
    if not os.environ.get("GROQ_API_KEY") or os.environ.get("GROQ_API_KEY") == "your_groq_api_key_here":
        raise HTTPException(
            status_code=500,
            detail="GROQ_API_KEY is not configured. Please set the key in the .env file to enable parsing."
        )

    try:
        raw_text = ""
        # 1. Extract raw data
        if filename.endswith(".pdf"):
            raw_text = extract_text_from_pdf(file_bytes, password=password)
        elif filename.endswith(".csv"):
            df = parse_csv_to_dataframe(file_bytes)
            raw_text = df.to_string(index=False)
        elif filename.endswith(".txt"):
            raw_text = file_bytes.decode("utf-8", errors="ignore")
        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported file format. Please upload PDF, CSV, or TXT statements."
            )
        
        # 2. Clean text to conserve tokens
        cleaned_text = clean_statement_text(raw_text)
        
        # 3. Use Groq to parse into structured JSON
        client = get_groq_client()
        parsed_statement = parse_statement_with_groq(cleaned_text, client)
        
        # 4. Generate unique session ID to store transactions
        session_id = str(uuid.uuid4())
        SESSION_STORE[session_id] = {
            "transactions": parsed_statement.transactions,
            "metadata": {
                "account_holder": parsed_statement.account_holder,
                "bank_name": parsed_statement.bank_name,
                "start_date": parsed_statement.start_date,
                "end_date": parsed_statement.end_date
            },
            "summary": None
        }
        
        return {
            "session_id": session_id,
            "metadata": SESSION_STORE[session_id]["metadata"],
            "transactions_count": len(parsed_statement.transactions),
            "transactions": parsed_statement.transactions
        }
        
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")

@app.get("/api/analysis")
async def get_analysis(x_session_id: str = Header(..., alias="X-Session-ID")):
    """
    Analyzes the transaction history for the session using Groq.
    """
    if x_session_id not in SESSION_STORE:
        raise HTTPException(status_code=404, detail="Session expired or not found. Please upload the statement again.")
    
    session_data = SESSION_STORE[x_session_id]
    transactions = session_data["transactions"]
    
    if not transactions:
        raise HTTPException(status_code=400, detail="No transactions found in this statement.")
        
    try:
        # Cache summary within session to avoid double API queries
        if session_data["summary"] is None:
            client = get_groq_client()
            summary = analyze_transactions(transactions, client)
            session_data["summary"] = summary
        
        return session_data["summary"]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating AI insights: {str(e)}")

@app.post("/api/chat")
async def chat_with_statement(
    request: ChatRequest,
    x_session_id: str = Header(..., alias="X-Session-ID")
):
    """
    Endpoint to answer natural language questions about the statement.
    """
    if x_session_id not in SESSION_STORE:
        raise HTTPException(status_code=404, detail="Session expired or not found. Please upload the statement again.")
    
    session_data = SESSION_STORE[x_session_id]
    transactions = session_data["transactions"]
    
    try:
        client = get_groq_client()
        answer = answer_statement_query(transactions, request.query, client)
        return {"response": answer}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing AI query: {str(e)}")

# Serve frontend build in production
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIST = os.path.join(os.path.dirname(BASE_DIR), "frontend", "dist")

if os.path.exists(FRONTEND_DIST):
    # Mount build asset folders
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="assets")
    
    @app.get("/{rest_of_path:path}")
    async def serve_react(rest_of_path: str):
        # Fallthrough to API if needed, otherwise return index.html
        if rest_of_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))
else:
    @app.get("/")
    async def root_fallback():
        return {
            "status": "online",
            "message": "FastAPI is running! React Vite dev server is on port 5173. Static build not found.",
            "instructions": "In local development, access port 5173. In production, run 'npm run build' inside the frontend directory."
        }
