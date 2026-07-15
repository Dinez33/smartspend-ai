import os
import re
import io
import json
import pandas as pd
import pdfplumber
from pdfminer.pdfdocument import PDFPasswordIncorrect, PDFEncryptionError
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from groq import Groq
from dotenv import load_dotenv

# Load local environment files
load_dotenv()

# Define Pydantic schema for structured output from Groq
class Transaction(BaseModel):
    date: str = Field(description="Transaction date in YYYY-MM-DD format. If year is missing or ambiguous, assume current year (2026) or infer it from statement context.")
    description: str = Field(description="Clean merchant name or transaction description. Retain key identifiers like UPI IDs, shop names, Swiggy, Zomato, etc., but remove long, cluttered reference numbers or transaction IDs.")
    amount: float = Field(description="Amount of the transaction in INR (must be positive).")
    type: str = Field(description="Type of transaction: 'debit' (money spent/outflow) or 'credit' (money received/inflow).")
    mode: str = Field(description="Mode of payment. Must be one of: 'UPI', 'Card', 'NetBanking', 'IMPS/NEFT', 'Cash/ATM', 'Salary', 'Investment', 'Other'.")
    category: str = Field(description="Standardized category guess. Must be one of: 'Food & Dining', 'Groceries', 'Rent & Accommodation', 'Utilities', 'Shopping', 'Travel & Commute', 'Entertainment', 'Salary/Income', 'Investment/Savings', 'Miscellaneous'.")
    balance: Optional[float] = Field(None, description="Running balance of the account after the transaction, if available in the text.")

class ParsedStatement(BaseModel):
    account_holder: Optional[str] = Field(description="Name of the account holder, if visible.")
    bank_name: Optional[str] = Field(description="Name of the bank or provider (e.g. HDFC, ICICI, SBI, GPay, Paytm) if visible.")
    start_date: Optional[str] = Field(description="Statement period start date in YYYY-MM-DD.")
    end_date: Optional[str] = Field(description="Statement period end date in YYYY-MM-DD.")
    opening_balance: Optional[float] = Field(None, description="Opening balance of the statement, if visible.")
    transactions: List[Transaction] = Field(description="List of all transactions found in chronological order.")

def get_groq_client() -> Groq:
    """Initialize Groq Client. It will look for GROQ_API_KEY environment variable."""
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY environment variable is not set in the active context.")
    return Groq(api_key=api_key)

def extract_text_from_pdf(file_bytes: bytes, password: Optional[str] = None) -> str:
    """
    Extract raw text from a PDF file bytes, handling optional passwords.
    Returns the concatenated text of all pages.
    Raises ValueError with a clear message if the PDF is password‑protected and no/incorrect password is supplied.
    """
    # Limit PDF size to prevent token overload (e.g., 5 MB)
    max_size_bytes = 5 * 1024 * 1024
    if len(file_bytes) > max_size_bytes:
        raise ValueError("PDF file is too large (exceeds 5 MB). Please provide a smaller file.")
    text_content = []
    file_like = io.BytesIO(file_bytes)
    try:
        with pdfplumber.open(file_like, password=password) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text_content.append(page_text)
    except Exception as e:
        # For any error while opening the PDF, assume it is due to missing or incorrect password
        raise ValueError("PDF is password protected or the provided password is incorrect or password not provided. Please supply a valid password.")

    return "\n\n--- Page Break ---\n\n".join(text_content)

def parse_csv_to_dataframe(file_bytes: bytes) -> pd.DataFrame:
    """
    Parses a CSV file bytes into a Pandas DataFrame.
    """
    file_like = io.BytesIO(file_bytes)
    # Try different encodings
    for encoding in ['utf-8', 'latin-1', 'cp1252']:
        try:
            df = pd.read_csv(file_like, encoding=encoding)
            # Reset stream position for safety
            file_like.seek(0)
            return df
        except Exception:
            file_like.seek(0)
            continue
    raise ValueError("Could not parse CSV file. Please ensure it's a valid CSV format.")

def clean_statement_text(text: str) -> str:
    """
    Performs basic text cleanup (removes multiple empty lines, obvious header junk) 
    to reduce tokens while retaining all transaction lines.
    Also normalizes common merchant keywords for better categorisation.
    """
    # Collapse consecutive blank lines
    text = re.sub(r'\n\s*\n+', '\n', text)
    # Remove pagination lines
    lines = text.split('\n')
    cleaned_lines = []
    for line in lines:
        if re.match(r'^\s*Page\s+\d+\s+of\s+\d+\s*$', line, re.IGNORECASE):
            continue
        # Normalise keywords (example mappings, can be extended)
        line = normalize_keywords(line)
        cleaned_lines.append(line.strip())
    return "\n".join(cleaned_lines)

def normalize_keywords(line: str) -> str:
    """Standardise common merchant and payment identifiers.
    This improves downstream keyword detection.
    """
    # Lowercase for matching but keep original case for display
    mappings = {
        r'ZOMATO\*?\s*GPAY.*': 'Zomato GPay',
        r'SWIGGY\*?\s*GPAY.*': 'Swiggy GPay',
        r'AMAZON\s*IN.*': 'Amazon',
        r'FLIPKART.*': 'Flipkart',
        r'PAYTM.*': 'Paytm',
        r'GOVERNMENT.*TAX.*': 'Government Tax',
    }
    for pattern, replacement in mappings.items():
        if re.search(pattern, line, re.IGNORECASE):
            line = re.sub(pattern, replacement, line, flags=re.IGNORECASE)
    return line

def parse_statement_with_groq(raw_text: str, client: Groq) -> ParsedStatement:
    """
    Sends the statement text to Groq to parse and extract structured transactions in JSON mode.
    Handles rate‑limit errors from Groq and surfaces a clear message.
    """
    # Obtain JSON schema dynamically from Pydantic
    schema_json = json.dumps(ParsedStatement.model_json_schema(), indent=2)
    
    system_prompt = f"""
    You are an expert financial database assistant.
    Your task is to parse an Indian bank or UPI statement text and output a JSON object containing the account metadata, opening balance, and all transactions in chronological order.
    
    You MUST output a valid JSON object matching the JSON schema below. Do not include any conversational preamble or comments outside the JSON object.
    
    JSON Schema:
    {schema_json}
    
    Key parsing instructions:
    1. Extract dates and format them as YYYY-MM-DD.
    2. Categorize transactions accurately into Indian household context categories:
       - 'Food & Dining' (e.g. Swiggy, Zomato, restaurants, cafes)
       - 'Groceries' (e.g. Blinkit, Zepto, Instamart, local vendors, supermarkets)
       - 'Rent & Accommodation' (e.g. landlord transfers, housing co-ops)
       - 'Utilities' (e.g. electricity, water, gas, mobile recharge/Airtel/Jio)
       - 'Shopping' (e.g. Amazon, Flipkart, apparel, electronics)
       - 'Travel & Commute' (e.g. Uber, Ola, petrol pumps, metro card topups)
       - 'Entertainment' (e.g. Netflix, Spotify, cinema tickets, bookings)
       - 'Salary/Income' (e.g. salary deposits, interest credits, refunds)
       - 'Investment/Savings' (e.g. Zerodha, Groww, mutual funds, SIP transfers, fixed deposits)
       - 'Miscellaneous' (others)
    3. Identify transaction types correctly:
       - 'debit' for payments, transfers out, bills, withdrawals, or any description containing the word "withdrawal" or "payment".
       - 'credit' for deposits, salary, incoming transfers, interest.
       - Ensure that withdrawal entries are never classified as income.
    4. Clean descriptions to be highly readable (e.g., convert "ZOMATO*GPAY 1234567XX" to "Zomato GPay").
    """
    
    try:
        response = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Please parse this statement text:\n\n{raw_text}"}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.1,
        )
        raw_response = response.choices[0].message.content
        parsed_data = ParsedStatement.model_validate_json(raw_response)
        
        # Post‑process transactions to fix common mis‑classifications (e.g., withdrawals labelled as income)
        for i in range(len(parsed_data.transactions)):
            txn = parsed_data.transactions[i]
            desc_lower = txn.description.lower()
            
            # Revert any "Unusual Spending Anomalies" to Miscellaneous
            if txn.category == "Unusual Spending Anomalies":
                txn.category = "Miscellaneous"
                
            # Heuristics: withdrawal / payment / deposit
            if "withdrawal" in desc_lower or "atm" in desc_lower or "cash withdrawal" in desc_lower:
                txn.type = "debit"
                if txn.category == "Salary/Income":
                    txn.category = "Miscellaneous"
            elif "cash deposit" in desc_lower:
                txn.type = "credit"
                if txn.category not in ["Salary/Income", "Miscellaneous"]:
                    txn.category = "Miscellaneous"
            elif "payment" in desc_lower or "purchase" in desc_lower or "debit" in desc_lower:
                txn.type = "debit"
            elif "salary" in desc_lower or "deposit" in desc_lower or "credit" in desc_lower or "interest" in desc_lower or "refund" in desc_lower:
                txn.type = "credit"

            # Check if we can determine the type mathematically using balance difference
            if i > 0:
                prev_txn = parsed_data.transactions[i-1]
                if txn.balance is not None and prev_txn.balance is not None:
                    diff = txn.balance - prev_txn.balance
                    if diff < -0.01:
                        txn.type = "debit"
                    elif diff > 0.01:
                        txn.type = "credit"
            elif parsed_data.opening_balance is not None and txn.balance is not None:
                diff = txn.balance - parsed_data.opening_balance
                if diff < -0.01:
                    txn.type = "debit"
                elif diff > 0.01:
                    txn.type = "credit"
        return parsed_data
    except Exception as e:
        msg = str(e)
        if "rate_limit_exceeded" in msg.lower():
            raise ValueError("Rate limit exceeded. Please try again later.")
        raise ValueError(f"Failed to parse statement using Groq. Details: {msg}")
