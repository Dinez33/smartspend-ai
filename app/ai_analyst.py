import os
import json
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from groq import Groq
from dotenv import load_dotenv

# Load environmental configurations
load_dotenv()

# Input transaction model passed from parser
class Transaction(BaseModel):
    date: str
    description: str
    amount: float
    type: str
    mode: str
    category: str
    balance: Optional[float] = None

# Structured outputs for analysis
class Anomaly(BaseModel):
    date: str = Field(description="Date of the anomalous transaction.")
    description: str = Field(description="Description of the transaction.")
    amount: float = Field(description="Amount of the transaction.")
    reason: str = Field(description="Detailed reason why this is flagged as unusual (e.g., 'Late night transfer at 2:30 AM', '3x higher than your average dining spend').")
    severity: str = Field(description="Severity: 'info', 'medium', or 'high'.")

class IndianInsights(BaseModel):
    tapri_chai_count: int = Field(description="Number of transactions under ₹100 for tea, snacks, street vendors, or small local shops.")
    tapri_chai_total: float = Field(description="Total amount spent on micro-transactions under ₹100.")
    food_delivery_total: float = Field(description="Total spent on Zomato, Swiggy, EatClub, Domino's, etc.")
    grocery_app_total: float = Field(description="Total spent on quick commerce like Blinkit, Zepto, Instamart, BigBasket.")
    investment_total: float = Field(description="Total money invested in Mutual Funds, SIP, Zerodha, Groww, PPF, or gold.")
    witty_remark: str = Field(description="A professional, structured, and constructive assessment review from a Financial Advisor on the user's spending habits (do NOT write like a critiquing Desi parent).")
    financial_tip: str = Field(description="Actionable and practical financial tip tailored for an Indian millennial/Gen-Z user.")

class CategoryTotal(BaseModel):
    category: str
    amount: float
    percentage: float

class StatementSummary(BaseModel):
    total_debit: float = Field(description="Total money spent (debit).")
    total_credit: float = Field(description="Total money received (credit).")
    net_savings: float = Field(description="Credit minus Debit.")
    savings_rate: float = Field(description="Savings rate as a percentage of total credit.")
    category_breakdown: List[CategoryTotal] = Field(description="Summary of spend grouped by category.")
    anomalies: List[Anomaly] = Field(description="List of unusual or suspicious transactions.")
    indian_insights: IndianInsights = Field(description="Relatable Indian financial insights.")

def get_groq_client() -> Groq:
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY environment variable is not set in active context.")
    return Groq(api_key=api_key)

def analyze_transactions(transactions: List[Transaction], client: Groq) -> StatementSummary:
    """
    Sends the list of transactions to Groq to extract high-level insights, 
    anomalies, and relatable Indian audience commentary in JSON Mode.
    """
    # 100% mathematically correct calculations computed in Python
    total_debit = float(sum(t.amount for t in transactions if t.type == "debit"))
    total_credit = float(sum(t.amount for t in transactions if t.type == "credit"))
    net_savings = float(total_credit - total_debit)
    savings_rate = float((net_savings / total_credit * 100) if total_credit > 0 else 0.0)
    
    # Category breakdown (only debit transactions)
    cat_map = {}
    for t in transactions:
        if t.type == "debit":
            cat_map[t.category] = cat_map.get(t.category, 0.0) + t.amount
            
    category_breakdown = []
    for cat, amt in cat_map.items():
        pct = (amt / total_debit * 100) if total_debit > 0 else 0.0
        category_breakdown.append(CategoryTotal(category=cat, amount=round(amt, 2), percentage=round(pct, 2)))

    # Indian insights calculations
    tapri_txs = [
        t for t in transactions 
        if t.amount < 100 
        and t.type == "debit" 
        and (t.mode == "UPI" or any(k in t.description.lower() for k in ["chai", "tea", "snack", "pan", "tapri", "cutting", "canteen", "bakery", "nasta", "samosa", "kachori"]))
    ]
    tapri_chai_count = len(tapri_txs)
    tapri_chai_total = float(sum(t.amount for t in tapri_txs))
    
    food_delivery_total = float(sum(
        t.amount for t in transactions
        if t.type == "debit"
        and any(k in t.description.lower() for k in ["zomato", "swiggy", "eatclub", "domino", "kfc", "pizza", "burger king", "mcdonald"])
    ))
    
    grocery_app_total = float(sum(
        t.amount for t in transactions
        if t.type == "debit"
        and any(k in t.description.lower() for k in ["blinkit", "zepto", "instamart", "bigbasket", "bbdaily", "dunzo"])
    ))
    
    investment_total = float(sum(
        t.amount for t in transactions
        if t.category == "Investment/Savings" or (t.type == "debit" and any(k in t.description.lower() for k in ["zerodha", "groww", "sip", "mutual fund", "ppf", "nps"]))
    ))

    # Transform transactions to a minimal list representation to save tokens
    tx_list = [
        {
            "d": t.date,
            "desc": t.description,
            "amt": t.amount,
            "type": t.type,
            "mode": t.mode,
            "cat": t.category
        } for t in transactions
    ]
    
    schema_json = json.dumps(StatementSummary.model_json_schema(), indent=2)
    
    system_prompt = f"""
    You are an expert personal finance analyst specializing in Indian middle-class household finance and personal budgeting.
    Your task is to analyze a list of bank transactions and return a complete JSON analysis matching the schema below.
    
    Provide professional advisor remarks and financial tips. You do not need to calculate overall totals or category breakdowns, but you MUST output them in the JSON format matching the schema exactly.
    
    JSON Schema:
    {schema_json}
    
    Analysis Guidelines:
    1. Overall summary statistics: Match total debit, total credit, net savings, and savings rate.
    2. Category breakdown: Match category totals and percentages.
    3. Anomaly detection: Identify transactions that are:
       - Unusually high in amount.
       - Done at unusual times (e.g. late night hours, recurring duplicates).
       - Flag with severities: 'info', 'medium', or 'high' and provide a clear reason.
    4. Indian Context:
       - Write a professional, structured, and constructive assessment review from a Financial Advisor on the user's spending habits (do NOT write like a critiquing Desi parent).
    """
    
    try:
        response = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Please analyze this transaction history:\n\n{json.dumps(tx_list)}"}
            ],
            model="llama-3.3-70b-versatile",
            response_format={"type": "json_object"},
            temperature=0.2,
        )
        
        raw_response = response.choices[0].message.content
        summary = StatementSummary.model_validate_json(raw_response)
        
        # Override with mathematically correct values
        summary.total_debit = round(total_debit, 2)
        summary.total_credit = round(total_credit, 2)
        summary.net_savings = round(net_savings, 2)
        summary.savings_rate = round(savings_rate, 2)
        summary.category_breakdown = category_breakdown
        summary.indian_insights.tapri_chai_count = tapri_chai_count
        summary.indian_insights.tapri_chai_total = round(tapri_chai_total, 2)
        summary.indian_insights.food_delivery_total = round(food_delivery_total, 2)
        summary.indian_insights.grocery_app_total = round(grocery_app_total, 2)
        summary.indian_insights.investment_total = round(investment_total, 2)
        
        return summary
    except Exception as e:
        raise ValueError(f"Failed to generate AI insights from Groq. Details: {str(e)}")

def answer_statement_query(transactions: List[Transaction], query: str, client: Groq) -> str:
    """
    RAG-style query helper that answers user questions about their bank statements.
    """
    # Format transactions for easy reference in context
    formatted_txs = "\n".join([
        f"- Date: {t.date} | Description: {t.description} | Amount: ₹{t.amount} | Type: {t.type} | Category: {t.category} | Mode: {t.mode}"
        for t in transactions
    ])
    
    system_prompt = """
    You are 'SmartSpend AI', a professional, knowledgeable, and helpful Financial Advisor.
    You have access to the user's uploaded transactions. Answer their question based ONLY on this transaction data.
    
    Rules:
    - Maintain a professional, polite, and constructive tone.
    - Provide advice and answers as a certified Financial Advisor would.
    - Use Indian Rupees (₹) as the currency.
    - Calculate exact values if they ask for aggregates (e.g. food spends, specific dates).
    - If data does not contain matches, state that clearly.
    - Do not use a critiquing Desi parent tone or make jokes about their spending; give objective financial counseling.
    """
    
    try:
        response = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Transactions list:\n{formatted_txs}\n\nUser Question: {query}"}
            ],
            model="llama-3.3-70b-versatile",
            temperature=0.2,
        )
        
        return response.choices[0].message.content
    except Exception as e:
        return f"Sorry, I encountered an issue querying the transactions: {str(e)}"
